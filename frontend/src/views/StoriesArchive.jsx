import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import ArticleCard from "../components/ArticleCard";

// Pass the full list (sliced here) or, for server paging, the current page plus `total`.
export default function StoriesArchive({ articles = [], total, page = 1, pageSize = 100, onPageChange, onBack, isBookmarked = () => false, ...handlers }) {
  const count = total ?? articles.length;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const visible = total != null ? articles : articles.slice((page - 1) * pageSize, page * pageSize);

  const nums = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "...") nums.push("...");
  }

  const go = (p) => {
    onPageChange?.(Math.min(Math.max(1, p), pages));
    window.scrollTo({ top: 0 });
  };

  return (
    <section className="wt-container py-8" aria-labelledby="archive-heading">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 id="archive-heading" className="text-3xl font-extrabold tracking-tight">All stories</h1>
        <button type="button" onClick={onBack} className="flex h-11 items-center gap-2 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 font-bold transition-transform active:scale-95">
          <ArrowLeft size={18} aria-hidden="true" /> Back to Home
        </button>
      </div>

      <div className="grid gap-7" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))" }}>
        {visible.map((a) => (
          <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
        ))}
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
          <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} className="flex h-11 items-center gap-1 rounded-full border border-[var(--wt-line)] px-4 font-bold disabled:opacity-40">
            <ChevronLeft size={18} aria-hidden="true" /> Prev
          </button>
          {nums.map((n, i) =>
            n === "..." ? (
              <span key={`e${i}`} className="px-1 text-[var(--wt-muted)]">...</span>
            ) : (
              <button key={n} type="button" aria-current={n === page ? "page" : undefined} onClick={() => go(n)} className={`h-11 min-w-11 rounded-full px-3 font-bold ${n === page ? "bg-[var(--wt-red)] text-white" : "border border-[var(--wt-line)]"}`}>
                {n}
              </button>
            )
          )}
          <button type="button" disabled={page >= pages} onClick={() => go(page + 1)} className="flex h-11 items-center gap-1 rounded-full border border-[var(--wt-line)] px-4 font-bold disabled:opacity-40">
            Next <ChevronRight size={18} aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}
