import { USE_CASES } from "@/data/siteData";

interface UseCasePageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function UseCasePage({ slug, onNavigate }: UseCasePageProps) {
  const item = USE_CASES[slug] ?? USE_CASES.operations;

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 space-y-10">
      <div className="max-w-2xl">
        <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
          Use Case
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-[#08182c]">
          {item.title}
        </h1>
        <p className="mt-3 text-lg font-medium text-slate-700">{item.tagline}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.summary}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {item.workflows.map((wf) => (
          <div key={wf.name} className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="font-mono text-[11px] font-semibold text-sky-700">
              {wf.trigger}
            </div>
            <h2 className="mt-2 text-base font-bold text-[#08182c]">{wf.name}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{wf.result}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Sample Cold Prompt → Compiled 0-Token Routine
        </div>
        <div className="mt-2 text-sm text-sky-300">&ldquo;{item.samplePrompt}&rdquo;</div>
        <pre className="mt-4 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
          {item.sampleScript}
        </pre>
      </div>

      <div>
        <a
          href="/download"
          onClick={(e) => {
            e.preventDefault();
            onNavigate("/download");
          }}
          className="inline-flex rounded-full bg-[#08182c] px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Download Glide for Windows
        </a>
      </div>
    </div>
  );
}
