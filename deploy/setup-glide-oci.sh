#!/usr/bin/env bash
set -euo pipefail

# Isolated Glide Server Bootstrap on dedicated Ubuntu x86_64 OCI VM (VM.Standard.E2.1.Micro)
# Serves website/dist, /downloads/*, /update/latest.json, /ping, /crash, /feedback, /api/fleet/stats
# behind a dedicated Cloudflare Tunnel (`glide-prod`) for glide.zelmu.com.

APP_DIR="/opt/glide"
mkdir -p "$APP_DIR/data" "$APP_DIR/downloads" "$APP_DIR/website-dist"

# Add 2GB swap on E2.1.Micro (1GB RAM) for comfortable upgrades/decompression
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update -y
apt-get install -y curl unzip ca-certificates

# Install Bun for ubuntu user
if [ ! -x /home/ubuntu/.bun/bin/bun ]; then
  sudo -u ubuntu bash -lc 'curl -fsSL https://bun.sh/install | bash'
fi

# Install cloudflared (linux-amd64)
if ! command -v cloudflared >/dev/null 2>&1; then
  curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o /tmp/cloudflared.deb
  dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

chown -R ubuntu:ubuntu "$APP_DIR"

# Systemd unit for Bun + SQLite HTTP server (127.0.0.1:41950)
cat >/etc/systemd/system/glide-server.service <<'EOF'
[Unit]
Description=Glide Web, Downloads, Updater & Fleet SQLite Server
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/glide
EnvironmentFile=-/opt/glide/.env
ExecStart=/home/ubuntu/.bun/bin/bun run /opt/glide/oci-server.ts
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

# Systemd unit for isolated Cloudflare Tunnel (`glide-prod`)
cat >/etc/systemd/system/glide-cloudflared.service <<'EOF'
[Unit]
Description=Glide Isolated Cloudflare Tunnel (glide.zelmu.com)
After=network-online.target glide-server.service
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
ExecStart=/usr/bin/cloudflared tunnel --no-autoupdate --config /opt/glide/cloudflared.yml run
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable glide-server glide-cloudflared
systemctl restart glide-server
if [ -f /opt/glide/cloudflared.yml ]; then
  systemctl restart glide-cloudflared
fi

echo "Glide isolated OCI bootstrap ready."
