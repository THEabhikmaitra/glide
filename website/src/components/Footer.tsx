import {
  FEATURES_MENU,
  RESOURCES_MENU,
  USE_CASES_MENU,
} from "@/data/siteData";
import { GlideLogo } from "./GlideLogo";

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const link = (href: string, label: string) => (
    <li key={href}>
      <a
        href={href}
        onClick={(e) => {
          e.preventDefault();
          onNavigate(href);
        }}
        className="text-sm text-slate-400 transition-colors hover:text-[#22d3ee]"
      >
        {label}
      </a>
    </li>
  );

  return (
    <footer className="border-t border-[#23232a] bg-[#0a0a0c]">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:grid-cols-5">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Features
            </h3>
            <ul className="mt-3 space-y-2.5">
              {FEATURES_MENU.map((item) => link(item.href, item.label))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Use cases
            </h3>
            <ul className="mt-3 space-y-2.5">
              {USE_CASES_MENU.map((item) => link(item.href, item.label))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Resources
            </h3>
            <ul className="mt-3 space-y-2.5">
              {RESOURCES_MENU.filter((r) => r.href !== "/about").map((item) =>
                link(item.href, item.label),
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Company
            </h3>
            <ul className="mt-3 space-y-2.5">
              {link("/about", "About")}
              {link("/changelog", "Releases")}
              {link("/developers", "CLI & MCP")}
              {link("/admin", "Fleet Analytics")}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Legal &amp; Plans
            </h3>
            <ul className="mt-3 space-y-2.5">
              {link("/pricing", "Pricing")}
              {link("/policy/terms", "Terms of Service")}
              {link("/policy/privacy", "Privacy Policy")}
              {link("/privacy", "Security Architecture")}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#23232a] pt-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5 text-xs text-slate-500">
            <GlideLogo className="h-5 w-5" />
            <span>© 2026 Glide Browser · Windows Tauri v2 + Patchright</span>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
            <a
              href="/developers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/developers");
              }}
              className="hover:text-[#22d3ee]"
            >
              MCP 127.0.0.1:41920
            </a>
            <a
              href="/download"
              onClick={(e) => {
                e.preventDefault();
                onNavigate("/download");
              }}
              className="hover:text-[#22d3ee]"
            >
              Windows x64 / ARM64
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
