import { ArrowUpRight, Bookmark, Share2, MapPin } from 'lucide-react';
import { formatDate, placeOf, shareArticle } from '../lib/article';

export default function HeroSection({ lead, stats, isBookmarked, onOpen, onToggleBookmark, onShare }) {
  if (!lead) return null;
  const saved = isBookmarked(lead.slug);
  async function share() {
    const status = await shareArticle(lead);
    if (['shared','copied'].includes(status)) onShare?.(lead);
  }
  return <section aria-label="Lead story" className="travel-hero">
    {lead.image && <img key={lead.image} src={lead.image} fetchPriority="high" alt="" onError={e=>{e.currentTarget.hidden=true}}/>}
    <div className="wt-container relative w-full grid lg:grid-cols-[1.55fr_1fr] items-end gap-8 lg:gap-14">
      <article className="min-w-0">
        <div className="flex flex-wrap gap-2 items-center text-xs font-bold">
          <span className="rounded-full px-3 py-1 bg-[#7c3aed] uppercase">Featured guide</span>
          {lead.category && <span className="rounded-full px-3 py-1 bg-[#a3e635] text-[#0b0e17]">{lead.category}</span>}
        </div>
        <h1 dir="auto">{lead.title}</h1>
        <p dir="auto" className="line-clamp-3 text-sm sm:text-lg text-slate-200">{lead.summary}</p>
        <div className="flex gap-2 items-center mt-4 text-xs text-slate-300"><MapPin size={14}/>{[placeOf(lead),formatDate(lead.publishedAt)].filter(Boolean).join(' / ')}</div>
        <div className="flex flex-wrap gap-2 mt-6">
          <button className="read-guide" onClick={()=>onOpen(lead)}>Read guide <ArrowUpRight size={17}/></button>
          <button hidden={stats.Guides < 2} className="browse" onClick={()=>document.getElementById('latest-heading')?.scrollIntoView()}>Browse guides</button>
          <button aria-label={saved?'Remove bookmark':'Save article'} aria-pressed={saved} onClick={()=>onToggleBookmark(lead)}><Bookmark size={17} fill={saved?'currentColor':'none'}/></button>
          <button aria-label="Share article" onClick={share}><Share2 size={17}/></button>
        </div>
      </article>
      <aside className="rounded-2xl border border-white/15 bg-[#151a28]/95 p-5 shadow-xl">
        <div className="flex justify-between items-center text-xs uppercase font-bold mb-4"><span>Travel collection</span><span className="text-[#a3e635]">In this view</span></div>
        <dl className="grid grid-cols-3 gap-2">{Object.entries(stats).map(([name,n])=><div key={name} className="bg-[#0b0e17] border border-white/10 rounded-xl p-3"><dt className="text-xs text-slate-300">{name}</dt><dd className="text-2xl font-black mt-1">{n}</dd></div>)}</dl>
      </aside>
    </div>
  </section>;
}
