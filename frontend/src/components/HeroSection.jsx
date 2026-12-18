import { useLabels } from './TravelTranslations';
import { ArrowUpRight, Bookmark, Share2, MapPin } from 'lucide-react';
import { formatDate, placeOf, shareArticle } from '../lib/article';

export default function HeroSection({ lead, hasMoreGuides, isBookmarked, onOpen, onToggleBookmark, onShare }) {
  const t = useLabels();
  if (!lead) return null;
  const saved = isBookmarked(lead.slug);
  async function share() {
    const status = await shareArticle(lead);
    if (['shared','copied'].includes(status)) onShare?.(lead);
  }
  return <section aria-label="Lead story" className="travel-hero" data-guide={lead.articleId}>
    {lead.image && <img key={lead.image} src={lead.image} fetchPriority="high" alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
    <div className="wt-container relative w-full">
      <article className="max-w-4xl">
        <div className="flex flex-wrap gap-2 items-center text-xs font-bold">
          <span className="rounded-full px-3 py-1 bg-[#0E7C7B] uppercase">{t.featured}</span>
          {lead.category && <span className="rounded-full px-3 py-1 bg-[#CDEDEC] text-[#0C171F]">{lead.category}</span>}
        </div>
        <h1 dir="auto">{lead.title}</h1>
        <p dir="auto" className="line-clamp-3 text-sm sm:text-lg text-slate-200">{lead.summary}</p>
        <div className="flex gap-2 items-center mt-4 text-xs text-slate-300"><MapPin size={14}/>{[placeOf(lead),formatDate(lead.publishedAt)].filter(Boolean).join(' / ')}</div>
        <div className="flex flex-wrap gap-2 mt-6">
          <button className="read-guide" onClick={()=>onOpen(lead)}>{t.read} <ArrowUpRight size={17}/></button>
          <button hidden={!hasMoreGuides} className="browse" onClick={()=>document.getElementById('latest-heading')?.scrollIntoView()}>{t.browse}</button>
          <button aria-label={saved?'Remove bookmark':'Save article'} aria-pressed={saved} onClick={()=>onToggleBookmark(lead)}><Bookmark size={17} fill={saved?'currentColor':'none'}/></button>
          <button aria-label="Share article" onClick={share}><Share2 size={17}/></button>
        </div>
      </article>
    </div>
  </section>;
}
