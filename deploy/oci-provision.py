import json
import os
import sys
import time
from pathlib import Path
import oci

TENANCY_PROFILE = "DEFAULT"
COMPARTMENT_NAME = "glide-isolated"
VCN_NAME = "glide-vcn"
VCN_CIDR = "10.20.0.0/16"
SUBNET_CIDR = "10.20.1.0/24"
INSTANCE_NAME = "glide-prod"
INSTANCE_SHAPE = "VM.Standard.E2.1.Micro"
AD_NAME = "YaSe:AP-MUMBAI-1-AD-1"

SSH_PUB_PATH = Path(os.path.expanduser("~/.ssh/glide_oci.key.pub"))
STATE_PATH = Path(os.path.expanduser("~/.oci/glide_infra.json"))


def ensure_compartment(identity: oci.identity.IdentityClient, tenancy_id: str) -> str:
    existing = identity.list_compartments(
        tenancy_id, compartment_id_in_subtree=True
    ).data
    for c in existing:
        if c.name == COMPARTMENT_NAME and c.lifecycle_state == "ACTIVE":
            print(f"[OK] Reusing compartment {COMPARTMENT_NAME}: {c.id}")
            return c.id

    print(f"[CREATE] Creating isolated compartment '{COMPARTMENT_NAME}'...")
    created = identity.create_compartment(
        oci.identity.models.CreateCompartmentDetails(
            compartment_id=tenancy_id,
            name=COMPARTMENT_NAME,
            description="Isolated compartment for Glide browser web, installers, and telemetry",
        )
    ).data

    for _ in range(45):
        try:
            cur = identity.get_compartment(created.id).data
            if cur.lifecycle_state == "ACTIVE":
                time.sleep(8)
                return cur.id
        except oci.exceptions.ServiceError as e:
            if e.status != 404:
                raise
        time.sleep(4)
    raise RuntimeError("Timed out waiting for compartment ACTIVE state")


def ensure_network(vn: oci.core.VirtualNetworkClient, comp_id: str) -> tuple[str, str]:
    vcns = [
        v for v in vn.list_vcns(comp_id).data if v.display_name == VCN_NAME and v.lifecycle_state == "AVAILABLE"
    ]
    if vcns:
        vcn = vcns[0]
        print(f"[OK] Reusing VCN {VCN_NAME}: {vcn.id}")
    else:
        print(f"[CREATE] Creating VCN {VCN_NAME} ({VCN_CIDR})...")
        vcn = vn.create_vcn(
            oci.core.models.CreateVcnDetails(
                compartment_id=comp_id,
                display_name=VCN_NAME,
                cidr_blocks=[VCN_CIDR],
                dns_label="glidevcn",
            )
        ).data
        time.sleep(2)

    igws = [
        g for g in vn.list_internet_gateways(comp_id, vcn_id=vcn.id).data
        if g.lifecycle_state == "AVAILABLE"
    ]
    igw = igws[0] if igws else vn.create_internet_gateway(
        oci.core.models.CreateInternetGatewayDetails(
            compartment_id=comp_id,
            vcn_id=vcn.id,
            display_name="glide-igw",
            is_enabled=True,
        )
    ).data

    rts = vn.list_route_tables(comp_id, vcn_id=vcn.id).data
    rt = rts[0]
    if not rt.route_rules:
        vn.update_route_table(
            rt.id,
            oci.core.models.UpdateRouteTableDetails(
                route_rules=[
                    oci.core.models.RouteRule(
                        destination="0.0.0.0/0",
                        destination_type="CIDR_BLOCK",
                        network_entity_id=igw.id,
                    )
                ]
            ),
        )

    sec_lists = vn.list_security_lists(comp_id, vcn_id=vcn.id).data
    sl = sec_lists[0]
    ingress = [
        oci.core.models.IngressSecurityRule(
            protocol="6",
            source="0.0.0.0/0",
            tcp_options=oci.core.models.TcpOptions(
                destination_port_range=oci.core.models.PortRange(min=p, max=p)
            ),
        )
        for p in (22, 80, 443)
    ]
    vn.update_security_list(
        sl.id,
        oci.core.models.UpdateSecurityListDetails(
            ingress_security_rules=ingress,
            egress_security_rules=sl.egress_security_rules,
        ),
    )

    subnets = [
        s for s in vn.list_subnets(comp_id, vcn_id=vcn.id).data
        if s.lifecycle_state == "AVAILABLE"
    ]
    if subnets:
        subnet = subnets[0]
    else:
        subnet = vn.create_subnet(
            oci.core.models.CreateSubnetDetails(
                compartment_id=comp_id,
                vcn_id=vcn.id,
                cidr_block=SUBNET_CIDR,
                display_name="glide-public-subnet",
                dns_label="glidesub",
                route_table_id=rt.id,
                security_list_ids=[sl.id],
            )
        ).data
        time.sleep(2)

    return vcn.id, subnet.id


