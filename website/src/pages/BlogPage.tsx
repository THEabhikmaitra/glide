import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BLOG_POSTS, type BlogPost } from "@/data/siteData";

interface BlogPageProps {
  slug?: string;
  onNavigate: (path: string) => void;
}

const CATEGORIES: Array<"All" | BlogPost["category"]> = [
  "All",
  "Announcement",
  "Guides",
  "Engineering",
  "Use cases",
];

export function BlogPage({ slug, onNavigate }: BlogPageProps) {
  const [category, setCategory] = useState<"All" | BlogPost["category"]>("All");

  if (slug) {
    const post = BLOG_POSTS.find((p) => p.slug === slug);
    if (!post) {
      return (
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <button
            type="button"
            onClick={() => onNavigate("/blog")}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-600 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Blog
          </button>
          <h1 className="mt-6 text-2xl font-bold text-[#08182c]">Article not found</h1>
        </div>
      );
    }

    return (
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate("/blog")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#08182c] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All posts
        </button>
        <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-700">
            {post.category}
          </span>
          <span>·</span>
          <span>{post.date}</span>
          <span>·</span>
          <span>{post.readTime}</span>
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#08182c] sm:text-4xl">
          {post.title}
        </h1>
        <p className="mt-4 text-lg text-slate-600">{post.excerpt}</p>

        <div className="mt-8 space-y-5 text-base leading-relaxed text-slate-700">
          {post.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        {post.codeSample && (
          <pre className="mt-8 overflow-x-auto rounded-2xl bg-slate-950 p-5 font-mono text-xs leading-relaxed text-sky-200">
            {post.codeSample}
          </pre>
        )}
      </article>
    );
  }

  const visible =
    category === "All"
      ? BLOG_POSTS
      : BLOG_POSTS.filter((p) => p.category === category);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-4xl font-bold tracking-tight text-[#08182c]">Blog</h1>
        <p className="mt-2 text-base text-slate-600">
          Engineering notes on 0-token replay, Windows DPAPI, Patchright stealth, and MCP.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                category === cat
                  ? "bg-[#08182c] text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {visible.map((post) => (
          <a
            key={post.slug}
            href={`/blog/${post.slug}`}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(`/blog/${post.slug}`);
            }}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-sky-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                  {post.category}
                </span>
                <span>{post.date}</span>
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#08182c]">{post.title}</h2>
              <p className="mt-2 text-sm text-slate-600">{post.excerpt}</p>
            </div>
            <div className="mt-5 text-xs font-semibold text-sky-600">
              Read article ({post.readTime}) →
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
