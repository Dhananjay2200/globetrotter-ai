import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Clock, MapPin } from 'lucide-react';
import { MAP_PINS, UI_COPY } from '../../data/newsPortalData';

const EASE_OUT = [0.22, 1, 0.36, 1];
const FALLBACK_HERO =
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=80';

function timeAgo(iso) {
  if (!iso) return '12 min ago';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '18 min ago';
  const mins = Math.max(1, Math.floor((Date.now() - d.getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function HeroLeadBlock({ lang, leadPost, sidePosts = [], onOpenPost }) {
  const reduceMotion = useReducedMotion();
  const stageRef = useRef(null);
  const [pointer, setPointer] = useState({ rx: 0, ry: 0, mx: 0, my: 0, gx: 50, gy: 30 });
  const copy = UI_COPY[lang] || UI_COPY.en;

  const handlePointerMove = (e) => {
    if (reduceMotion) return;
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover)').matches) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setPointer({
      rx: (0.5 - py) * 5,
      ry: (px - 0.5) * 6,
      mx: (px - 0.5) * 18,
      my: (py - 0.5) * 14,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const resetPointer = () => setPointer({ rx: 0, ry: 0, mx: 0, my: 0, gx: 50, gy: 30 });
  const leadImg = leadPost?.primary_image_url || FALLBACK_HERO;

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      aria-label="Lead travel dispatch"
      className="relative max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-10 overflow-hidden"
    >
      {/* Layer 1: Floating World-Map Plane & Glowing Destination Pins */}
      <motion.div
        aria-hidden="true"
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 0.72 }}
        transition={{ duration: 0.7, delay: 0.12, ease: EASE_OUT }}
        style={{
          transform: reduceMotion ? 'none' : `translate3d(${pointer.mx * 0.5}px, ${pointer.my * 0.5}px, 0)`,
          transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-3xl"
      >
        <svg viewBox="0 0 1200 520" fill="none" className="w-full h-full opacity-55">
          <g stroke="var(--map-stroke)" strokeWidth="1.2">
            <path d="M90 150 Q210 90 320 140 T420 260 T270 390 Q140 310 90 150 Z" />
            <path d="M470 110 Q610 70 760 125 T980 180 T1090 290 Q910 340 780 280 T560 360 Q450 250 470 110 Z" />
            <path d="M840 330 Q950 310 1040 380 T980 460 Q850 440 840 330 Z" />
            <line x1="0" y1="260" x2="1200" y2="260" strokeDasharray="5 6" />
            <line x1="600" y1="0" x2="600" y2="520" strokeDasharray="5 6" />
          </g>
        </svg>

        {MAP_PINS.map((pin) => (
          <div
            key={pin.id}
            style={{
              left: pin.x,
              top: pin.y,
              transform: reduceMotion
                ? 'none'
                : `translate3d(${pointer.mx * pin.depth}px, ${pointer.my * pin.depth}px, 0)`,
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="absolute hidden md:flex items-center gap-1.5"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#F4A62A] shadow-[0_0_14px_#F4A62A]" />
            <span className="text-[10px] font-mono-tabular px-2 py-0.5 rounded-full bg-[#0A2E3A]/85 text-[#BFE6E0] border border-[#BFE6E0]/30">
              {pin.label}
            </span>
          </div>
        ))}
      </motion.div>

      {/* Layer 2 & 3: Aaj Tak Lead Story (7 cols) + 4 Top Stories Stack (5 cols) */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Lead Story Slab (21:9 photo + scrim + glass slab) */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.2, ease: EASE_OUT }}
          className="lg:col-span-7"
        >
          <button
            type="button"
            onClick={() => leadPost && onOpenPost?.(leadPost)}
            style={{
              transform: reduceMotion
                ? 'none'
                : `perspective(1100px) rotateX(${pointer.rx * 0.6}deg) rotateY(${pointer.ry * 0.6}deg)`,
              transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className="group relative w-full h-full text-left spatial-glass-elevated rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer"
          >
            <div className="relative aspect-[16/10] sm:aspect-[21/9] w-full overflow-hidden">
              <img
                src={leadImg}
                alt={leadPost?.title || 'Lead travel story'}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                loading="eager"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0A2E3A] via-[#0A2E3A]/45 to-transparent"
              />
              {/* Specular Pointer Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60"
                style={{
                  background: `radial-gradient(circle at ${pointer.gx}% ${pointer.gy}%, rgba(191,230,224,0.24) 0%, transparent 55%)`,
                }}
              />

              {/* Glass Byline & Category Chips */}
              <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-[#E8553D] text-white font-mono-tabular text-[11px] font-bold uppercase tracking-wider shadow">
                  {leadPost?.category || 'Lead Dispatch'}
                </span>
                {leadPost?.destination && (
                  <span className="px-3 py-1 rounded-full bg-[#0A2E3A]/80 backdrop-blur-md text-[#BFE6E0] border border-[#BFE6E0]/30 text-xs font-semibold inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {leadPost.destination}
                  </span>
                )}
              </div>

              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-[#FBF8F2]">
                <h1 className="font-editorial font-bold text-2xl sm:text-4xl lg:text-[2.65rem] leading-[1.08] tracking-tight drop-shadow">
                  {leadPost?.title || 'Global Travel Dispatches & Live Border Updates'}
                </h1>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm sm:text-base text-[var(--text-secondary)] line-clamp-2 max-w-[65ch]">
                {leadPost?.summary || 'Live curated destination reporting, visa advisories, and field dispatches.'}
              </p>
              <span className="wt-btn shrink-0 min-h-[44px] px-4 rounded-xl bg-[#E8553D] text-white text-sm font-semibold inline-flex items-center gap-1.5">
                <span>{copy.readStory}</span>
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        </motion.div>

        {/* Vertical Stack of 4 Top Stories */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.3, ease: EASE_OUT }}
          className="lg:col-span-5 spatial-glass rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between border-b border-[var(--divider)] pb-2.5">
            <h2 className="font-editorial font-bold text-xl text-[var(--text-primary)]">
              {copy.topStories}
            </h2>
            <span className="font-mono-tabular text-[11px] text-[#F4A62A] font-bold">
              ● {copy.live}
            </span>
          </div>

          <div className="flex-1 flex flex-col justify-between gap-2.5">
            {sidePosts.slice(0, 4).map((post) => (
              <button
                key={post.id || post.slug}
                type="button"
                onClick={() => onOpenPost?.(post)}
                className="wt-card-lift w-full text-left p-2.5 rounded-2xl border border-[var(--glass-border)] bg-[var(--input-bg)] flex items-center gap-3 cursor-pointer"
              >
                <div className="w-24 aspect-video rounded-xl overflow-hidden shrink-0 bg-[#0A2E3A]">
                  <img
                    src={post.primary_image_url || FALLBACK_HERO}
                    alt={post.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                    <span className="px-2 py-0.5 rounded bg-[#BFE6E0]/20 text-[var(--text-primary)] font-semibold truncate max-w-[120px]">
                      {post.category || 'Travel'}
                    </span>
                    <span className="text-[var(--text-muted)] inline-flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      {timeAgo(post.published_at || post.created_at)}
                    </span>
                  </div>
                  <h3 className="font-editorial font-bold text-sm sm:text-base leading-snug line-clamp-2 text-[var(--text-primary)]">
                    {post.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
