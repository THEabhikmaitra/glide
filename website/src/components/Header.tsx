import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { GlideLogo } from "./GlideLogo";
import {
  FEATURES_MENU,
  RESOURCES_MENU,
  USE_CASES_MENU,
  type NavItem,
} from "@/data/siteData";

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

type OpenMenu = "features" | "use-cases" | "resources" | null;

function FeaturePreviewCard({
  previewKey,
}: {
  previewKey: NonNullable<NavItem["previewKey"]>;
}) {
  switch (previewKey) {
    case "browser":
      return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>0-Token Compiler</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] text-emerald-700">
                0 tok replay
              </span>
            </div>
            <div className="mt-2 break-all font-mono text-[11px] text-slate-800">
              locator(&apos;body&apos;).ariaSnapshot() → Patchright + XHR/GraphQL
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold text-[#08182c]">
              Browser &amp; 0-Token Replay
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Cold exploration compiles once. Warm runs cost $0 forever.
            </p>
          </div>
        </div>
      );
    case "vault":
      return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-sky-50/70 p-4">
          <div className="rounded-lg border border-sky-200 bg-white p-3 shadow-xs space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px]">
              <span className="truncate font-mono text-slate-700">// AUTOFILL:github.com</span>
              <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-sky-300">
                DPAPI
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Import Chrome, 1Password &amp; Bitwarden CSV in one click.
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold text-[#08182c]">
              Switch in one click.
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Encrypted via Windows CryptProtectData; invisible to AI prompts.
            </p>
          </div>
        </div>
      );
    case "agents":
      return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-indigo-50/60 p-4">
          <div className="space-y-2 rounded-lg border border-indigo-200 bg-white p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-900">HITL Guard Mode</span>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                Approval required
              </span>
            </div>
            <p className="text-[11px] text-slate-600">
              Pauses payments, sends &amp; deletes across parallel profiles.
            </p>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold text-[#08182c]">
              Multi-Bot &amp; HITL
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Non-focus-stealing 1440×900 bots with human safety gates.
            </p>
          </div>
        </div>
      );
    case "cli":
      return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-slate-800 bg-slate-950 p-4 text-slate-100">
          <div className="font-mono text-[11px] leading-relaxed">
            <div className="text-slate-400">Claude Code / Cursor / Codex</div>
            <div className="mt-1.5 text-sky-300">
              $ glide.exe exec &quot;pull unpaid invoices&quot; --guard
            </div>
            <div className="text-indigo-300">$ glide.exe mcp # stdio &amp; :41920</div>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold text-white">CLI &amp; MCP</div>
            <p className="mt-0.5 text-xs text-slate-400">
              Spawn Glide over stdio or connect via local HTTP JSON-RPC.
            </p>
          </div>
        </div>
      );
    case "privacy":
      return (
        <div className="flex h-full flex-col justify-between rounded-xl border border-slate-800 bg-zinc-950 p-4 text-zinc-100">
          <div className="break-all font-mono text-[10px] leading-relaxed text-zinc-400">
            <div>CryptProtectData() → LocalFree(pbData)</div>
            <div className="text-emerald-400">zeroize(plaintext) → WAL SQLite</div>
            <div>%LOCALAPPDATA%\Glide\memory\global.md</div>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold text-white">
              Your privacy comes first.
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Single-writer SQLite + local Ollama + DPAPI encryption.
            </p>
          </div>
        </div>
      );
  }
}

