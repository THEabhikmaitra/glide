import { useState } from "react";
import { Check, ChevronDown, Copy, Download, Terminal } from "lucide-react";

interface DownloadPageProps {
  onNavigate: (path: string) => void;
}

type TargetOption = {
  id: string;
  label: string;
  artifact: string;
  downloadHref: string;
  secondaryArtifact?: string;
  secondaryHref?: string;
  archNote: string;
};

const TARGETS: TargetOption[] = [
  {
    id: "win-x64",
    label: "Windows x64 (Intel / AMD) — v0.2.0",
    artifact: "Download Glide_0.2.0_x64-setup.exe (~46 MB)",
    downloadHref: "https://glide.zelmu.com/downloads/Glide_0.2.0_x64-setup.exe",
    secondaryArtifact: "Enterprise MSI: Glide_0.2.0_x64_en-US.msi (~61 MB)",
    secondaryHref: "https://glide.zelmu.com/downloads/Glide_0.2.0_x64_en-US.msi",
    archNote: "Windows 10 / 11 x86_64 · Bundled Bun sidecar + Win32 Hidden Desktop + Tauri v2",
  },
  {
    id: "win-dl-track",
    label: "Auto-Detect / Latest Release Channel",
    artifact: "Download Latest Windows Installer (v0.2.0)",
    downloadHref: "https://glide.zelmu.com/dl/windows-x64",
    archNote: "Redirects to current signed Windows x64 installer hosted on glide.zelmu.com",
  },
  {
    id: "source-dev",
    label: "Build from Source (Tauri v2 + Bun)",
    artifact: "Jump to PowerShell Build Commands",
    downloadHref: "#build-commands",
    archNote: "Requires Rust toolchain, Node.js 22+, and Bun",
  },
];

export function DownloadPage({ onNavigate }: DownloadPageProps) {
  const [selected, setSelected] = useState<TargetOption>(TARGETS[0]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const buildScript = `Set-Location C:\\Glide
npm install
npm --prefix sidecar install
bun build --compile .\\sidecar\\src\\index.ts --outfile .\\src-tauri\\binaries\\glide-sidecar-x86_64-pc-windows-msvc.exe
npm run tauri build`;

  const copyCommands = async () => {
    await navigator.clipboard.writeText(buildScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[#08182c] sm:text-5xl">
          Download Glide for Windows.
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Select your Windows architecture or build the signed MSI/EXE installer locally from the
          monorepo.
        </p>

        <div className="relative mx-auto mt-8 inline-block text-left">
          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-[#08182c] shadow-xs hover:bg-slate-50 cursor-pointer"
          >
            <span>{selected.label}</span>
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </button>

          {menuOpen && (
            <div className="absolute left-1/2 z-20 mt-2 w-72 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelected(t);
                    setMenuOpen(false);
                  }}
                  className={`block w-full rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    selected.id === t.id
                      ? "bg-sky-50 font-semibold text-sky-900"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div>{t.label}</div>
                  <div className="text-[11px] text-slate-500">{t.archNote}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2.5">
          <a
            href={selected.downloadHref}
            download={selected.downloadHref.startsWith("http") ? true : undefined}
            className="inline-flex items-center gap-2 rounded-full bg-[#08182c] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-slate-900/15 hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            {selected.artifact}
          </a>
          {selected.secondaryHref && selected.secondaryArtifact && (
            <a
              href={selected.secondaryHref}
              download
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-[#08182c]"
            >
              <Download className="h-3.5 w-3.5 text-sky-600" />
              {selected.secondaryArtifact}
            </a>
          )}
          <span className="text-xs text-slate-500">{selected.archNote}</span>
        </div>
      </div>

      {/* 2-Step Windows Install */}
      <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <div className="mb-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#08182c] text-xs font-bold text-white">
            1
          </div>
          <h2 className="text-base font-bold text-[#08182c]">
            Open Glide Installer from Downloads
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Launch <code className="font-mono text-xs">Glide_0.2.0_x64-setup.exe</code> or{" "}
            <code className="font-mono text-xs">Glide_0.2.0_x64_en-US.msi</code>. On first boot,
            Glide downloads CloakBrowser/Chromium to{" "}
            <code className="font-mono text-xs">%LOCALAPPDATA%\Glide\engine\</code> or falls
            back to Edge.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <div className="mb-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#08182c] text-xs font-bold text-white">
            2
          </div>
          <h2 className="text-base font-bold text-[#08182c]">
            Configure Vault &amp; Run Your First 0-Token Task
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Connect local Ollama or add an OpenAI/Gemini/Anthropic BYOK key in Vault &amp;
            Triggers, then run a cold exploration to compile a $0 replay routine.
          </p>
        </div>
      </div>

      {/* PowerShell Build Block */}
      <div
        id="build-commands"
        className="mt-10 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Terminal className="h-4 w-4 text-sky-400" />
            Windows PowerShell — Build &amp; Package Installer
          </div>
          <button
            type="button"
            onClick={copyCommands}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy
              </>
            )}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-sky-200">
          {buildScript}
        </pre>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            title: "Read CLI & MCP Docs",
            desc: "Wire glide.exe mcp or 127.0.0.1:41920.",
            href: "/developers",
          },
          {
            title: "DPAPI Security Spec",
            desc: "Inspect CryptProtectData & LocalFree safety.",
            href: "/privacy",
          },
          {
            title: "0-Token Browser Engine",
            desc: "See how ariaSnapshot() compiles JS & APIs.",
            href: "/features/browser-agent",
          },
        ].map((card) => (
          <a
            key={card.href}
            href={card.href}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(card.href);
            }}
            className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-sky-300"
          >
            <div className="text-sm font-semibold text-[#08182c]">{card.title}</div>
            <div className="mt-1 text-xs text-slate-600">{card.desc}</div>
          </a>
        ))}
      </div>
    </div>
  );
}
