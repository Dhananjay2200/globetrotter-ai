import { Bookmark, Share2 } from "lucide-react";
import { formatDate, placeOf, shareArticle } from "../lib/article";
import { getShortCategoryLabel } from "../utils/categories";
import { Placeholder } from "./ArticleCard";

// lead: normalized article; top: up to 4 normalized articles shown beside it.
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
        <article className="relative flex min-h-[420px] min-w-0 flex-[2_1_560px] items-end overflow-hidden rounded-xl bg-[var(--wt-deep)] sm:min-h-[520px]">
          {lead.image ? (
            <img src={lead.image} alt="" className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
          ) : (
            <Placeholder className="absolute inset-0" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#06191F]/95 via-[#06191F]/55 to-transparent" />

          <div className="absolute right-3 top-3 flex gap-2">
            <button type="button" aria-label={saved ? "Remove bookmark" : "Save story"} aria-pressed={saved} onClick={() => onToggleBookmark?.(lead)} className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-[#10242B] transition-transform active:scale-95">
              <Bookmark size={20} aria-hidden="true" className={saved ? "fill-[var(--wt-red)] stroke-[var(--wt-red)]" : ""} />
            </button>
            <button type="button" aria-label="Share story" onClick={handleLeadShare} className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-[#10242B] transition-transform active:scale-95">
              <Share2 size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex max-w-3xl flex-col gap-3 p-5 sm:p-8">
            {lead.category && <span className="self-start rounded-sm bg-[var(--wt-red)] px-3 py-1 text-sm font-bold text-white">{getShortCategoryLabel(lead.category)}</span>}
            <h1 className="text-[32px] font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">{lead.title}</h1>
            {lead.summary && <p className="line-clamp-3 text-base leading-relaxed text-[#DCEBEE] sm:text-lg">{lead.summary}</p>}
            <div className="flex flex-wrap items-center gap-4 text-[15px] text-[#DCEBEE]">
              <span>{[placeOf(lead), formatDate(lead.publishedAt)].filter(Boolean).join(" | ")}</span>
              <button type="button" onClick={() => onOpen?.(lead)} className="h-11 rounded-full border border-white/60 px-5 font-bold text-white transition-[background-color,transform] duration-150 hover:bg-white/15 active:scale-95">
                Read the story
              </button>
            </div>
          </div>
        </article>

        {top.length > 0 && (
          <aside className="min-w-0 flex-[1_1_320px]">
            <h2 className="mb-1 inline-block pb-1 text-[22px] font-extrabold shadow-[0_3px_0_var(--wt-red)]">Top stories</h2>
            <ul>
              {top.slice(0, 4).map((t) => (
                <li key={t.slug} className="border-b border-[var(--wt-line)]">
                  <button type="button" onClick={() => onOpen?.(t)} className="flex w-full gap-3.5 py-4 text-left">
                    <span className="h-[78px] w-[104px] shrink-0 overflow-hidden rounded">
                      {t.image ? <img src={t.image} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <Placeholder className="h-full w-full" />}
                    </span>
                    <span className="flex min-w-0 flex-col gap-1">
                      {t.category && <span className="text-[13px] font-bold text-[var(--wt-teal-ink)]">{getShortCategoryLabel(t.category)}</span>}
                      <span className="text-lg font-bold leading-tight hover:text-[var(--wt-red)]">{t.title}</span>
                      <span className="text-sm text-[var(--wt-muted)]">{[placeOf(t), formatDate(t.publishedAt)].filter(Boolean).join(", ")}</span>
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
