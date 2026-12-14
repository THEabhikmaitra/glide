import { useState } from "react";
import { Check } from "lucide-react";
import { PRICING_TIERS } from "@/data/siteData";

interface PricingPageProps {
  onNavigate: (path: string) => void;
}

export function PricingPage({ onNavigate }: PricingPageProps) {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-bold tracking-tight text-[#08182c] sm:text-5xl">
          Connect your keys or run Ollama. Replay at $0.
        </h1>
        <p className="mt-4 text-base text-slate-600">
          Glide does not meter credits or tax your browser runs. Cold compiles use your own BYOK
          key or local Ollama; warm replays cost zero tokens forever.
        </p>

        <div className="mt-7 inline-flex rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            className={`rounded-full px-4 py-1.5 cursor-pointer ${
              billing === "monthly" ? "bg-[#08182c] text-white" : "text-slate-600"
            }`}
          >
            Local / Individual
          </button>
          <button
            type="button"
            onClick={() => setBilling("yearly")}
            className={`rounded-full px-4 py-1.5 cursor-pointer ${
              billing === "yearly" ? "bg-[#08182c] text-white" : "text-slate-600"
            }`}
          >
            Annual / Self-Hosted
          </button>
        </div>
      </div>

      <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
        {PRICING_TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col justify-between rounded-3xl border p-7 ${
              tier.highlight
                ? "border-sky-400 bg-sky-50/40 shadow-lg shadow-sky-500/10"
                : "border-slate-200 bg-white"
            }`}
          >
            <div>
              <h2 className="text-lg font-bold text-[#08182c]">{tier.name}</h2>
              <p className="mt-1 text-xs text-slate-500">{tier.subtitle}</p>
              <div className="mt-5 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold text-[#08182c]">
                  {billing === "monthly" ? tier.monthly : tier.yearly}
                </span>
                <span className="text-xs text-slate-500">/ {tier.period}</span>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {tier.bullets.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <a
              href={tier.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(tier.href);
              }}
              className={`mt-8 block rounded-full px-5 py-2.5 text-center text-sm font-semibold transition-colors ${
                tier.highlight
                  ? "bg-[#08182c] text-white hover:bg-slate-800"
                  : "border border-slate-200 bg-slate-50 text-[#08182c] hover:bg-slate-100"
              }`}
            >
              {tier.cta}
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}
