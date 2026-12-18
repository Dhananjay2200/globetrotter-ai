import { useLabels, usePreviews } from '../components/TravelTranslations';
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import ArticleCard from "../components/ArticleCard";

export default function StoriesArchive({
  articles = [],
  total,
  page = 1,
  pageSize = 100,
  onPageChange,
  onBack,
  isBookmarked = () => false,
  ...handlers
}) {
  const t = useLabels();
  const count = total ?? articles.length;
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const visible = total != null ? articles : articles.slice((page - 1) * pageSize, page * pageSize);

  const {localize, status} = usePreviews(visible);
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
        <h1 id="archive-heading" className="font-heading text-3xl font-bold tracking-tight text-[var(--wt-ink)]">
          {t.archive}
        </h1>
        <button
          type="button"
          onClick={onBack}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 font-semibold text-[var(--wt-ink)] transition-transform hover:border-[var(--wt-teal)] active:scale-95"
        >
          <ArrowLeft size={18} aria-hidden="true" /> Back to Home
        </button>
      </div>

      {status}
      <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))" }}>
        {visible.map((a) => (
          <ArticleCard key={a.slug} article={localize(a)} bookmarked={isBookmarked(a.slug)} {...handlers} />
        ))}
      </div>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => go(page - 1)}
            className="flex h-11 cursor-pointer items-center gap-1 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 font-semibold text-[var(--wt-ink)] disabled:opacity-40"
          >
            <ChevronLeft size={18} aria-hidden="true" /> Prev
          </button>
          {nums.map((n, i) =>
            n === "..." ? (
              <span key={`e${i}`} className="px-1 text-[var(--wt-muted)]">
                ...
              </span>
            ) : (
              <button
                key={n}
                type="button"
                aria-current={n === page ? "page" : undefined}
                onClick={() => go(n)}
                className={`h-11 min-w-11 cursor-pointer rounded-full px-3 font-semibold ${
                  n === page
                    ? "bg-[var(--wt-teal)] text-white"
                    : "border border-[var(--wt-line)] bg-[var(--wt-surface)] text-[var(--wt-ink)]"
                }`}
              >
                {n}
              </button>
            )
          )}
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => go(page + 1)}
            className="flex h-11 cursor-pointer items-center gap-1 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 font-semibold text-[var(--wt-ink)] disabled:opacity-40"
          >
            Next <ChevronRight size={18} aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}
