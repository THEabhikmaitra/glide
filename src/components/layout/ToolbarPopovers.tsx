import { useEffect, useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronRight,
  Download,
  ExternalLink,
  HelpCircle,
  History,
  KeyRound,
  Lock,
  Plus,
  Puzzle,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Terminal,
  User,
  UserPlus,
  UserX,
  Workflow,
} from "lucide-react";
import type {
  CredentialSummary,
  GlideMetrics,
  Profile,
} from "@/lib/tauri-bridge";

const ICON_COLORS = [
  "bg-orange-500",
  "bg-blue-600",
  "bg-emerald-600",
  "bg-violet-600",
  "bg-rose-500",
  "bg-zinc-800",
];

function colorForDomain(domain: string): string {
  let sum = 0;
  for (let i = 0; i < domain.length; i++) sum += domain.charCodeAt(i);
  return ICON_COLORS[sum % ICON_COLORS.length];
}

/* ---------------- Profile Dropdown Menu (Screenshot 2) ---------------- */

export interface ProfilePopoverProps {
  open: boolean;
  onClose: () => void;
  profiles: Profile[];
  activeProfileId: string;
  metrics: GlideMetrics;
  onSelectProfile: (id: string) => void;
  onNavigate: (tab: "console" | "profiles" | "routines" | "vault" | "settings") => void;
  onOpenIncognito: () => void;
  onOpenFeedback: () => void;
}

export function ProfilePopover({
  open,
  onClose,
  profiles,
  activeProfileId,
  metrics,
  onSelectProfile,
  onNavigate,
  onOpenIncognito,
  onOpenFeedback,
}: ProfilePopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const usagePct = Math.min(100, metrics.totalZeroTokenRuns > 0 ? Math.min(100, metrics.totalZeroTokenRuns * 10) : 12);

  return (
    <>
      <div className="fixed inset-0 z-[55]" onClick={onClose} aria-hidden="true" />
      <div
        role="menu"
        aria-label="Profiles and browser menu"
        className="fixed right-3 top-[42px] z-[60] w-64 aside-popover overflow-hidden py-1.5 text-[12.5px]"
        style={{ color: "var(--aside-text)" }}
      >
        <div className="px-3 py-1 text-[11px] font-medium text-[var(--aside-text-dim)]">
          Profiles
        </div>
        <div className="max-h-44 overflow-y-auto px-1">
          {(profiles.length > 0 ? profiles : [{ id: "default", name: "Default Autonomous" } as Profile]).map(
            (p, idx) => {
              const active = p.id === activeProfileId || (idx === 0 && !activeProfileId);
              return (
                <button
                  key={p.id}
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    onSelectProfile(p.id);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--aside-text)] text-[var(--aside-surface)]">
                      <User className="h-3 w-3" />
                    </span>
                    <span className="truncate font-medium">{p.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0 text-[10.5px] text-[var(--aside-text-dim)] tabular-nums">
                    {idx < 5 && <span>Ctrl+Alt+{idx + 1}</span>}
                    {active && <Check className="h-3.5 w-3.5 text-[var(--aside-text)]" />}
                  </span>
                </button>
              );
            },
          )}
        </div>

        {/* Plan / Token savings bar */}
        <div
          className="mx-2 my-1.5 rounded-lg border p-2.5 space-y-1.5"
          style={{
            borderColor: "var(--aside-border)",
            backgroundColor: "var(--aside-panel)",
          }}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold">Local-first plan</span>
            <span className="text-[var(--aside-text-muted)] tabular-nums">
              {metrics.totalTokensSaved.toLocaleString()} saved
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--aside-track-bg)" }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${usagePct}%`, backgroundColor: "var(--aside-text)" }}
            />
          </div>
          <div className="text-[10px] text-[var(--aside-text-dim)] tabular-nums">
            {metrics.totalZeroTokenRuns} 0-token replays · {metrics.totalWorkflows} routines
          </div>
        </div>

        <div className="border-t my-1" style={{ borderColor: "var(--aside-border)" }} />

        {[
          { label: "Bookmarks", icon: Bookmark, tab: "console" as const },
          { label: "0-Token Routines", icon: Workflow, tab: "routines" as const },
          { label: "Capabilities", icon: Puzzle, tab: "settings" as const },
          { label: "History", icon: History, tab: "console" as const },
          { label: "Developers", icon: Terminal, tab: "settings" as const },
          { label: "Settings", icon: Settings, tab: "settings" as const, shortcut: "Ctrl+," },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              role="menuitem"
              type="button"
              onClick={() => {
                onNavigate(item.tab);
                onClose();
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
                <span>{item.label}</span>
              </span>
              {item.shortcut ? (
                <span className="text-[10.5px] text-[var(--aside-text-dim)]">{item.shortcut}</span>
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--aside-text-dim)]" />
              )}
            </button>
          );
        })}

        <div className="border-t my-1" style={{ borderColor: "var(--aside-border)" }} />

        <button
          role="menuitem"
          type="button"
          onClick={() => {
            onNavigate("profiles");
            onClose();
          }}
          className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
        >
          <UserPlus className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
          <span>New profile</span>
        </button>
        <button
          role="menuitem"
          type="button"
          onClick={() => {
            onOpenIncognito();
            onClose();
          }}
          className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <UserX className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
            <span>Incognito Window</span>
          </span>
          <span className="text-[10.5px] text-[var(--aside-text-dim)]">Ctrl+Shift+N</span>
        </button>
        <button
          role="menuitem"
          type="button"
          onClick={() => {
            onOpenFeedback();
            onClose();
          }}
          className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <HelpCircle className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
            <span>Help & Feedback</span>
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--aside-text-dim)]" />
        </button>
      </div>
    </>
  );
}

