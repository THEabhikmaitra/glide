import { useState } from "react";
import { ExternalLink, Globe, Pencil, Plus, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  DataTable,
  Input,
  Modal,
  Select,
  type DataColumn,
} from "@/components/ui";
import {
  tauriBridge,
  type GraphicsMode,
  type Profile,
  type SafetyMode,
} from "@/lib/tauri-bridge";

interface ProfilesPageProps {
  profiles: Profile[];
  onRefresh: () => void;
}

export function ProfilesPage({ profiles, onRefresh }: ProfilesPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [name, setName] = useState("");
  const [proxyUrl, setProxyUrl] = useState("");
  const [userAgent, setUserAgent] = useState("");
  const [headless, setHeadless] = useState(true);
  const [hiddenDesktop, setHiddenDesktop] = useState(false);
  const [safetyMode, setSafetyMode] = useState<SafetyMode>("autonomous");
  const [graphicsMode, setGraphicsMode] = useState<GraphicsMode>("auto");
  const [saving, setSaving] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setProxyUrl("");
    setUserAgent("");
    setHeadless(true);
    setHiddenDesktop(false);
    setSafetyMode("autonomous");
    setGraphicsMode("auto");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (p: Profile) => {
    setEditing(p);
    setName(p.name);
    setProxyUrl(p.proxyUrl ?? "");
    setUserAgent(p.userAgent ?? "");
    setHeadless(p.headless);
    setHiddenDesktop(p.hiddenDesktop ?? false);
    setSafetyMode(p.safetyMode);
    setGraphicsMode(p.graphicsMode ?? "auto");
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      await tauriBridge.upsertProfile({
        id: editing?.id,
        name,
        proxyUrl: proxyUrl.trim() || null,
        userAgent: userAgent.trim() || null,
        headless,
        hiddenDesktop,
        safetyMode,
        graphicsMode,
      });
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleManualLogin = async (profile: Profile) => {
    setLaunchingId(profile.id);
    setErrorMsg(null);
    try {
      await tauriBridge.launchManualLogin(profile.id, "https://accounts.google.com");
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLaunchingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await tauriBridge.deleteProfile(id);
      onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const columns: DataColumn<Profile>[] = [
    {
      key: "name",
      header: "Profile",
      render: (p) => (
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-cyan-400 shrink-0" />
          <div>
            <div className="font-semibold text-zinc-100">{p.name}</div>
            <div className="font-mono text-[10px] text-zinc-500">{p.id}</div>
          </div>
        </div>
      ),
    },
    {
      key: "proxy",
      header: "Residential Proxy",
      render: (p) =>
        p.proxyUrl ? (
          <span className="font-mono text-[11px] text-zinc-300">{p.proxyUrl}</span>
        ) : (
          <span className="text-zinc-500">Direct</span>
        ),
    },
    {
      key: "mode",
      header: "Mode & Safety",
      render: (p) => (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={p.headless ? "cyan" : "amber"} dot>
            {p.headless ? "Headless" : "Headed"}
          </Badge>
          {p.hiddenDesktop && (
            <Badge tone="emerald">Hidden Desktop</Badge>
          )}
          <Badge tone={p.safetyMode === "guard" ? "violet" : "neutral"}>
            {p.safetyMode === "guard" ? "Guard HITL" : "Autonomous"}
          </Badge>
          <Badge tone="neutral">{p.graphicsMode ?? "auto"}</Badge>
        </div>
      ),
    },
    {
      key: "lastUsed",
      header: "Last Active",
      render: (p) => (
        <span className="text-zinc-400">
          {p.lastUsedAt ? new Date(p.lastUsedAt).toLocaleString() : "Never"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (p) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            loading={launchingId === p.id}
            icon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => handleManualLogin(p)}
          >
            Manual Login
          </Button>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Edit ${p.name}`}
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={() => openEdit(p)}
          />
          {p.id !== "default" && (
            <Button
              size="sm"
              variant="danger"
              aria-label={`Delete ${p.name}`}
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => handleDelete(p.id)}
            />
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card
        title="Isolated Browser Profiles"
        subtitle="Each profile persists cookies, storage, and proxy configuration under %LOCALAPPDATA%\Glide\profiles\<id>."
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
            New Profile
          </Button>
        }
      >
        {errorMsg && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}
        <DataTable
          caption="Isolated browser profiles"
          columns={columns}
          rows={profiles}
          rowKey={(p) => p.id}
        />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Profile: ${editing.name}` : "Create Browser Profile"}
        description="Configure persistent session storage, optional residential proxy, and headless toggle."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="profile-form" loading={saving}>
              Save Profile
            </Button>
          </>
        }
      >
        <form id="profile-form" onSubmit={handleSave} className="space-y-4">
          <Input
            label="Profile Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ops-US-Residential"
            required
          />
          <Input
            label="Proxy URL (Optional)"
            value={proxyUrl}
            onChange={(e) => setProxyUrl(e.target.value)}
            placeholder="http://user:pass@proxy.example.com:8080"
            hint="Supports HTTP, HTTPS, and SOCKS5 proxies with embedded credentials."
          />
          <Input
            label="Custom User-Agent (Optional)"
            value={userAgent}
            onChange={(e) => setUserAgent(e.target.value)}
            placeholder="Leave blank for engine default"
          />
          <Select
            label="Safety Gate"
            value={safetyMode}
            onChange={(e) => setSafetyMode(e.target.value as SafetyMode)}
            options={[
              { value: "autonomous", label: "Autonomous (0-Human)" },
              { value: "guard", label: "Guard Mode (HITL Approval on Sensitive Actions)" },
            ]}
          />
          <Select
            label="Graphics / GPU Renderer"
            value={graphicsMode}
            onChange={(e) => setGraphicsMode(e.target.value as GraphicsMode)}
            options={[
              { value: "auto", label: "Auto (Native GPU / Fallback)" },
              { value: "hardware", label: "Hardware GPU (D3D11 / Metal / Vulkan)" },
              { value: "swiftshader", label: "SwiftShader WebGL ($0 Headless VPS)" },
              { value: "software", label: "CPU Software (Zero GPU / Low RAM)" },
            ]}
          />
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={headless}
              onChange={(e) => setHeadless(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
            />
            Run in headless mode by default
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={hiddenDesktop}
              onChange={(e) => setHiddenDesktop(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-950"
            />
            Run in hidden Win32 Virtual Desktop (CreateDesktopW, headed stealth without focus steal)
          </label>
        </form>
      </Modal>
    </div>
  );
}
