const fs = require("fs");

const files = [
  "c:/GlideX/website/src/pages/DownloadPage.tsx",
  "c:/GlideX/website/src/pages/PricingPage.tsx",
  "c:/GlideX/website/src/pages/FeaturePages.tsx",
  "c:/GlideX/website/src/pages/BlogPage.tsx",
  "c:/GlideX/website/src/pages/UseCasePage.tsx",
  "c:/GlideX/website/src/pages/InfoPages.tsx",
  "c:/GlideX/website/src/pages/AdminFleetPage.tsx",
  "c:/GlideX/website/src/components/InteractiveBrowserMockup.tsx",
];

const commonReplacements = [
  ["bg-white", "bg-[#0a0a0c]"],
  ["bg-slate-50", "bg-[#111114]"],
  ["bg-slate-950", "bg-[#0a0a0c]"],
  ["text-[#08182c]", "text-[#f4f4f5]"],
  ["text-slate-900", "text-[#f4f4f5]"],
  ["text-slate-800", "text-slate-300"],
  ["text-slate-700", "text-slate-300"],
  ["text-slate-600", "text-slate-400"],
  ["border-slate-200", "border-[#23232a]"],
  ["border-slate-100", "border-[#23232a]"],
  ["border-slate-800", "border-[#334155]"],
  ["hover:bg-slate-100", "hover:bg-[#16161b]"],
  ["hover:bg-slate-50", "hover:bg-[#16161b]"],
  ["hover:text-[#08182c]", "hover:text-[#22d3ee]"],
  ["hover:text-slate-900", "hover:text-[#f4f4f5]"],
  ["text-emerald-600", "text-emerald-400"],
  ["text-indigo-600", "text-indigo-400"],
  ["text-amber-500", "text-amber-400"],
  ["text-sky-600", "text-sky-400"],
  ["text-blue-600", "text-blue-400"],
  ["bg-slate-100", "bg-[#111114]"],
  ["bg-emerald-100", "bg-emerald-500/20"],
  ["bg-sky-100", "bg-sky-500/20"],
  ["text-emerald-800", "text-emerald-300"],
  ["text-indigo-700", "text-indigo-400"],
  ["text-sky-700", "text-sky-400"],
  ["shadow-slate-900/10", "shadow-black/40"],
  ["bg-slate-800", "bg-[#1f2937]"],
  ["text-zinc-950", "text-cyan-300"],
  ["text-zinc-900", "text-[#f4f4f5]"],
];

let totalReplacements = 0;
for (const file of files) {
  let content = fs.readFileSync(file, "utf8");
  let fileCount = 0;
  for (const [oldStr, newStr] of commonReplacements) {
    const before = content;
    content = content.split(oldStr).join(newStr);
    if (content !== before) fileCount++;
  }
  fs.writeFileSync(file, content);
  totalReplacements += fileCount;
  console.log(`${file}: ${fileCount}/${commonReplacements.length} replacements`);
}
console.log(`\nTotal: ${totalReplacements} replacements across ${files.length} files`);