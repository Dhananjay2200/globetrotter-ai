import { useLabels } from './TravelTranslations';
import { motion } from "framer-motion";
import ArticleCard from "./ArticleCard";

export default function EditorialGrid({
  articles = [],
  hasMore = false,
  onViewMore,
  isBookmarked = () => false,
  ...handlers
}) {
  const t = useLabels();
  return (
    <section aria-labelledby="latest-heading" className="wt-container pt-12">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="latest-heading" className="font-heading text-[26px] font-bold tracking-tight text-[var(--wt-ink)] sm:text-[30px]">
          {t.latest}
        </h2>
        {hasMore && (
          <button
            type="button"
            onClick={onViewMore}
            className="cursor-pointer text-sm font-semibold text-[var(--wt-teal)] hover:underline"
          >
            {t.browse}
          </button>
        )}
      </div>

      {articles.length === 0 ? (
        <p className="rounded-[14px] border border-dashed border-[var(--wt-line)] bg-[var(--wt-surface)] p-10 text-center text-[var(--wt-muted)]">
          No articles match this filter yet. Try another region or topic.
        </p>
      ) : (
        <div className="grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))" }}>
          {articles.map((a) => (
            <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-10 pb-4">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onViewMore}
            className="h-12 cursor-pointer rounded-full bg-[var(--wt-sunset)] px-9 text-[16px] font-semibold text-white shadow-[var(--wt-shadow)] transition-[filter] duration-150 hover:brightness-105"
          >
            {t.more}
          </motion.button>
        </div>
      )}
    </section>
  );
}
