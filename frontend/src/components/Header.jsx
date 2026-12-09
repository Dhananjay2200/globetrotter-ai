// frontend/src/components/Header.jsx
// World Tourist header: three-tier news-portal layout (ticker strip, main bar, category tabs)
// Visual layer only. Wire the props below to the state/handlers your current Header already uses.
//
// Props
//   searchQuery, onSearchChange(value)        live search
//   regions: string[]                         from your existing regions list
//   categories: string[]                      from /api/v1/topics/categories
//   selectedRegion, onRegionChange(value)     "" or null = all
//   selectedCategory, onCategoryChange(value) "" or null = all
//   bookmarkCount, onOpenBookmarks()          Saved Stories drawer trigger
//   theme ("light" | "dark"), onToggleTheme() keeps data-theme + localStorage logic in your code
//   onHome()                                  brand click (navigate to "/")
//   headlines: { title: string, onClick?: fn }[]   latest dispatches for the ticker

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, ChevronDown, Compass, Globe2, Moon, Search, Sun, Tag, X } from "lucide-react";
import { getShortCategoryLabel } from "../utils/categories";

const EASE_OUT = [0.23, 1, 0.32, 1];

const css = `
.wt-header{
  --wt-red:#D62828; --wt-teal:#0E7C86; --wt-deep:#0A3340;
  --wt-bar:#FFFFFF; --wt-bar-ink:#10242B; --wt-muted:#5B6F76;
  --wt-line:#DCE6E9; --wt-chip:#EEF4F5; --wt-strip:#0A3340; --wt-strip-ink:#EAF4F6;
}
[data-theme="dark"] .wt-header{
  --wt-bar:#0F1A1E; --wt-bar-ink:#EAF2F4; --wt-muted:#93A8AF;
  --wt-line:#223339; --wt-chip:#16262B; --wt-strip:#06191F; --wt-strip-ink:#CFE3E8;
}
.wt-scroll{scrollbar-width:none}
.wt-scroll::-webkit-scrollbar{display:none}
@keyframes wt-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}
.wt-marquee{animation:wt-marquee 55s linear infinite;will-change:transform}
.wt-ticker:hover .wt-marquee{animation-play-state:paused}
@keyframes wt-pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.4);opacity:0}}
.wt-pulse::after{content:"";position:absolute;inset:0;border-radius:9999px;background:inherit;animation:wt-pulse 1.8s ease-out infinite}
@media (prefers-reduced-motion:reduce){
  .wt-marquee{animation:none}
  .wt-pulse::after{animation:none;opacity:0}
}
`;

function istDate() {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

function IconButton({ label, onClick, children, className = "" }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`relative grid h-10 w-10 place-items-center rounded-full text-[var(--wt-bar-ink)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--wt-chip)] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wt-teal)] ${className}`}
    >
      {children}
    </button>
  );
}

