import { CHANGELOG_ENTRIES } from "@/data/siteData";

interface InfoPagesProps {
  route: string;
  onNavigate: (path: string) => void;
}

export function InfoPages({ route, onNavigate }: InfoPagesProps) {
  if (route === "/changelog") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 space-y-8">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-[#08182c]">Changelog</h1>
          <p className="mt-2 text-base text-slate-600">What&apos;s new in Glide.</p>
        </div>
        {CHANGELOG_ENTRIES.map((entry) => (
          <section
            key={entry.version}
            className="rounded-2xl border border-slate-200 bg-white p-7"
          >
            <div className="font-mono text-xs text-sky-700">{entry.date}</div>
            <h2 className="mt-1 text-2xl font-bold text-[#08182c]">{entry.version}</h2>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-700 list-disc pl-5">
              {entry.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  if (route === "/about") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <div className="rounded-3xl border border-slate-800 bg-slate-950 p-8 font-mono text-sm text-slate-200 space-y-5">
          <div className="text-xs text-sky-400"># GLIDE MANIFESTO</div>
          <h1 className="text-2xl font-bold text-white">
            THE 0-TOKEN ENGINE FOR AUTONOMOUS BROWSER WORK.
          </h1>
          <p className="leading-relaxed text-slate-300">
            Web workflows break when agents rely on brittle third-party OAuth connectors or
            burn thousands of vision tokens repeating the exact same clicks every morning.
          </p>
          <p className="leading-relaxed text-slate-300">
            Glide runs natively on Windows via Tauri v2, Rust DPAPI, SQLite, and Patchright.
            Explore once with BYOK or local Ollama, capture the DOM script and XHR/GraphQL API
            blueprint, and replay at $0 forever.
          </p>
          <div className="pt-2">
            <a
              href="/download"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/download");
              }}
              className="inline-block rounded-full bg-sky-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300"
            >
              DOWNLOAD FOR WINDOWS
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (route === "/docs") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 space-y-6">
        <h1 className="text-4xl font-bold tracking-tight text-[#08182c]">
          Glide Documentation
        </h1>
        <p className="text-base text-slate-600">
          Quick reference for local data paths, DPAPI vault rules, and CLI/MCP commands.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            [
              "Local Data Paths",
              "%LOCALAPPDATA%\\Glide\\glide.db (single-writer SQLite), \\profiles\\<id>, \\engine\\, \\memory\\global.md",
            ],
            [
              "Blind Autofill Directive",
              "Emit // AUTOFILL:<domain> or await blindAutofill('<domain>'). Rust decrypts for 1 turn and calls LocalFree + zeroize.",
            ],
            [
              "CLI Commands",
              'glide.exe exec "<goal>" --profile default --guard · glide.exe repl · glide.exe mcp',
            ],
            [
              "HTTP MCP Endpoint",
              "POST http://127.0.0.1:41920/mcp (list_profiles, run_task, replay_workflow, read_memory, write_memory)",
            ],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h2 className="text-sm font-bold text-[#08182c]">{title}</h2>
              <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const isPrivacy = route === "/policy/privacy";
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 space-y-4">
      <h1 className="text-3xl font-bold tracking-tight text-[#08182c]">
        {isPrivacy ? "Privacy Policy" : "Terms of Service"}
      </h1>
      <p className="text-xs text-slate-500">Effective: December 15, 2026</p>
      <p className="text-sm leading-relaxed text-slate-700">
        {isPrivacy
          ? "Glide is local-first Windows software. Profiles, SQLite records, DPAPI-encrypted credentials, BYOK API keys, and Markdown memory files remain on your machine under %LOCALAPPDATA%\\Glide\\. Data leaves your device only when you explicitly configure a cloud LLM endpoint, Telegram/Slack/Discord trigger, or target website navigation."
          : "Glide is provided for lawful browser automation on accounts and portals you are authorized to access. Guard Mode HITL approvals help prevent unintended financial or destructive actions, while you remain responsible for scripts and schedules configured on your workstation."}
      </p>
    </div>
  );
}