/* ---------------- Dual-Pane Vault Popover (Screenshot 3) ---------------- */

export interface VaultPopoverProps {
  open: boolean;
  onClose: () => void;
  credentials: CredentialSummary[];
  onManageVault: () => void;
  onOpenSite: (url: string) => void;
}

export function VaultPopover({
  open,
  onClose,
  credentials,
  onManageVault,
  onOpenSite,
}: VaultPopoverProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "codes">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return credentials.filter((c) => {
      if (filter === "codes" && !c.hasTotp) return false;
      if (!q) return true;
      return (
        c.domain.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        (c.label ?? "").toLowerCase().includes(q)
      );
    });
  }, [credentials, search, filter]);

  const selected = filtered.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-[55]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-label="Glide DPAPI Vault"
        className="fixed right-3 top-[82px] z-[60] flex h-[380px] w-[540px] max-w-[calc(100vw-24px)] overflow-hidden aside-popover"
        style={{ color: "var(--aside-text)" }}
      >
        {/* Left account list */}
        <div
          className="flex w-[240px] shrink-0 flex-col border-r p-2.5"
          style={{ borderColor: "var(--aside-border)" }}
        >
          <div className="flex items-center gap-1.5 mb-2.5">
            <div
              className="flex flex-1 items-center gap-1.5 rounded-full px-2.5 py-1.5"
              style={{ backgroundColor: "var(--aside-panel)" }}
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-dim)]" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search all accounts"
                aria-label="Search vault accounts"
                className="flex-1 bg-transparent text-[11.5px] focus:outline-none min-w-0"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onManageVault();
                onClose();
              }}
              title="Add login in Vault"
              aria-label="Add login"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full hover:bg-[var(--aside-row-hover)] cursor-pointer"
              style={{ backgroundColor: "var(--aside-panel)" }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* All items | Codes segmented switch */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="aside-track inline-flex p-0.5 text-[11px]" role="tablist" aria-label="Vault filter">
              <button
                type="button"
                role="tab"
                aria-selected={filter === "all"}
                onClick={() => setFilter("all")}
                className={`rounded-full px-2.5 py-0.5 font-medium cursor-pointer transition-all ${
                  filter === "all"
                    ? "aside-tab-pill text-[var(--aside-text)]"
                    : "text-[var(--aside-text-muted)]"
                }`}
              >
                All items
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={filter === "codes"}
                onClick={() => setFilter("codes")}
                className={`rounded-full px-2.5 py-0.5 font-medium cursor-pointer transition-all ${
                  filter === "codes"
                    ? "aside-tab-pill text-[var(--aside-text)]"
                    : "text-[var(--aside-text-muted)]"
                }`}
              >
                Codes
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onManageVault();
                onClose();
              }}
              className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-0.5">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-[11px] text-[var(--aside-text-muted)]">
                {filter === "codes" ? "No 2FA TOTP accounts." : "No saved logins yet."}
              </div>
            ) : (
              filtered.map((cred) => {
                const isSel = selected?.id === cred.id;
                const letter = (cred.label || cred.domain).charAt(0).toUpperCase();
                return (
                  <button
                    key={cred.id}
                    type="button"
                    onClick={() => setSelectedId(cred.id)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSel ? "var(--aside-pill-active)" : undefined,
                    }}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold text-white ${colorForDomain(cred.domain)}`}
                    >
                      {letter}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium">
                        {cred.label || cred.domain}
                      </span>
                      <span className="block truncate text-[10.5px] text-[var(--aside-text-muted)]">
                        {cred.username}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right detail pane */}
        <div className="flex flex-1 flex-col p-4 min-w-0">
          <div className="flex items-center justify-between text-[11px] text-[var(--aside-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              DPAPI Vault · Personal
            </span>
            {selected && (
              <button
                type="button"
                onClick={() => {
                  onOpenSite(
                    /^https?:\/\//i.test(selected.domain)
                      ? selected.domain
                      : `https://${selected.domain}`,
                  );
                  onClose();
                }}
                title="Open website"
                aria-label="Open website"
                className="rounded-md p-1 hover:bg-[var(--aside-row-hover)] cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center gap-2">
              <KeyRound className="h-8 w-8 text-[var(--aside-text-dim)]" />
              <p className="text-xs font-medium">Encrypted local Vault</p>
              <p className="text-[11px] text-[var(--aside-text-muted)] max-w-[200px]">
                Add logins to enable blind autofill without exposing passwords to AI models.
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-start pt-5 gap-4">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold text-white shadow-sm ${colorForDomain(selected.domain)}`}
                >
                  {(selected.label || selected.domain).charAt(0).toUpperCase()}
                </span>
                <div className="text-[15px] font-semibold leading-tight">
                  {selected.label || selected.domain}
                </div>
                <div className="text-[11.5px] text-[var(--aside-text-muted)]">
                  {selected.domain}
                </div>
              </div>

              <div className="w-full space-y-2.5 text-left">
                <div>
                  <div className="mb-1 text-[10.5px] font-medium text-[var(--aside-text-muted)]">
                    Credentials
                  </div>
                  <div
                    className="rounded-xl px-3 py-2 text-[12px] space-y-1"
                    style={{ backgroundColor: "var(--aside-panel)" }}
                  >
                    <div className="font-medium truncate">{selected.username}</div>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-emerald-600">
                      <Lock className="h-3 w-3" />
                      Blind DPAPI encrypted · {selected.accessPolicy}
                      {selected.hasTotp ? " · 2FA TOTP" : ""}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1 text-[10.5px] font-medium text-[var(--aside-text-muted)]">
                    Website
                  </div>
                  <div
                    className="rounded-xl px-3 py-2 font-mono text-[11.5px] truncate"
                    style={{ backgroundColor: "var(--aside-panel)" }}
                  >
                    {selected.domain}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------------- Extensions / Capabilities Popover (Screenshot 4) ---------------- */