export default function Header({
  searchQuery = "",
  onSearchChange = () => {},
  regions = [],
  categories = [],
  selectedRegion = "",
  onRegionChange = () => {},
  selectedCategory = "",
  onCategoryChange = () => {},
  bookmarkCount = 0,
  onOpenBookmarks = () => {},
  theme = "light",
  onToggleTheme = () => {},
  onHome = () => {},
  headlines = [],
}) {
  const reduce = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [regionsOpen, setRegionsOpen] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // mobile only
  const regionsRef = useRef(null);
  const topicsRef = useRef(null);
  const today = useMemo(istDate, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!regionsOpen && !topicsOpen) return;
    const onDown = (e) => {
      if (regionsRef.current && !regionsRef.current.contains(e.target)) setRegionsOpen(false);
      if (topicsRef.current && !topicsRef.current.contains(e.target)) setTopicsOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setRegionsOpen(false);
        setTopicsOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [regionsOpen, topicsOpen]);

  const tickerItems = headlines.length ? [...headlines, ...headlines] : [];
  const allTabs = [{ label: "All topics", value: "" }, ...categories.map((c) => ({ label: getShortCategoryLabel(c), value: c }))];

  return (
    <header className="wt-header sticky top-0 z-40 text-[var(--wt-bar-ink)]">
      <style>{css}</style>

      {/* Tier 1: date + ticker. Collapses on scroll, like news portals. */}
      <motion.div
        initial={false}
        animate={{ height: scrolled ? 0 : 34, opacity: scrolled ? 0 : 1 }}
        transition={{ duration: reduce ? 0 : 0.22, ease: EASE_OUT }}
        className="overflow-hidden bg-[var(--wt-strip)] text-[var(--wt-strip-ink)]"
        aria-hidden={scrolled}
      >
        <div className="mx-auto flex h-[34px] max-w-7xl items-center gap-4 px-4 text-[13px]">
          <span className="hidden shrink-0 sm:block">{today}</span>
          <span className="hidden h-4 w-px shrink-0 bg-white/20 sm:block" />
          <span className="flex shrink-0 items-center gap-2 rounded-sm bg-[var(--wt-red)] px-2 py-0.5 font-semibold text-white">
            <span className="wt-pulse relative h-1.5 w-1.5 rounded-full bg-white" />
            Latest
          </span>
          <div className="wt-ticker relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_24px,#000_calc(100%-24px),transparent)]">
            {tickerItems.length > 0 && (
              <div className="wt-marquee flex w-max gap-10 whitespace-nowrap">
                {tickerItems.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={h.onClick}
                    className="inline-flex items-center gap-2 hover:underline focus-visible:underline"
                  >
                    <Compass size={12} className="opacity-70" aria-hidden />
                    {h.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Tier 2: brand, search, actions. Red top rule is the news-portal signature. */}
      <div className="border-t-[3px] border-[var(--wt-red)] bg-[var(--wt-bar)] shadow-[0_1px_0_var(--wt-line)]">
        <motion.div
          initial={false}
          animate={{ height: scrolled ? 56 : 72 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: EASE_OUT }}
          className="mx-auto flex max-w-7xl items-center gap-3 px-4"
        >
          <button
            type="button"
            onClick={onHome}
            aria-label="World Tourist home"
            className="group flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--wt-teal)]"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--wt-deep)] text-white">
              <Globe2
                size={22}
                className="transition-transform duration-700 ease-out group-hover:rotate-[200deg] motion-reduce:transition-none"
                aria-hidden
              />
            </span>
            <span className="text-left leading-none">
              <span className="block text-[22px] font-extrabold tracking-tight">
                World <span className="text-[var(--wt-red)]">Tourist</span>
              </span>
              <span className="mt-1 hidden text-[12px] text-[var(--wt-muted)] sm:block">
                Stories from every corner of the map
              </span>
            </span>
          </button>

          <div className="ml-auto flex min-w-0 items-center gap-1.5">
            {/* Desktop search */}
            <label className="relative hidden items-center md:flex">
              <Search size={16} className="pointer-events-none absolute left-3 text-[var(--wt-muted)]" aria-hidden />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search destinations, stories"
                aria-label="Search stories"
                className="h-10 w-64 rounded-full border border-[var(--wt-line)] bg-[var(--wt-chip)] pl-9 pr-4 text-sm outline-none transition-[width,border-color,box-shadow] duration-200 ease-out placeholder:text-[var(--wt-muted)] focus:w-80 focus:border-[var(--wt-teal)] focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--wt-teal)_25%,transparent)] lg:focus:w-96"
              />
            </label>

            <IconButton label="Search" onClick={() => setSearchOpen((v) => !v)} className="md:hidden">
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </IconButton>

            <IconButton label={`Saved stories (${bookmarkCount})`} onClick={onOpenBookmarks}>
              <Bookmark size={20} aria-hidden />
              <AnimatePresence initial={false}>
                {bookmarkCount > 0 && (
                  <motion.span
                    key={bookmarkCount}
                    initial={reduce ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", duration: 0.3, bounce: 0.35 }}
                    className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--wt-red)] px-1 text-[11px] font-bold leading-none text-white"
                  >
                    {bookmarkCount > 99 ? "99+" : bookmarkCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </IconButton>

            <IconButton label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={onToggleTheme}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={reduce ? false : { rotate: -60, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={reduce ? undefined : { rotate: 60, opacity: 0 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="grid place-items-center"
                >
                  {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
                </motion.span>
              </AnimatePresence>
            </IconButton>
          </div>
        </motion.div>

        {/* Mobile search row */}
        <AnimatePresence initial={false}>
          {searchOpen && (
            <motion.div
              key="m-search"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 52, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.2, ease: EASE_OUT }}
              className="overflow-hidden md:hidden"
            >
              <div className="px-4 pb-2">
                <input
                  autoFocus
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search destinations, stories"
                  aria-label="Search stories"
                  className="h-10 w-full rounded-full border border-[var(--wt-line)] bg-[var(--wt-chip)] px-4 text-base outline-none focus:border-[var(--wt-teal)]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tier 3: Regions & Tourism Category dropdowns */}
      <nav aria-label="Sections" className="border-b border-[var(--wt-line)] bg-[var(--wt-bar)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2.5 px-4 py-1.5">
          {/* Regions Dropdown */}
          <div ref={regionsRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={regionsOpen}
              aria-haspopup="true"
              onClick={() => {
                setRegionsOpen((v) => !v);
                setTopicsOpen(false);
              }}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[var(--wt-deep)] px-4 text-sm font-semibold text-white transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wt-teal)]"
            >
              <Compass size={16} aria-hidden />
              {selectedRegion || "All regions"}
              <ChevronDown
                size={16}
                aria-hidden
                className={`transition-transform duration-200 ease-out ${regionsOpen ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {regionsOpen && (
                <motion.div
                  role="menu"
                  initial={reduce ? false : { opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  style={{ transformOrigin: "top left" }}
                  className="absolute left-0 top-[calc(100%+6px)] z-50 w-[min(92vw,420px)] rounded-xl border border-[var(--wt-line)] bg-[var(--wt-bar)] p-3 shadow-[0_18px_40px_-12px_rgba(6,25,31,.35)]"
                >
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {[{ label: "All regions", value: "" }, ...regions.map((r) => ({ label: r, value: r }))].map((r, i) => {
                      const active = (selectedRegion || "") === r.value;
                      return (
                        <motion.button
                          key={r.value || "all"}
                          role="menuitemradio"
                          aria-checked={active}
                          type="button"
                          initial={reduce ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease: EASE_OUT, delay: reduce ? 0 : Math.min(i * 0.015, 0.18) }}
                          onClick={() => {
                            onRegionChange(r.value);
                            setRegionsOpen(false);
                          }}
                          className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                            active
                              ? "bg-[var(--wt-teal)] font-semibold text-white"
                              : "hover:bg-[var(--wt-chip)]"
                          }`}
                        >
                          {r.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tourism Categories Dropdown */}
          <div ref={topicsRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={topicsOpen}
              aria-haspopup="true"
              onClick={() => {
                setTopicsOpen((v) => !v);
                setRegionsOpen(false);
              }}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--wt-line)] bg-[var(--wt-chip)] px-4 text-sm font-semibold text-[var(--wt-bar-ink)] transition-[background-color,border-color,transform] duration-150 hover:border-[var(--wt-teal)] active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wt-teal)]"
            >
              <Tag size={15} className="text-[var(--wt-red)]" aria-hidden />
              {selectedCategory ? getShortCategoryLabel(selectedCategory) : "All topics"}
              <ChevronDown
                size={16}
                aria-hidden
                className={`transition-transform duration-200 ease-out ${topicsOpen ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {topicsOpen && (
                <motion.div
                  role="menu"
                  initial={reduce ? false : { opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  style={{ transformOrigin: "top left" }}
                  className="absolute left-0 top-[calc(100%+6px)] z-50 w-[min(92vw,460px)] rounded-xl border border-[var(--wt-line)] bg-[var(--wt-bar)] p-3 shadow-[0_18px_40px_-12px_rgba(6,25,31,.35)]"
                >
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {allTabs.map((t, i) => {
                      const active = (selectedCategory || "") === t.value;
                      return (
                        <motion.button
                          key={t.value || "all"}
                          role="menuitemradio"
                          aria-checked={active}
                          type="button"
                          initial={reduce ? false : { opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease: EASE_OUT, delay: reduce ? 0 : Math.min(i * 0.012, 0.16) }}
                          onClick={() => {
                            onCategoryChange(t.value);
                            setTopicsOpen(false);
                          }}
                          className={`cursor-pointer rounded-lg px-3 py-2 text-left text-sm transition-colors duration-150 ${
                            active
                              ? "bg-[var(--wt-red)] font-semibold text-white"
                              : "hover:bg-[var(--wt-chip)]"
                          }`}
                        >
                          {t.label}
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {(selectedRegion || selectedCategory) && (
            <button
              type="button"
              onClick={() => {
                onRegionChange("");
                onCategoryChange("");
              }}
              className="ml-auto cursor-pointer text-xs font-bold text-[var(--wt-red)] hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
