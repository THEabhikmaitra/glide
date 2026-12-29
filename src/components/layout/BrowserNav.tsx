import { useState } from "react";
import {
  AppWindow,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  KeyRound,
  PanelLeft,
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
  sidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  isWebTab?: boolean;
  activeUrl?: string | null;
  onPopOut?: (url: string) => void;
  onOpenExternal?: (url: string) => void;
  onNavigate: () => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onOpenVault?: () => void;
  onToggleAskAside?: () => void;
  onOpenAskPanel?: () => void;
}

export function BrowserNav({
  query,
  setQuery,
  mode,
  setMode,
  canGoBack = false,
  canGoForward = false,
  sidebarOpen,
  onToggleSidebar,
  isWebTab = false,
  activeUrl = null,
  onPopOut,
  onOpenExternal,
  onNavigate,
  onBack,
  onForward,
  onRefresh,
  onOpenVault,
  onToggleAskAside,
  onOpenAskPanel,
}: BrowserNavProps) {
  const [focused, setFocused] = useState(false);
  const showSubmit =
    Boolean(query.trim()) && (focused || query.trim() !== (activeUrl ?? "").trim());

  return (
    <nav
      className="flex h-10 items-center gap-1.5 px-2.5 shrink-0 z-20 border-b"
      style={{
        backgroundColor: "var(--aside-toolbar-bg)",
        borderColor: "var(--aside-border)",
        color: "var(--aside-text)",
      }}
    >
      {/* Navigation controls (clean, minimal Aside layout) */}
      <div className="flex items-center gap-0.5 shrink-0">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            title={sidebarOpen ? "Hide sidebar (Ctrl+S)" : "Show sidebar (Ctrl+S)"}
            aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
            className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer transition-colors ${
              sidebarOpen
                ? "text-[var(--aside-text)] bg-[var(--aside-panel)]"
                : "text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)]"
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>
        )}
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
      <div
        className={`flex flex-1 items-center gap-2 rounded-lg px-2.5 h-7 min-w-0 transition-colors ${
          focused ? "bg-[var(--aside-panel)] ring-1 ring-[var(--aside-border-strong)]" : ""
        }`}
      >
        {mode === "search" ? (
          <Search className="h-3.5 w-3.5 shrink-0 text-[var(--aside-text-dim)]" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--aside-accent)]" />
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Tab" && !e.shiftKey) {
              e.preventDefault();
              setMode(mode === "search" ? "ask" : "search");
            }
            if (e.key === "Enter") {
              (e.currentTarget as HTMLInputElement).blur();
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
        {(focused || mode === "ask") && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setMode(mode === "search" ? "ask" : "search")}
            title={`Switch mode (currently ${mode === "search" ? "Search" : "Ask"}) · Tab`}
            className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-pointer transition-colors"
            style={{
              borderColor: "var(--aside-border)",
              backgroundColor:
                mode === "ask" ? "var(--aside-accent-soft)" : "var(--aside-surface)",
              color: mode === "ask" ? "var(--aside-accent)" : "var(--aside-text-muted)",
            }}
          >
            {mode === "ask" ? "Ask" : "Search"}
          </button>
        )}
        {showSubmit && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onNavigate}
            title={mode === "search" ? "Go / Search (Enter)" : "Ask Glide (Enter)"}
            className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white cursor-pointer transition-opacity hover:opacity-90"
            style={{ backgroundColor: "var(--aside-accent)" }}
          >
            {mode === "ask" ? "Run" : "Go"}
          </button>
        )}
      </div>

      {/* Right utility icons (Web actions when on webpage + Ask Glide + Vault + Extensions) */}
      <div className="flex items-center gap-0.5 shrink-0">
        {isWebTab && activeUrl && onPopOut && (
          <button
            type="button"
            onClick={() => onPopOut(activeUrl)}
            title="Pop out in native window"
            aria-label="Pop out in native window"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <AppWindow className="h-3.5 w-3.5" />
          </button>
        )}
        {isWebTab && activeUrl && onOpenExternal && (
          <button
            type="button"
            onClick={() => onOpenExternal(activeUrl)}
            title="Open in Glide Browser window"
            aria-label="Open in Glide Browser window"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}
        {onOpenAskPanel && (
          <button
            type="button"
            onClick={onOpenAskPanel}
            title="Ask Glide (Ctrl+E)"
            aria-label="Ask Glide"
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11.5px] font-medium text-[var(--aside-text-muted)] hover:bg-[var(--aside-row-hover)] hover:text-[var(--aside-text)] cursor-pointer transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--aside-accent)]" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        )}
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
            title="Extensions & Capabilities"
            aria-label="Extensions and Capabilities"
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
