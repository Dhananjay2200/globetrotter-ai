import { motion } from "framer-motion";
import ArticleCard from "./ArticleCard";

export default function EditorialGrid({ articles = [], hasMore = false, onViewMore, isBookmarked = () => false, ...handlers }) {
  return (
    <section aria-labelledby="latest-heading" className="wt-container pt-12">
      <h2 id="latest-heading" className="mb-5 text-[28px] font-extrabold tracking-tight sm:text-3xl">Latest Dispatches</h2>

      {articles.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--wt-line)] p-10 text-center text-[var(--wt-muted)]">
          No stories match this filter yet. Try another region or topic.
        </p>
      ) : (
        <div className="grid gap-7" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))" }}>
          {articles.map((a) => (
            <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center py-10">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onViewMore}
            className="h-[52px] rounded-full bg-[var(--wt-red)] px-9 text-[17px] font-bold text-white shadow-[var(--wt-shadow)] transition-[filter] duration-150 hover:brightness-110"
          >
            View More
          </motion.button>
        </div>
      )}
    </section>
  );
}
