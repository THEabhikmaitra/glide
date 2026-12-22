import {
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui";

export interface BrowserNavProps {
  query: string;
  setQuery: (v: string) => void;
  mode: "search" | "ask";
  setMode: (m: "search" | "ask") => void;
  onNavigate: () => void;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
}

export function BrowserNav({
  query,
  setQuery,
  mode,
  setMode,
  onNavigate,
  onBack,
  onForward,
  onRefresh,
}: BrowserNavProps) {
  return (
    <nav
      className="flex items-center gap-2 border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-md px-4 py-2.5 shrink-0 z-20"
    >
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          variant="ghost"
          icon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={onBack}
          aria-label="Back"
          className="h-8 w-8 p-0"
        />
        <Button
          size="sm"
          variant="ghost"
          icon={<ArrowRight className="h-3.5 w-3.5" />}
          onClick={onForward}
          aria-label="Forward"
          className="h-8 w-8 p-0"
        />
        <Button
          size="sm"
          variant="ghost"
          icon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRefresh}
          aria-label="Refresh"
          className="h-8 w-8 p-0"
        />
      </div>

      <div className="flex-1 max-w-2xl">
        <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-990/90 px-3 py-1.5 focus-within:border-cyan-500/60 focus-within:ring-1 focus-within:ring-cyan-500/30 transition-colors">
          {mode === "search" ? (
            <Search className="h-4 w-4 text-zinc-500 shrink-0" />
          ) : (
            <Sparkles className="h-4 w-4 text-cyan-400 shrink-0" />
          )}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Tab") {
                e.preventDefault();
                setMode(mode === "search" ? "ask" : "search");
              }
              if (e.key === "Enter") {
                onNavigate();
              }
            }}
            placeholder={
              mode === "search"
                ? "Search URL, web, or @history..."
                : "Ask Glide about this page or start a task..."
            }
            className="flex-1 bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setMode(mode === "search" ? "ask" : "search")}
            title="Switch between Search and Ask"
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2 mt-1.5 text-[10px] text-zinc-500">
          <span>
            {mode === "search" ? "Search" : "Ask"} · Tab to switch · Enter to go
          </span>
        </div>
      </div>

      <Button size="sm" onClick={onNavigate} className="shrink-0">
        {mode === "search" ? "Open" : "Run"}
      </Button>
    </nav>
  );
}
