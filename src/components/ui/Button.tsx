import type { ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "accent-gradient text-zinc-950 font-semibold shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/35 active:scale-95 disabled:opacity-60 disabled:pointer-events-none",
  secondary:
    "bg-zinc-900/80 text-zinc-100 border border-zinc-800 hover:bg-zinc-800/90 hover:border-zinc-700",
  ghost:
    "bg-transparent text-zinc-300 hover:bg-zinc-800/50 hover:text-zinc-100",
  danger:
    "bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-500/50",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-xs gap-1.5 rounded-xl",
  md: "h-9 px-3.5 text-sm gap-2 rounded-xl",
  lg: "h-10 px-4 text-sm gap-2 rounded-xl",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  icon,
  children,
  className = "",
  type = "button",
  ...rest
}: ButtonProps) {
  const isGradient = variant === "primary";
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:opacity-60 disabled:pointer-events-none cursor-pointer ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        icon
      )}
      {isGradient ? (
        <span className="relative flex items-center gap-1.5 z-10">{children}</span>
      ) : (
        children
      )}
    </button>
  );
}
