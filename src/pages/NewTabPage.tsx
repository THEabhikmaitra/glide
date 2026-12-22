import { useState } from "react";
import {
  Search,
  Sparkles,
  Bot,
  Activity,
  Clock,
  FolderKanban,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

export interface NewTabPageProps {
  onSearch: (query: string) => void;
  onAsk: (prompt: string) => void;
  mode: "search" | "ask";
  setMode: (m: "search" | "ask") => void;
}

const TASK_CARDS = [
  {
    title: "Compare five CRM tools",
    desc: "Summarize pricing for a small sales team",
    icon: Bot,
    color: "border-cyan-500/20 text-cyan-300",
  },
  {
    title: "Research project-management tools",
    desc: "Include pricing, limitations, and source links",
    icon: Activity,
    color: "border-emerald-500/20 text-emerald-300",
  },
  {
    title: "Draft a polite email reply",
    desc: "Read this thread and draft without sending",
    icon: Clock,
    color: "border-amber-500/20 text-amber-300",
  },
  {
    title: "Organize rows by date",
    desc: "Open approved spreadsheet and sort by date",
    icon: FolderKanban,
    color: "border-violet-500/20 text-violet-300",
  },
];

export function NewTabPage({
  onSearch,
  onAsk,
  mode,
  setMode,
}: NewTabPageProps) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (mode === "search") {
      onSearch(query);
    } else {
      onAsk(query);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-full w-full p-8 text-zinc-100">
      {/* Centered Search / Ask field */}
      <div className="w-full max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col items-center gap-4">
            <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-990/90 px-4 py-3 focus-within:border-cyan-500/50 focus-within:ring-1 focus-within:ring-cyan-500/20 transition-colors w-full">
              {mode === "search" ? (
                <Search className="h-5 w-5 text-zinc-500 shrink-0" />
              ) : (
                <Sparkles className="h-5 w-5 text-cyan-400 shrink-0" />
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
                }}
                placeholder={
                  mode === "search"
                    ? "Search the web or enter a URL..."
                    : "Ask Aside a question or start a task..."
                }
                className="flex-1 bg-transparent text-base text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              />
              <div className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-1">
                <button
                  type="button"
                  onClick={() => setMode("search")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === "search"
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setMode("ask")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    mode === "ask"
                      ? "bg-cyan-500 text-zinc-950 font-semibold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Ask
                </button>
              </div>
              <Button type="submit" size="md">
                {mode === "search" ? "Search" : "Ask"}
              </Button>
            </div>

            <div className="flex items-center justify-between w-full text-[11px] text-zinc-500">
              <span>
                {mode === "search"
                  ? "Default: Search the web"
                  : "Default: Ask Aside (AI assistant)"}
              </span>
              <span>
                Tab to switch · Enter to submit · Ctrl+E to open Ask Aside panel
              </span>
            </div>
          </div>
        </form>
      </div>

      {/* Task cards below the field */}
      <div className="mt-10 w-full max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Suggested tasks
          </span>
          <button
            type="button"
            className="text-[10px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            View all tasks
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {TASK_CARDS.map((card) => (
            <Card
              key={card.title}
              className={`rounded-xl border bg-zinc-950/80 p-4 cursor-pointer hover:border-zinc-700 transition-colors ${card.color}`}
              onClick={() => onAsk(card.title)}
            >
              <div className="flex items-center justify-between mb-2">
                <card.icon className="h-4 w-4" />
                <Badge tone="neutral" className="text-[10px]">
                  Task
                </Badge>
              </div>
              <h4 className="text-sm font-semibold text-zinc-100">{card.title}</h4>
              <p className="mt-1 text-xs text-zinc-400">{card.desc}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