def ensure_instance(
    comp: oci.core.ComputeClient,
    vn: oci.core.VirtualNetworkClient,
    comp_id: str,
    subnet_id: str,
    ssh_pub_key: str,
) -> tuple[str, str]:
    existing = [
        i for i in comp.list_instances(comp_id).data
        if i.display_name == INSTANCE_NAME and i.lifecycle_state in ("RUNNING", "PROVISIONING", "STARTING")
    ]
    if existing:
        inst = existing[0]
        print(f"[OK] Reusing instance {INSTANCE_NAME}: {inst.id} ({inst.lifecycle_state})")
    else:
        images = comp.list_images(
            comp_id,
            operating_system="Canonical Ubuntu",
            shape=INSTANCE_SHAPE,
            sort_by="TIMECREATED",
            sort_order="DESC",
        ).data
        ubuntu_img = next((im for im in images if "Minimal" not in im.display_name), images[0])
        print(f"[CREATE] Launching {INSTANCE_NAME} ({INSTANCE_SHAPE}) with {ubuntu_img.display_name}...")
        inst = comp.launch_instance(
            oci.core.models.LaunchInstanceDetails(
                availability_domain=AD_NAME,
                compartment_id=comp_id,
                display_name=INSTANCE_NAME,
                shape=INSTANCE_SHAPE,
                subnet_id=subnet_id,
                source_details=oci.core.models.InstanceSourceViaImageDetails(
                    source_type="image",
                    image_id=ubuntu_img.id,
                    boot_volume_size_in_gbs=50,
                ),
                create_vnic_details=oci.core.models.CreateVnicDetails(
                    subnet_id=subnet_id,
                    assign_public_ip=True,
                    hostname_label="glideprod",
                ),
                metadata={"ssh_authorized_keys": ssh_pub_key},
            )
        ).data

    for _ in range(90):
        cur = comp.get_instance(inst.id).data
        if cur.lifecycle_state == "RUNNING":
            vnic_attachments = comp.list_vnic_attachments(comp_id, instance_id=cur.id).data
            for va in vnic_attachments:
                if va.lifecycle_state == "ATTACHED":
                    vnic = vn.get_vnic(va.vnic_id).data
                    if vnic.public_ip:
                        return cur.id, vnic.public_ip
        time.sleep(3)

    raise RuntimeError("Timed out waiting for instance RUNNING + Public IP")


def main():
    if not SSH_PUB_PATH.exists():
        print(f"Missing SSH public key at {SSH_PUB_PATH}", file=sys.stderr)
        sys.exit(1)
    ssh_pub_key = SSH_PUB_PATH.read_text(encoding="utf-8").strip()

    cfg = oci.config.from_file(profile_name=TENANCY_PROFILE)
    tenancy_id = cfg["tenancy"]
    identity = oci.identity.IdentityClient(cfg)
    vn = oci.core.VirtualNetworkClient(cfg)
    comp = oci.core.ComputeClient(cfg)

    comp_id = ensure_compartment(identity, tenancy_id)
    vcn_id, subnet_id = ensure_network(vn, comp_id)
    instance_id, public_ip = ensure_instance(comp, vn, comp_id, subnet_id, ssh_pub_key)

    state = {
        "compartment_id": comp_id,
        "vcn_id": vcn_id,
        "subnet_id": subnet_id,
        "instance_id": instance_id,
        "public_ip": public_ip,
    }
    STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")
    print(f"[READY] GLIDE_OCI_IP={public_ip}")


if __name__ == "__main__":
    main()
