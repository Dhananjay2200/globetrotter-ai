import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Bookmark, Heart, MessageCircle, Share2 } from "lucide-react";
import { formatDate, placeOf, shareArticle } from "../lib/article";
import { getShortCategoryLabel } from "../utils/categories";

const EASE_OUT = [0.23, 1, 0.32, 1];

export function Placeholder({ className = "" }) {
  return (
    <div className={`relative overflow-hidden bg-[var(--wt-teal)] ${className}`} aria-hidden="true">
      <svg viewBox="0 0 120 60" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d="M0 60 L28 24 L46 42 L72 8 L98 38 L120 22 L120 60 Z" fill="#fff" fillOpacity=".35" />
      </svg>
    </div>
  );
}

export function ActionButton({ label, onClick, pressed, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className="flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 text-[15px] text-[var(--wt-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--wt-chip)] active:scale-95"
    >
      {children}
    </button>
  );
}

export default function ArticleCard({
  article,
  bookmarked = false,
  isLiked = () => false,
  onOpen,
  onToggleBookmark,
  onLike,
  onShare,
  onComment,
}) {
  const reduce = useReducedMotion();
  const [shareNote, setShareNote] = useState("");
  const liked = isLiked(article);

  async function share() {
    const r = await shareArticle({ slug: article.slug, title: article.title, summary: article.summary });
    if (r === "shared" || r === "copied") {
      onShare?.(article);
    }
    setShareNote(r === "copied" ? "Link copied" : r === "failed" ? "Could not share" : "");
    if (r !== "shared") setTimeout(() => setShareNote(""), 1800);
  }

  return (
    <motion.article
      initial={false}
      whileHover={reduce ? undefined : { y: -3 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className="group flex flex-col overflow-hidden rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)]"
    >
      <button type="button" onClick={() => onOpen?.(article)} className="relative block aspect-[16/10] w-full overflow-hidden text-left" aria-label={`Read ${article.title}`}>
        {article.image ? (
          <img src={article.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
        ) : (
          <Placeholder className="h-full w-full" />
        )}
        {article.category && (
          <span className="absolute left-3 top-3 rounded-sm bg-white px-2.5 py-1 text-[13px] font-bold text-[var(--wt-deep)]">{getShortCategoryLabel(article.category)}</span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <p className="text-sm text-[var(--wt-muted)]">
          {[placeOf(article), formatDate(article.publishedAt)].filter(Boolean).join(" | ")}
        </p>
        <h3 className="text-[21px] font-extrabold leading-tight tracking-tight sm:text-[22px]">
          <button type="button" onClick={() => onOpen?.(article)} className="text-left hover:text-[var(--wt-red)]">
            {article.title}
          </button>
        </h3>
        {article.summary && <p className="line-clamp-3 text-base leading-relaxed text-[var(--wt-body)]">{article.summary}</p>}
      </div>

      <div className="flex items-center gap-0.5 border-t border-[var(--wt-line)] px-2.5 py-1.5">
        <ActionButton label={bookmarked ? "Remove bookmark" : "Save story"} pressed={bookmarked} onClick={() => onToggleBookmark?.(article)}>
          <Bookmark size={20} aria-hidden="true" className={bookmarked ? "fill-[var(--wt-red)] stroke-[var(--wt-red)]" : ""} />
        </ActionButton>
        <ActionButton label={`Like, ${article.likes} likes`} pressed={liked} onClick={() => onLike?.(article)}>
          <Heart size={20} aria-hidden="true" className={liked ? "fill-[var(--wt-red)] stroke-[var(--wt-red)]" : ""} />
          <span>{article.likes}</span>
        </ActionButton>
        <ActionButton label={`Comments, ${article.comments}`} onClick={() => (onComment ?? onOpen)?.(article)}>
          <MessageCircle size={20} aria-hidden="true" />
          <span>{article.comments}</span>
        </ActionButton>
        <span role="status" className="ml-auto mr-1 text-[13px] text-[var(--wt-muted)]">{shareNote}</span>
        <ActionButton label="Share story" onClick={share}>
          <Share2 size={20} aria-hidden="true" />
        </ActionButton>
      </div>
    </motion.article>
  );
}
