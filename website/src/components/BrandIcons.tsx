interface BrandIconProps {
  name: string;
  className?: string;
}

export function BrandIcon({ name, className = "h-6 w-6" }: BrandIconProps) {
  switch (name) {
    case "GitHub":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
        </svg>
      );
    case "Stripe":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M13.98 10.6c0-.87.71-1.2 1.88-1.2 1.68 0 3.8.51 5.48 1.41V5.62A14.6 14.6 0 0 0 15.86 4.5C11.4 4.5 8.43 6.83 8.43 10.72c0 6.07 8.35 5.1 8.35 7.72 0 1.02-.89 1.35-2.13 1.35-1.84 0-4.2-.76-6.06-1.78v5.25c2.06.89 4.14 1.26 6.06 1.26 4.57 0 7.72-2.26 7.72-6.2 0-6.55-8.39-5.38-8.39-7.72Z" />
        </svg>
      );
    case "Linear":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M2.2 13.38a9.9 9.9 0 0 0 8.42 8.42L2.2 13.38Zm-.4-2.75 11.57 11.57c.64-.1 1.27-.27 1.87-.49L2.29 8.76c-.22.6-.39 1.23-.49 1.87Zm1.66-4.13L17.5 20.54c.51-.31 1-.66 1.44-1.05L4.51 5.06c-.39.44-.74.93-1.05 1.44Zm3-2.92L20.42 17.54A10 10 0 0 0 6.46 3.58Z" />
        </svg>
      );
    case "Notion":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M4.46 4.53c.73.59 1 .55 2.38.45l12.9-.78c.28 0 .05-.28-.04-.33l-2.14-1.54c-.64-.46-1.5-.97-3.12-.84L2.95 2.35c-.46.05-.56.28-.37.46l1.88 1.72Zm.74 3.04v13.6c0 .74.37 1.02 1.21.97l14.21-.84c.84-.04.93-.56.93-1.16V6.68c0-.6-.23-.93-.74-.88l-14.86.88c-.56.05-.75.38-.75.89Zm14.08.69c.09.42 0 .84-.42.89l-.69.14v10.03c-.61.33-1.17.51-1.63.51-.75 0-.93-.23-1.49-.93l-4.57-7.17v6.94l1.44.33s0 .83-1.17.83l-3.21.19c-.09-.19 0-.65.33-.74l.84-.23V9.93l-1.17-.09c-.09-.42.14-1.03.79-1.07l3.45-.23 4.75 7.26V9.37l-1.21-.14c-.09-.51.28-.88.74-.93l3.22-.04Z" />
        </svg>
      );
    case "Gmail":
      return (
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
          <path d="M3 6.5V18a1.5 1.5 0 0 0 1.5 1.5H7V11l5 3.75L17 11v8.5h2.5A1.5 1.5 0 0 0 21 18V6.5a1.5 1.5 0 0 0-2.4-1.2L12 10.25 5.4 5.3A1.5 1.5 0 0 0 3 6.5Z" fill="currentColor" />
        </svg>
      );
    case "Slack":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M6 15a2 2 0 1 1-2-2h2v2Zm1 0a2 2 0 1 1 4 0v5a2 2 0 1 1-4 0v-5ZM9 6a2 2 0 1 1 2-2v2H9Zm0 1a2 2 0 1 1 0 4H4a2 2 0 1 1 0-4h5Zm9 2a2 2 0 1 1 2 2h-2V9Zm-1 0a2 2 0 1 1-4 0V4a2 2 0 1 1 4 0v5Zm-2 9a2 2 0 1 1-2 2v-2h2Zm0-1a2 2 0 1 1 0-4h5a2 2 0 1 1 0 4h-5Z" />
        </svg>
      );
    case "Vercel":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 3 22 20H2L12 3Z" />
        </svg>
      );
    case "Cloudflare":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M17.5 18H6.2a3.7 3.7 0 0 1-.4-7.38A5.2 5.2 0 0 1 16 9.5a4 4 0 0 1 1.5 8.5Z" />
        </svg>
      );
    case "Figma":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M8.5 2h3.5v6H8.5a3 3 0 1 1 0-6Zm3.5 0h3.5a3 3 0 1 1 0 6H12V2Zm0 6h3.5a3 3 0 1 1 0 6H12V8Zm-3.5 0H12v6H8.5a3 3 0 1 1 0-6Zm0 6H12v3.5a3.5 3.5 0 1 1-3.5-3.5Z" />
        </svg>
      );
    case "Sheets":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M4 9h16M4 14h16M10 9v12" />
        </svg>
      );
    case "LinkedIn":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M6.94 8.5H3.56V19.5h3.38V8.5Zm.22-3.38a1.95 1.95 0 1 0-3.9 0 1.95 1.95 0 0 0 3.9 0ZM20.44 13.02c0-3.16-1.69-4.63-3.94-4.63-1.82 0-2.63 1-3.08 1.7V8.5H10.1c.04.96 0 11 0 11h3.32v-6.14c0-.33.02-.66.12-.9.26-.66.86-1.34 1.87-1.34 1.32 0 1.85 1.01 1.85 2.49V19.5h3.32l-.14-6.48Z" />
        </svg>
      );
    case "Telegram":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M21.4 4.6 2.9 11.7c-1.26.5-1.25 1.21-.23 1.52l4.74 1.48 10.97-6.92c.52-.32 1-.15.6.2L10.1 16l-.33 4.9c.48 0 .7-.22.97-.48l2.33-2.26 4.85 3.58c.89.49 1.53.24 1.75-.82l3.17-14.94c.32-1.3-.5-1.89-1.44-1.38Z" />
        </svg>
      );
    case "Discord":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M19.54 5.34A16.4 16.4 0 0 0 15.4 4a11 11 0 0 0-.52 1.07 15.2 15.2 0 0 0-5.76 0A11 11 0 0 0 8.6 4a16.4 16.4 0 0 0-4.14 1.34C1.83 9.28 1.12 13.12 1.47 16.9a16.6 16.6 0 0 0 5.08 2.58c.41-.56.77-1.15 1.09-1.78-.6-.23-1.18-.51-1.72-.84.14-.11.29-.22.42-.33 3.31 1.54 6.91 1.54 10.18 0 .14.11.28.22.42.33-.54.33-1.12.61-1.72.84.32.63.68 1.22 1.09 1.78a16.5 16.5 0 0 0 5.08-2.58c.41-4.38-.7-8.19-2.85-11.56ZM8.68 14.6c-.99 0-1.8-.91-1.8-2.03s.8-2.04 1.8-2.04c1.01 0 1.82.92 1.8 2.04 0 1.12-.8 2.03-1.8 2.03Zm6.64 0c-.99 0-1.8-.91-1.8-2.03s.8-2.04 1.8-2.04c1.01 0 1.82.92 1.8 2.04 0 1.12-.79 2.03-1.8 2.03Z" />
        </svg>
      );
    case "Ollama":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className={className}>
          <path d="M8 6V3.5a1.5 1.5 0 0 1 3 0V6m2 0V3.5a1.5 1.5 0 0 1 3 0V6" />
          <rect x="6" y="6" width="12" height="14" rx="5" />
          <circle cx="9.8" cy="11.5" r="1" fill="currentColor" />
          <circle cx="14.2" cy="11.5" r="1" fill="currentColor" />
          <path d="M10.5 14.8h3" strokeLinecap="round" />
        </svg>
      );
    case "1Password":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <path d="M12 7v10" strokeLinecap="round" />
        </svg>
      );
    case "Bitwarden":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 2 4 5v6.5c0 5.1 3.4 9.7 8 10.9 4.6-1.2 8-5.8 8-10.9V5l-8-3Zm0 3.2V19c-2.9-.9-5-4.1-5-7.5V6.9l5-1.7Z" />
        </svg>
      );
    case "Chrome":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 8.5h8.2M8.9 13.7l-4-7M15.1 13.7l-4 7" />
        </svg>
      );
    case "AWS":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
          <path d="M4 15.5c4.5 3.2 11.5 3.2 16 0" strokeLinecap="round" />
          <path d="m17 13.5 3 2-1.5 3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6.5 11.5 8.5 6l2 5.5M7.2 10h2.6M13 6l1.5 5.5L16 7.5l1.5 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "Jira":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M11.6 3.2 4.3 10.5l4.2 4.2 7.3-7.3-4.2-4.2Zm4.7 4.7-7.3 7.3 4.2 4.2 7.3-7.3-4.2-4.2Z" />
        </svg>
      );
    case "HubSpot":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
          <circle cx="13" cy="12" r="3.5" />
          <path d="M13 8.5V5m0 10.5V19m3.5-7H20M9.5 12H6" strokeLinecap="round" />
          <circle cx="13" cy="4" r="1.2" fill="currentColor" />
          <circle cx="5" cy="12" r="1.2" fill="currentColor" />
        </svg>
      );
    case "Shopify":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true" className={className}>
          <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
          <path d="M9.5 8a2.5 2.5 0 0 1 5 0" />
          <path d="M10.5 13.5c0-.8.7-1.3 1.5-1.3s1.5.5 1.5 1.2c0 1.4-3 .9-3 2.4 0 .7.7 1.2 1.5 1.2s1.5-.4 1.5-1.1" strokeLinecap="round" />
        </svg>
      );
    case "Airtable":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M11.4 3.4 4.2 6.4c-.5.2-.5.9 0 1.1l7.2 3c.4.2.8.2 1.2 0l7.2-3c.5-.2.5-.9 0-1.1l-7.2-3a1.6 1.6 0 0 0-1.2 0ZM3.5 9.8v7.6c0 .5.5.8 1 .6l6.7-2.6v-6.6L4.5 9.2c-.5-.2-1 .1-1 .6Zm17 0-6.7 2.8v6.6l6.7-2.6c.4-.2.5-.5.5-.8V10c0-.4-.2-.4-.5-.2Z" />
        </svg>
      );
    case "Salesforce":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M9.5 6.5a4.5 4.5 0 0 1 4.2 2.9 3.5 3.5 0 0 1 4.8 3.2 3 3 0 0 1-.5 5.9H6.5a3.8 3.8 0 0 1-.6-7.5A4.5 4.5 0 0 1 9.5 6.5Z" />
        </svg>
      );
    case "Rippling":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className={className}>
          <path d="M4 8c2.5-2 5.5-2 8 0s5.5 2 8 0M4 13c2.5-2 5.5-2 8 0s5.5 2 8 0M4 18c2.5-2 5.5-2 8 0s5.5 2 8 0" strokeLinecap="round" />
        </svg>
      );
    case "Chase":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className={className}>
          <path d="M8 3h8l5 5v8l-5 5H8l-5-5V8l5-5Z" />
          <rect x="9" y="9" width="6" height="6" />
        </svg>
      );
    case "Carta":
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M12 4a8 8 0 1 0 6.9 12.1l-2.6-1.5A5 5 0 1 1 12 7c1.9 0 3.6 1 4.4 2.6l2.6-1.5A8 8 0 0 0 12 4Z" />
        </svg>
      );
    case "Loom":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={className}>
          <circle cx="12" cy="12" r="2.5" />
          <path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21M5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M18.4 5.6l-3.2 3.2M8.8 15.2l-3.2 3.2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <span className="font-mono text-xs font-bold">
          {name.slice(0, 2).toUpperCase()}
        </span>
      );
  }
}
