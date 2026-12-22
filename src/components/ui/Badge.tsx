import type { ReactNode } from "react";

export type BadgeTone =
  | "neutral"
  | "cyan"
  | "emerald"
  | "amber"
  | "rose"
  | "violet";

export interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-zinc-900/80 text-zinc-400 border-zinc-800",
  cyan: "bg-cyan-500/10 text-cyan-300 border-cyan-500/30",
  emerald: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
  amber: "bg-amber-500/10 text-amber-300 border-amber-500/30",
  rose: "bg-rose-500/10 text-rose-300 border-rose-500/30",
  violet: "bg-violet-500/10 text-violet-300 border-violet-500/30",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-zinc-500",
  cyan: "bg-cyan-400",
  emerald: "bg-emerald-400",
  amber: "bg-amber-400",
  rose: "bg-rose-400",
  violet: "bg-violet-400",
};

export function Badge({
  tone = "neutral",
  dot = false,
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full animate-pulse ${DOT_CLASSES[tone]}`}
        />
      )}
      {children}
    </span>
  );
}
