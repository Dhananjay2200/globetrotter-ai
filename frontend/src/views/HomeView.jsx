
import { API_BASE } from '../services/api';
import { useEffect, useMemo, useState } from "react";
import { Calendar, Compass, Globe2, MapPin, Sparkles, Sun } from "lucide-react";
import HeroSection from "../components/HeroSection";
import EditorialGrid from "../components/EditorialGrid";
import ArticleCard from "../components/ArticleCard";
import { normalizeArticle } from "../lib/article";

const INDIA_STATES = [
  "Gujarat",
  "Rajasthan",
  "Kerala",
  "Himachal Pradesh",
  "Goa",
  "Maharashtra",
  "Uttarakhand",
  "Tamil Nadu",
  "Karnataka",
  "Ladakh",
  "Sikkim",
  "Assam",
];

const CONTINENTS = ["Asia", "Europe", "Americas", "Africa", "Oceania"];

export default function HomeView({
  articles = [],
  language = "en",
  visibleCount = 12,
  onViewMore,
  onQuickSearch,
  onQuickRegion,
  isBookmarked = () => false,
  ...handlers
}) {
  const [activeContinent, setActiveContinent] = useState("Asia");
  const list = useMemo(() => articles.map(normalizeArticle), [articles]);
  const [expanded, setExpanded] = useState(false);
  const [cache, setCache] = useState(null);
  const ids = list.slice(0, Math.min(90, 5 + visibleCount)).map(a => a.articleId).filter(Boolean).join(',');
  useEffect(() => {
    if (language === 'en' || !ids) return;
    const ctrl = new AbortController();
    fetch(API_BASE + '/travel/translations/' + language + '?ids=' + encodeURIComponent(ids), { signal: ctrl.signal })
      .then(r => r.ok ? r.json() : {})
      .then(cards => { if (!ctrl.signal.aborted) setCache({language, ids, cards}); })
      .catch(() => {});
    return () => ctrl.abort();
  }, [language, ids]);
  // Keep original travel metadata and English text for region and seasonal matching.
  const [lead, ...rest] = cache?.language === language && cache.ids === ids
    ? list.map(a => ({ ...a, ...cache.cards[a.articleId] })) : list;
  const grid = expanded ? rest : rest.slice(0, visibleCount);
  const hasMore = rest.length > grid.length;
  const stats = { Guides:list.length,
    Countries:new Set(list.map(a=>a.country).filter(Boolean)).size,
    Topics:new Set(list.map(a=>a.category).filter(Boolean)).size };

  const currentMonth = useMemo(
    () => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "long" }).format(new Date()),
    []
  );

  // Gujarat spotlight articles
  const gujaratArticles = useMemo(
    () =>
      list
        .filter((a) =>
          `${a.title} ${a.destination} ${a.summary}`.toLowerCase().includes("gujarat") ||
          ["ahmedabad", "kutch", "gir", "somnath", "dwarka", "saputara", "statue of unity", "vadodara"].some((k) =>
            `${a.title} ${a.destination}`.toLowerCase().includes(k)
          )
        )
        .slice(0, 3),
    [list]
  );

  // Best places this month (seasonal / weather-friendly)
  const seasonalArticles = useMemo(() => {
    const matched = list.filter((a) =>
      `${a.category} ${a.title} ${a.summary}`.toLowerCase().match(/season|winter|summer|monsoon|best time|escape/)
    );
    return (matched.length ? matched : list).slice(0, 3);
  }, [list]);

  // Festivals calendar strip
  const festivalArticles = useMemo(() => {
    const matched = list.filter((a) =>
      `${a.category} ${a.title} ${a.summary}`.toLowerCase().match(/festival|tradition|carnival|utsav|fair|culture/)
    );
    return (matched.length ? matched : list).slice(0, 4);
  }, [list]);

  // International destinations by continent
  const continentArticles = useMemo(() => {
    const key = activeContinent.toLowerCase();
    const matched = list.filter((a) => {
      const region = (a.raw?.region || "").toLowerCase();
      const country = (a.country || "").toLowerCase();
      if (country === "india") return false;
      return region.includes(key) || (key === "americas" && (region.includes("america") || region.includes("latin")));
    });
    return (matched.length ? matched : list.filter((a) => (a.country || "").toLowerCase() !== "india")).slice(0, 3);
  }, [list, activeContinent]);

  return (
    <>
      <HeroSection lead={lead} stats={stats} isBookmarked={isBookmarked} {...handlers} />
      {language !== 'en' && <p className="wt-container pt-4 text-sm">Open a guide to translate it. Saved translations appear here.</p>}
      {(!lead || grid.length > 0) && <EditorialGrid
        articles={grid}
        hasMore={hasMore}
        onViewMore={onViewMore ?? (() => setExpanded(true))}
        isBookmarked={isBookmarked}
        {...handlers}
      />}

      {/* Guide Sec. 14: Explore by state (India) */}
      <section aria-labelledby="states-heading" className="wt-container pt-14">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 shadow-[var(--wt-shadow)] sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wt-mist)] px-3 py-1 text-xs font-semibold text-[var(--wt-teal)]">
                <MapPin size={13} aria-hidden="true" /> India Explorer
              </span>
              <h2 id="states-heading" className="mt-2 font-heading text-2xl font-bold text-[var(--wt-ink)]">
                Explore by State
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onQuickRegion?.("South Asia")}
              className="cursor-pointer text-sm font-semibold text-[var(--wt-teal)] hover:underline"
            >
              Browse South Asia
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {INDIA_STATES.map((state) => (
              <button
                key={state}
                type="button"
                onClick={() => onQuickSearch?.(state)}
                className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-sand)] px-3.5 py-2.5 text-left text-sm font-semibold text-[var(--wt-ink)] transition-colors hover:border-[var(--wt-teal)] hover:bg-[var(--wt-mist)]/60"
              >
                <span className="truncate">{state}</span>
                <Compass size={14} className="shrink-0 text-[var(--wt-teal)]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Guide Sec. 14: Gujarat Spotlight */}
      <section aria-labelledby="gujarat-heading" className="wt-container pt-12">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-gradient-to-br from-[var(--wt-sand)] via-[var(--wt-surface)] to-[var(--wt-mist)] p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wt-sunset)] px-3 py-1 text-xs font-semibold text-white">
                <Sparkles size={13} aria-hidden="true" /> Gujarat Spotlight
              </span>
              <h2 id="gujarat-heading" className="mt-2 font-heading text-2xl font-bold text-[var(--wt-ink)]">
                Discover Gujarat: Rann, Heritage & Coast
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onQuickSearch?.("Gujarat")}
              className="h-10 cursor-pointer rounded-full bg-[var(--wt-teal)] px-5 text-sm font-semibold text-white transition-colors hover:brightness-95"
            >
              Explore Gujarat
            </button>
          </div>

          {gujaratArticles.length > 0 ? (
            <div className="grid gap-6 md:grid-cols-3">
              {gujaratArticles.map((a) => (
                <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
              ))}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { name: "Rann of Kutch", note: "White desert salt flats, cultural tents & sunset crafts." },
                { name: "Gir National Park", note: "Home to the Asiatic lion with morning & dusk safaris." },
                { name: "Dwarka & Somnath", note: "Coastal heritage circuit along the Arabian Sea." },
              ].map((spot) => (
                <button
                  key={spot.name}
                  type="button"
                  onClick={() => onQuickSearch?.(spot.name)}
                  className="cursor-pointer rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 text-left shadow-[var(--wt-shadow)] transition-transform hover:-translate-y-0.5"
                >
                  <p className="font-heading text-lg font-bold text-[var(--wt-ink)]">{spot.name}</p>
                  <p className="mt-1.5 text-sm text-[var(--wt-body)]">{spot.note}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Guide Sec. 14: International destinations by continent */}
      <section aria-labelledby="intl-heading" className="wt-container pt-12">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wt-mist)] px-3 py-1 text-xs font-semibold text-[var(--wt-teal)]">
              <Globe2 size={13} aria-hidden="true" /> Around the World
            </span>
            <h2 id="intl-heading" className="mt-2 font-heading text-2xl font-bold text-[var(--wt-ink)]">
              International Destinations
            </h2>
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Continents">
            {CONTINENTS.map((c) => {
              const active = activeContinent === c;
              return (
                <button
                  key={c}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveContinent(c)}
                  className={`min-h-[40px] cursor-pointer rounded-full px-4 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[var(--wt-teal)] text-white"
                      : "bg-[var(--wt-surface)] text-[var(--wt-ink)] border border-[var(--wt-line)] hover:bg-[var(--wt-mist)]/50"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {continentArticles.map((a) => (
            <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
          ))}
        </div>
      </section>

      {/* Guide Sec. 14: Best places to visit this month */}
      {seasonalArticles.length > 0 && (
        <section aria-labelledby="month-heading" className="wt-container pt-12">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--wt-mist)] px-3 py-1 text-xs font-semibold text-[var(--wt-teal)]">
                <Sun size={13} aria-hidden="true" /> Seasonal Picks
              </span>
              <h2 id="month-heading" className="mt-2 font-heading text-2xl font-bold text-[var(--wt-ink)]">
                Best Places to Visit in {currentMonth}
              </h2>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {seasonalArticles.map((a) => (
              <ArticleCard key={a.slug} article={a} bookmarked={isBookmarked(a.slug)} {...handlers} />
            ))}
          </div>
        </section>
      )}

      {/* Guide Sec. 14: Festivals calendar strip */}
      {festivalArticles.length > 0 && (
        <section aria-labelledby="festivals-heading" className="wt-container pt-12">
          <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 shadow-[var(--wt-shadow)]">
            <div className="mb-4 flex items-center gap-2">
              <Calendar size={18} className="text-[var(--wt-sunset)]" aria-hidden="true" />
              <h2 id="festivals-heading" className="font-heading text-xl font-bold text-[var(--wt-ink)]">
                Festivals & Cultural Calendar
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {festivalArticles.map((a) => (
                <button
                  key={a.slug}
                  type="button"
                  onClick={() => handlers.onOpen?.(a)}
                  className="flex cursor-pointer flex-col gap-1.5 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-sand)] p-4 text-left transition-colors hover:border-[var(--wt-teal)]"
                >
                  <span className="text-xs font-semibold text-[var(--wt-teal)]">
                    {[a.destination, a.country].filter(Boolean).join(", ") || "Festival Dispatch"}
                  </span>
                  <span className="line-clamp-2 font-heading text-base font-bold text-[var(--wt-ink)]">
                    {a.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
