import React, { useState } from 'react';
import { ArrowUpRight, Play, ShieldAlert, TrendingUp, X } from 'lucide-react';
import {
  GALLERY_PHOTOS,
  TRENDING_DESTINATIONS,
  UI_COPY,
  VIDEO_REELS,
  VISA_ALERTS,
} from '../../data/newsPortalData';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80';

function StoryThumb({ src, alt, className = '', eager = false }) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={failed || !src ? FALLBACK_IMG : src}
      alt={alt || 'World Tourist dispatch'}
      loading={eager ? 'eager' : 'lazy'}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

export default function PortalSections({ lang, posts = [], onOpenPost, onSelectSection, onOpenAll }) {
  const [activeVideo, setActiveVideo] = useState(null);
  const [activePhoto, setActivePhoto] = useState(null);
  const copy = UI_COPY[lang] || UI_COPY.en;

  const matchPosts = (keywords, fallbackStart) => {
    const keyOf = (x) => x?.slug || x?.id || x?.title;
    const matched = posts.filter((p) => {
      const hay = `${p.category || ''} ${p.title || ''} ${p.destination || ''}`.toLowerCase();
      return keywords.some((k) => hay.includes(k));
    });
    if (matched.length >= 4) return matched.slice(0, 4);
    const seen = new Set(matched.map(keyOf));
    const rotated = [...posts.slice(fallbackStart), ...posts.slice(0, fallbackStart)];
    const extras = rotated.filter((p) => !seen.has(keyOf(p)));
    return [...matched, ...extras].slice(0, 4);
  };

  const categoryBlocks = [
    {
      id: 'Destinations',
      title: 'Destinations',
      flip: false,
      items: matchPosts(['city', 'cities', 'island', 'heritage', 'mountain', 'nature', 'reef'], 0),
    },
    {
      id: 'Food',
      title: 'Food & Culinary Trails',
      flip: true,
      items: matchPosts(['food', 'culinary', 'feast', 'market', 'cuisine', 'kitchen'], 4),
    },
    {
      id: 'Adventure',
      title: 'Adventure & Overland',
      flip: false,
      items: matchPosts(['adventure', 'hiking', 'safari', 'volc', 'waterfall', 'trail', 'road'], 8),
    },
    {
      id: 'Budget Travel',
      title: 'Budget Travel',
      flip: true,
      items: matchPosts(['budget', 'plovdiv', 'rail', 'backpacking', 'hostel', 'cheap'], 12),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-12 pb-10">
      {/* 5. Trending Destinations (1-10) on Glass Slab */}
      <section aria-label={copy.trendingTitle} className="spatial-glass rounded-3xl p-5 sm:p-7">
        <div className="flex items-center justify-between border-b border-[var(--divider)] pb-3 mb-5">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-[#E8553D]" aria-hidden="true" />
            <h2 className="font-editorial font-bold text-2xl sm:text-3xl text-[var(--text-primary)]">
              {copy.trendingTitle}
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">Top 10 Today</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {TRENDING_DESTINATIONS.map((item) => (
            <button
              key={item.rank}
              type="button"
              onClick={() => onSelectSection?.('Destinations')}
              className="wt-card-lift relative p-4 rounded-2xl border border-[var(--glass-border)] bg-[var(--input-bg)] text-left overflow-hidden cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="font-mono-tabular font-bold text-5xl leading-none select-none pointer-events-none block mb-1 text-transparent"
                style={{ WebkitTextStroke: '1.5px var(--map-stroke)' }}
              >
                {item.rank}
              </span>
              <div className="font-editorial font-bold text-base text-[var(--text-primary)] truncate">
                {item.place}
              </div>
              <div className="flex items-center justify-between gap-2 mt-1 text-xs">
                <span className="text-[var(--text-muted)] truncate">{item.tag}</span>
                <span className="font-mono-tabular font-bold text-[#F4A62A] shrink-0">{item.delta}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 6. Varied Category Sections (Destinations, Food, Adventure, Budget Travel) */}
      {categoryBlocks.map((block) => {
        if (block.items.length === 0) return null;
        const lead = block.items[0];
        const rest = block.items.slice(1, 4);
        return (
          <section key={block.id} id={`sec-${block.id}`} className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-[var(--divider)] pb-2.5">
              <h2 className="font-editorial font-bold text-2xl sm:text-3xl text-[var(--text-primary)]">
                {block.title}
              </h2>
              <button
                type="button"
                onClick={() => onOpenAll?.()}
                className="text-xs sm:text-sm font-semibold text-[#E8553D] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{copy.viewMore}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Large Story */}
              <div className={block.flip ? 'lg:col-span-6 lg:order-2' : 'lg:col-span-6'}>
                <button
                  type="button"
                  onClick={() => onOpenPost?.(lead)}
                  className="wt-card-lift group w-full h-full text-left spatial-glass rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer"
                >
                  <div className="relative aspect-video w-full overflow-hidden">
                    <StoryThumb src={lead.primary_image_url} alt={lead.title} className="w-full h-full" />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#0A2E3A] via-[#0A2E3A]/35 to-transparent"
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#E8553D] text-white text-[11px] font-bold">
                      {lead.category || block.title}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-5 text-[#FBF8F2]">
                      <h3 className="font-editorial font-bold text-xl sm:text-2xl leading-snug line-clamp-2">
                        {lead.title}
                      </h3>
                    </div>
                  </div>
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                    <p className="text-sm text-[var(--text-secondary)] line-clamp-2">{lead.summary}</p>
                    <ArrowUpRight className="w-4 h-4 text-[#E8553D] shrink-0" />
                  </div>
                </button>
              </div>

              {/* Row/Stack of Smaller Stories */}
              <div className={`lg:col-span-6 grid grid-cols-1 gap-3.5 ${block.flip ? 'lg:order-1' : ''}`}>
                {rest.map((item) => (
                  <button
                    key={item.id || item.slug}
                    type="button"
                    onClick={() => onOpenPost?.(item)}
                    className="wt-card-lift w-full text-left spatial-glass rounded-2xl p-3 flex items-center gap-3.5 cursor-pointer"
                  >
                    <div className="w-28 sm:w-36 aspect-video rounded-xl overflow-hidden shrink-0">
                      <StoryThumb src={item.primary_image_url} alt={item.title} className="w-full h-full" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[11px] font-mono-tabular text-[#E8553D] font-bold truncate">
                        {item.destination || item.category}
                      </div>
                      <h3 className="font-editorial font-bold text-base sm:text-lg leading-snug line-clamp-2 text-[var(--text-primary)]">
                        {item.title}
                      </h3>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        );
      })}

      {/* 7. Video Strip */}
      <section id="sec-Videos" aria-label={copy.videoTitle} className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-[var(--divider)] pb-2.5">
          <h2 className="font-editorial font-bold text-2xl sm:text-3xl text-[var(--text-primary)]">
            {copy.videoTitle}
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">Field Reels</span>
        </div>

        <div className="flex items-stretch gap-4 overflow-x-auto pb-2 no-scrollbar">
          {VIDEO_REELS.map((vid) => (
            <button
              key={vid.id}
              type="button"
              onClick={() => setActiveVideo(vid)}
              className="wt-card-lift group w-[270px] sm:w-[310px] shrink-0 text-left spatial-glass rounded-2xl overflow-hidden cursor-pointer"
            >
              <div className="relative aspect-video overflow-hidden">
                <StoryThumb src={vid.image} alt={vid.title} className="w-full h-full" eager />
                <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0A2E3A]/85 via-transparent to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md border border-white/40 flex items-center justify-center text-white transition-transform [@media(hover:hover)]:group-hover:scale-110">
                    <Play className="w-5 h-5 fill-white ml-0.5" />
                  </span>
                </span>
                <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-[#0A2E3A]/85 text-[#FBF8F2] font-mono-tabular text-[11px] font-bold">
                  {vid.duration}
                </span>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] font-mono-tabular text-[#F4A62A] font-bold">{vid.region}</div>
                <h3 className="font-editorial font-bold text-base leading-snug line-clamp-2 text-[var(--text-primary)] mt-0.5">
                  {vid.title}
                </h3>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 8. Photo Gallery (Masonry with Lightbox Hover) */}
      <section id="sec-Photos" aria-label={copy.galleryTitle} className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-[var(--divider)] pb-2.5">
          <h2 className="font-editorial font-bold text-2xl sm:text-3xl text-[var(--text-primary)]">
            {copy.galleryTitle}
          </h2>
          <span className="font-mono-tabular text-xs text-[var(--text-muted)]">Click to inspect</span>
        </div>

        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
          {GALLERY_PHOTOS.map((ph) => (
            <button
              key={ph.id}
              type="button"
              onClick={() => setActivePhoto(ph)}
              className="wt-card-lift group relative w-full break-inside-avoid rounded-2xl overflow-hidden spatial-glass block text-left cursor-pointer"
            >
              <div className={ph.tall ? 'aspect-[4/5]' : 'aspect-[16/10]'}>
                <StoryThumb
                  src={ph.image}
                  alt={ph.title}
                  className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-editorial font-bold text-sm truncate text-[var(--text-primary)]">
                    {ph.title}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">{ph.place}</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#E8553D] shrink-0" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 9. Visa & Travel Alerts */}
      <section id="sec-Visa" aria-label={copy.visaTitle} className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-[var(--divider)] pb-2.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#F4A62A]" aria-hidden="true" />
            <h2 className="font-editorial font-bold text-2xl sm:text-3xl text-[var(--text-primary)]">
              {copy.visaTitle}
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-[#F4A62A] font-bold">{copy.updatedToday}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {VISA_ALERTS.map((al) => (
            <div
              key={al.id}
              className="spatial-glass rounded-2xl p-4 flex flex-col justify-between gap-3 border-l-4"
              style={{ borderLeftColor: al.level === 'coral' ? '#E8553D' : '#F4A62A' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-editorial font-bold text-lg text-[var(--text-primary)]">
                    {al.flag} {al.country}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono-tabular text-[10px] font-bold uppercase ${
                      al.level === 'coral'
                        ? 'bg-[#E8553D]/15 text-[#E8553D]'
                        : 'bg-[#F4A62A]/20 text-[#F4A62A]'
                    }`}
                  >
                    {al.status}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {al.detail}
                </p>
              </div>
              <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">{al.updated}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Video Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <div onClick={(e) => e.stopPropagation()} className="spatial-glass-elevated max-w-lg w-full rounded-3xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono-tabular text-xs text-[#F4A62A] font-bold">{activeVideo.region} · {activeVideo.duration}</div>
                <h3 className="font-editorial font-bold text-2xl text-[var(--text-primary)] mt-1">{activeVideo.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video"
                className="min-w-[44px] min-h-[44px] rounded-xl spatial-pill flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video rounded-2xl overflow-hidden">
              <StoryThumb src={activeVideo.image} alt={activeVideo.title} className="w-full h-full" />
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActivePhoto(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          <div onClick={(e) => e.stopPropagation()} className="spatial-glass-elevated max-w-2xl w-full rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial font-bold text-xl text-[var(--text-primary)]">{activePhoto.title}</h3>
                <p className="text-xs text-[var(--text-muted)]">{activePhoto.place}</p>
              </div>
              <button
                type="button"
                onClick={() => setActivePhoto(null)}
                aria-label="Close lightbox"
                className="min-w-[44px] min-h-[44px] rounded-xl spatial-pill flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[70vh] rounded-2xl overflow-hidden">
              <StoryThumb src={activePhoto.image} alt={activePhoto.title} className="w-full h-full max-h-[70vh]" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
