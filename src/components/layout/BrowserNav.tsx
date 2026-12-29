import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Puzzle,
  RotateCw,
  Search,
  Sparkles,
} from "lucide-react";

export interface BrowserNavProps {
  query: string;
  setQuery: (v: string) => void;
  mode: "search" | "ask";
  setMode: (m: "search" | "ask") => void;
  canGoBack?: boolean;
  canGoForward?: boolean;
  onNavigate: () => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onOpenVault?: () => void;
  onToggleAskAside?: () => void;
}

export function BrowserNav({
  query,
  setQuery,
  mode,
  setMode,
  canGoBack = false,
  canGoForward = false,
  onNavigate,
  onBack,
  onForward,
  onRefresh,
  onOpenVault,
  onToggleAskAside,
}: BrowserNavProps) {
  return (
    <nav
      className="flex h-10 items-center gap-2 px-3 shrink-0 z-20 border-b"
      style={{
        backgroundColor: "var(--aside-toolbar-bg)",
        borderColor: "var(--aside-border)",
        color: "var(--aside-text)",
      }}
    >
      {/* Navigation controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          aria-label="Back"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          aria-label="Forward"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onRefresh}
          aria-label="Refresh"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Flat borderless Aside-style omnibox */}
      <div className="flex flex-1 items-center gap-2 px-2 min-w-0">
        {mode === "search" ? (
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-dim)]" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--aside-accent)]" />
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              setMode(mode === "search" ? "ask" : "search");
            }
            if (e.key === "Enter") {
              onNavigate();
            }
          }}
          placeholder={
            mode === "search"
              ? "Ask Google or type a URL"
              : "Ask Glide about this page or start a task..."
          }
          className="flex-1 bg-transparent text-[13px] text-[var(--aside-text)] placeholder:text-[var(--aside-text-dim)] focus:outline-none min-w-0"
        />
        <button
          type="button"
          onClick={() => setMode(mode === "search" ? "ask" : "search")}
          title={`Switch mode (currently ${mode === "search" ? "Search" : "Ask"}) · Tab`}
          className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer transition-colors"
          style={{
            borderColor: "var(--aside-border)",
            backgroundColor:
              mode === "ask" ? "var(--aside-accent-soft)" : "var(--aside-panel)",
            color: mode === "ask" ? "var(--aside-accent)" : "var(--aside-text-muted)",
          }}
        >
          {mode === "ask" ? "Ask ⇄" : "Search ⇄"}
        </button>
        {query.trim() && (
          <button
            type="button"
            onClick={onNavigate}
            title={mode === "search" ? "Go / Search (Enter)" : "Ask Glide (Enter)"}
            className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--aside-accent)" }}
          >
            {mode === "ask" ? "Run" : "Go"}
          </button>
        )}
      </div>

      {/* Right utility icons (Vault Key + Extensions / Ask Aside — matching screenshot) */}
      <div className="flex items-center gap-0.5 shrink-0">
        {onOpenVault && (
          <button
            type="button"
            onClick={onOpenVault}
            title="Glide Vault & Autofill"
            aria-label="Vault and Autofill"
            aria-haspopup="dialog"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <KeyRound className="h-3.5 w-3.5" />
          </button>
        )}
        {onToggleAskAside && (
          <button
            type="button"
            onClick={onToggleAskAside}
            title="Capabilities & Ask Aside"
            aria-label="Capabilities and Ask Aside"
            aria-haspopup="menu"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <Puzzle className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </nav>
  );
}
