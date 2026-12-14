import { useId } from "react";

export interface GlideLogoProps {
  className?: string;
}

export function GlideLogo({ className = "w-8 h-8" }: GlideLogoProps) {
  const gradId = useId();

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="8"
          y1="8"
          x2="56"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="#0F172A" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke={`url(#${gradId})`}
        strokeOpacity="0.3"
        strokeWidth="2"
      />
      <path d="M16 34L48 18L36 48L29 36L16 34Z" fill={`url(#${gradId})`} />
      <path
        d="M29 36L48 18L32 39L29 36Z"
        fill="#E0F2FE"
        fillOpacity="0.6"
      />
    </svg>
  );
}
