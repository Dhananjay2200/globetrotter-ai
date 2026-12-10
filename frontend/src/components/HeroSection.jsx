import { ArrowRight, Bookmark, Share2 } from "lucide-react";
import { formatDate, placeOf, shareArticle } from "../lib/article";
import { getShortCategoryLabel } from "../utils/categories";
import { Placeholder } from "./ArticleCard";

export default function HeroSection({ lead, top = [], isBookmarked = () => false, onOpen, onToggleBookmark, onShare }) {
  if (!lead) return null;
  const saved = isBookmarked(lead.slug);

  async function handleLeadShare() {
    const r = await shareArticle({ slug: lead.slug, title: lead.title, summary: lead.summary });
    if (r === "shared" || r === "copied") {
      onShare?.(lead);
    }
  }

  return (
    <section aria-label="Lead story" className="wt-container pt-6 sm:pt-8">
      <div className="flex flex-wrap gap-7">
        <article className="relative flex min-h-[420px] min-w-0 flex-[2_1_560px] items-end overflow-hidden rounded-[14px] bg-[#13232F] shadow-[var(--wt-shadow)] sm:min-h-[500px]">
          {lead.image ? (
            <img src={lead.image} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
          ) : (
            <Placeholder className="absolute inset-0" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#13232F]/95 via-[#13232F]/50 to-transparent" />

          <div className="absolute right-3.5 top-3.5 flex gap-2">
            <button
              type="button"
              aria-label={saved ? "Remove bookmark" : "Save article"}
              aria-pressed={saved}
              onClick={() => onToggleBookmark?.(lead)}
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/95 text-[#13232F] transition-transform active:scale-95"
            >
              <Bookmark size={20} aria-hidden="true" className={saved ? "fill-[var(--wt-teal)] stroke-[var(--wt-teal)]" : ""} />
            </button>
            <button
              type="button"
              aria-label="Share article"
              onClick={handleLeadShare}
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full bg-white/95 text-[#13232F] transition-transform active:scale-95"
            >
              <Share2 size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex max-w-3xl flex-col gap-3 p-5 sm:p-8">
            {lead.category && (
              <span className="self-start rounded-full bg-[var(--wt-mist)] px-3 py-1 text-xs font-semibold text-[#0E7C7B]">
                {getShortCategoryLabel(lead.category)}
              </span>
            )}
            <h1 className="font-heading text-[30px] font-bold leading-[1.12] tracking-tight text-white sm:text-[42px]">
              {lead.title}
            </h1>
            {lead.summary && (
              <p className="line-clamp-3 text-base leading-relaxed text-[#FFF6E9]/90 sm:text-lg">{lead.summary}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-[14px] text-[#FFF6E9]/85">
              <span>{[placeOf(lead), formatDate(lead.publishedAt)].filter(Boolean).join(" | ")}</span>
              <button
                type="button"
                onClick={() => onOpen?.(lead)}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[var(--wt-sunset)] px-6 font-semibold text-white transition-transform duration-150 hover:brightness-105 active:scale-95"
              >
                Read article <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </article>

        {top.length > 0 && (
          <aside className="min-w-0 flex-[1_1_320px] rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
            <h2 className="mb-2 inline-block pb-1.5 font-heading text-[20px] font-bold text-[var(--wt-ink)] shadow-[0_3px_0_var(--wt-teal)]">
              Top stories
            </h2>
            <ul>
              {top.slice(0, 4).map((t) => (
                <li key={t.slug} className="border-b border-[var(--wt-line)] last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onOpen?.(t)}
                    className="group flex w-full cursor-pointer gap-3.5 py-3.5 text-left"
                  >
                    <span className="h-[74px] w-[108px] shrink-0 overflow-hidden rounded-[10px]">
                      {t.image ? (
                        <img src={t.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      ) : (
                        <Placeholder className="h-full w-full" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      {t.category && (
                        <span className="text-[12px] font-semibold text-[var(--wt-teal)]">
                          {getShortCategoryLabel(t.category)}
                        </span>
                      )}
                      <span className="line-clamp-2 font-heading text-[16px] font-bold leading-snug text-[var(--wt-ink)] group-hover:text-[var(--wt-teal)]">
                        {t.title}
                      </span>
                      <span className="text-xs text-[var(--wt-muted)]">
                        {[placeOf(t), formatDate(t.publishedAt)].filter(Boolean).join(", ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </section>
  );
}
