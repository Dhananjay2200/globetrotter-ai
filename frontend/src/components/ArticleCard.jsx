import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bookmark, Heart, MapPin, MessageCircle, Share2 } from "lucide-react";
import { formatDate, placeOf, shareArticle } from "../lib/article";
import { getShortCategoryLabel } from "../utils/categories";

const EASE_OUT = [0.23, 1, 0.32, 1];

export function Placeholder({ className = "" }) {
  return (
    <div className={`relative overflow-hidden bg-[var(--wt-mist)] ${className}`} aria-hidden="true">
      <svg viewBox="0 0 120 60" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d="M0 60 L28 24 L46 42 L72 8 L98 38 L120 22 L120 60 Z" fill="#0E7C7B" fillOpacity=".22" />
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
      className="flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-[14px] text-[var(--wt-ink)] transition-[background-color,transform] duration-150 hover:bg-[var(--wt-mist)]/60 active:scale-95"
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
  const [failed, setFailed] = useState(null);
  const liked = isLiked(article);
  const place = placeOf(article);

  async function share() {
    const r = await shareArticle({ slug: article.slug, title: article.title, summary: article.summary });
    if (r === "shared" || r === "copied") {
      onShare?.(article);
    }
    setShareNote(r === "copied" ? "Copied" : r === "failed" ? "Error" : "");
    if (r !== "shared") setTimeout(() => setShareNote(""), 1800);
  }

  return (
    <motion.article data-guide={article.articleId}
      initial={false}
      whileHover={reduce ? undefined : { y: -3 }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
      className="travel-card group flex flex-col overflow-hidden rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)]"
    >
      <button
        type="button"
        onClick={() => onOpen?.(article)}
        className="relative block aspect-video w-full cursor-pointer overflow-hidden text-left"
        aria-label={`Read ${article.title}`}
      >
        {article.image && failed !== article.image ? (
          <img
            src={article.image} onError={()=>setFailed(article.image)}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <Placeholder className="h-full w-full" />
        )}
        {article.category && (
          <span className="absolute left-3 top-3 rounded-full bg-[var(--wt-mist)] px-3 py-1 text-[12px] font-semibold text-[var(--wt-teal)] shadow-xs">
            {getShortCategoryLabel(article.category)}
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-[var(--wt-muted)]">
          {place && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--wt-sand)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--wt-ink)]">
              <MapPin size={12} className="text-[var(--wt-teal)]" aria-hidden="true" />
              {place}
            </span>
          )}
          {article.publishedAt && <span>{formatDate(article.publishedAt)}</span>}
        </div>

        <h3 className="font-heading text-[19px] font-bold leading-snug tracking-tight text-[var(--wt-ink)] sm:text-[20px]">
          <button
            type="button"
            onClick={() => onOpen?.(article)}
            className="cursor-pointer text-left transition-colors hover:text-[var(--wt-teal)]"
          >
            {article.title}
          </button>
        </h3>

        {article.summary && (
          <p className="line-clamp-3 text-[15px] leading-relaxed text-[var(--wt-body)]">{article.summary}</p>
        )}
      </div>

      <div className="flex items-center gap-0.5 border-t border-[var(--wt-line)] px-2.5 py-2">
        <ActionButton
          label={bookmarked ? "Remove bookmark" : "Save article"}
          pressed={bookmarked}
          onClick={() => onToggleBookmark?.(article)}
        >
          <Bookmark
            size={18}
            aria-hidden="true"
            className={bookmarked ? "fill-[var(--wt-teal)] stroke-[var(--wt-teal)]" : ""}
          />
        </ActionButton>
        <ActionButton label={`Like, ${article.likes} likes`} pressed={liked} onClick={() => onLike?.(article)}>
          <Heart
            size={18}
            aria-hidden="true"
            className={liked ? "fill-[var(--wt-sunset)] stroke-[var(--wt-sunset)]" : ""}
          />
          <span>{article.likes}</span>
        </ActionButton>
        <ActionButton label={`Comments, ${article.comments}`} onClick={() => (onComment ?? onOpen)?.(article)}>
          <MessageCircle size={18} aria-hidden="true" />
          <span>{article.comments}</span>
        </ActionButton>
        <ActionButton label={`Share article, ${article.shares ?? 0} shares`} onClick={share}>
          <Share2 size={18} aria-hidden="true" />
          <span>{article.shares ?? 0}</span>
        </ActionButton>
        {shareNote && (
          <span role="status" className="ml-1 text-[12px] font-medium text-[var(--wt-teal)]">
            {shareNote}
          </span>
        )}

        <button
          type="button"
          onClick={() => onOpen?.(article)}
          className="ml-auto inline-flex h-10 cursor-pointer items-center gap-1 rounded-full bg-[var(--wt-sunset)] px-4 text-sm font-semibold text-white transition-transform hover:brightness-105 active:scale-95"
        >
          Read <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>
    </motion.article>
  );
}