export interface ExtensionsPopoverProps {
  open: boolean;
  onClose: () => void;
  skillsJson?: string;
  onOpenCapabilities: () => void;
  onOpenAskAside: () => void;
}

const QUICK_SKILLS = [
  { key: "secure_form", label: "Glide Vault Autofill", icon: KeyRound },
  { key: "adblock", label: "AdBlock & Tracker Shield", icon: ShieldCheck },
  { key: "xhr_sniffer", label: "XHR / GraphQL Sniffer", icon: Sparkles },
  { key: "visual_browse", label: "Visual Browse Fallback", icon: Download },
];

export function ExtensionsPopover({
  open,
  onClose,
  skillsJson,
  onOpenCapabilities,
  onOpenAskAside,
}: ExtensionsPopoverProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  let parsed: Record<string, boolean> = {};
  try {
    if (skillsJson) parsed = JSON.parse(skillsJson) as Record<string, boolean>;
  } catch {
    parsed = {};
  }

  return (
    <>
      <div className="fixed inset-0 z-[55]" onClick={onClose} aria-hidden="true" />
      <div
        role="menu"
        aria-label="Extensions and capabilities"
        className="fixed right-3 top-[82px] z-[60] w-60 aside-popover py-1.5 text-[12.5px]"
        style={{ color: "var(--aside-text)" }}
      >
        <button
          role="menuitem"
          type="button"
          onClick={() => {
            onOpenCapabilities();
            onClose();
          }}
          className="flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer"
        >
          <Puzzle className="h-3.5 w-3.5 text-[var(--aside-text-muted)]" />
          Manage all capabilities
        </button>
        <button
          role="menuitem"
          type="button"
          onClick={() => {
            onOpenAskAside();
            onClose();
          }}
          className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Sparkles className="h-3.5 w-3.5 text-[var(--aside-accent)]" />
            Ask Aside panel
          </span>
          <span className="text-[10.5px] text-[var(--aside-text-dim)]">Ctrl+E</span>
        </button>

        <div className="my-1.5 border-t" style={{ borderColor: "var(--aside-border)" }} />
        <div className="px-3 py-1 text-[10.5px] font-medium text-[var(--aside-text-dim)]">
          Installed skills
        </div>
        {QUICK_SKILLS.map((sk) => {
          const Icon = sk.icon;
          const active = parsed[sk.key] ?? true;
          return (
            <button
              key={sk.key}
              role="menuitem"
              type="button"
              onClick={() => {
                onOpenCapabilities();
                onClose();
              }}
              className="flex w-full items-center justify-between px-3 py-1.5 text-left hover:bg-[var(--aside-row-hover)] cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-white bg-zinc-800"
                >
                  <Icon className="h-3 w-3" />
                </span>
                <span className="truncate">{sk.label}</span>
              </span>
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${active ? "bg-emerald-500" : "bg-zinc-400"}`}
                aria-label={active ? "Enabled" : "Disabled"}
              />
            </button>
          );
        })}
      </div>
    </>
  );
}