export function Header({ currentPath, onNavigate }: HeaderProps) {
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [hoveredFeature, setHoveredFeature] =
    useState<NonNullable<NavItem["previewKey"]>>("browser");
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const go = (path: string) => {
    setOpenMenu(null);
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <a
          href="/"
          aria-label="Glide"
          aria-current={currentPath === "/" ? "page" : undefined}
          onClick={(e) => {
            e.preventDefault();
            go("/");
          }}
          className="flex items-center gap-2.5 font-bold tracking-tight text-[#08182c]"
        >
          <GlideLogo className="h-7 w-7" />
          <span className="text-lg">Glide</span>
        </a>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {/* Features Mega-Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu("features")}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <button
              type="button"
              aria-expanded={openMenu === "features"}
              aria-controls="nav-features-menu"
              onClick={() =>
                setOpenMenu(openMenu === "features" ? null : "features")
              }
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#08182c] cursor-pointer"
            >
              Features
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>

            {openMenu === "features" && (
              <div
                id="nav-features-menu"
                className="absolute left-0 top-full pt-2 w-[620px]"
              >
                <div className="grid grid-cols-12 gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10">
                  <ul className="col-span-7 space-y-1">
                    {FEATURES_MENU.map((item) => (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          aria-current={
                            currentPath === item.href ? "page" : undefined
                          }
                          onMouseEnter={() => {
                            if (item.previewKey) setHoveredFeature(item.previewKey);
                          }}
                          onFocus={() => {
                            if (item.previewKey) setHoveredFeature(item.previewKey);
                          }}
                          onClick={(e) => {
                            e.preventDefault();
                            go(item.href);
                          }}
                          className="block rounded-xl px-3 py-2 transition-colors hover:bg-slate-50"
                        >
                          <div className="text-sm font-semibold text-[#08182c]">
                            {item.label}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.description}
                          </div>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <div className="col-span-5 min-w-0">
                    <FeaturePreviewCard previewKey={hoveredFeature} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Use cases */}
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu("use-cases")}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <button
              type="button"
              aria-expanded={openMenu === "use-cases"}
              aria-controls="nav-usecases-menu"
              onClick={() =>
                setOpenMenu(openMenu === "use-cases" ? null : "use-cases")
              }
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#08182c] cursor-pointer"
            >
              Use cases
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
            {openMenu === "use-cases" && (
              <div
                id="nav-usecases-menu"
                className="absolute left-0 top-full pt-2 w-72"
              >
                <ul className="space-y-1 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/10">
                  {USE_CASES_MENU.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        aria-current={
                          currentPath === item.href ? "page" : undefined
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          go(item.href);
                        }}
                        className="block rounded-xl px-3 py-2 transition-colors hover:bg-slate-50"
                      >
                        <div className="text-sm font-semibold text-[#08182c]">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.description}
                        </div>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Resources */}
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu("resources")}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <button
              type="button"
              aria-expanded={openMenu === "resources"}
              aria-controls="nav-resources-menu"
              onClick={() =>
                setOpenMenu(openMenu === "resources" ? null : "resources")
              }
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#08182c] cursor-pointer"
            >
              Resources
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
            {openMenu === "resources" && (
              <div
                id="nav-resources-menu"
                className="absolute left-0 top-full pt-2 w-72"
              >
                <ul className="space-y-1 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/10">
                  {RESOURCES_MENU.map((item) => (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        aria-current={
                          currentPath === item.href ? "page" : undefined
                        }
                        onClick={(e) => {
                          e.preventDefault();
                          go(item.href);
                        }}
                        className="block rounded-xl px-3 py-2 transition-colors hover:bg-slate-50"
                      >
                        <div className="text-sm font-semibold text-[#08182c]">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.description}
                        </div>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <a
            href="/pricing"
            aria-current={currentPath === "/pricing" ? "page" : undefined}
            onClick={(e) => {
              e.preventDefault();
              go("/pricing");
            }}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#08182c] aria-[current=page]:text-sky-600"
          >
            Pricing
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href="/download"
            onClick={(e) => {
              e.preventDefault();
              go("/download");
            }}
            className="hidden rounded-full bg-[#08182c] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 sm:inline-flex"
          >
            Download
          </a>
          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex rounded-lg p-2 text-slate-700 hover:bg-slate-100 md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="space-y-4 text-sm">
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Features
              </div>
              <div className="space-y-1">
                {FEATURES_MENU.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      go(item.href);
                    }}
                    className="block rounded-lg px-2 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Use cases
              </div>
              <div className="grid grid-cols-2 gap-1">
                {USE_CASES_MENU.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      go(item.href);
                    }}
                    className="rounded-lg px-2 py-1.5 font-medium text-slate-800 hover:bg-slate-50"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <a
                href="/pricing"
                onClick={(e) => {
                  e.preventDefault();
                  go("/pricing");
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium"
              >
                Pricing
              </a>
              <a
                href="/blog"
                onClick={(e) => {
                  e.preventDefault();
                  go("/blog");
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium"
              >
                Blog
              </a>
              <a
                href="/download"
                onClick={(e) => {
                  e.preventDefault();
                  go("/download");
                }}
                className="rounded-full bg-[#08182c] px-4 py-1.5 font-semibold text-white"
              >
                Download for Windows
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
