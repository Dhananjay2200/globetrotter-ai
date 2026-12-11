import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, ChevronDown, Compass, LogOut, Moon, Search, Sun, Tag, User, X } from "lucide-react";
import { getShortCategoryLabel } from "../utils/categories";

const EASE_OUT = [0.23, 1, 0.32, 1];

const css = `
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
      className={`relative grid h-11 w-11 cursor-pointer place-items-center rounded-full text-[var(--wt-ink)] transition-[background-color,transform] duration-150 ease-out hover:bg-[var(--wt-mist)] active:scale-95 focus:outline-none focus-visible:outline-none ${className}`}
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
  selectedDate = "",
  onDateChange,
  bookmarkCount = 0,
  onOpenBookmarks = () => {},
  theme = "light",
  onToggleTheme = () => {},
  onHome = () => {},
  headlines = [],
  reader = null,
  onOpenLogin = () => {},
  onLogoutReader = () => {},
}) {
  const reduce = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [regionsOpen, setRegionsOpen] = useState(false);
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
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
  const allTabs = [
    { label: "All topics", value: "" },
    ...categories.map((c) => ({ label: getShortCategoryLabel(c), value: c })),
  ];

  return (
    <header className="sticky top-0 z-40 text-[var(--wt-ink)]">
      <style>{css}</style>

      {/* Brand logo, search, bookmarks, profile icon */}
      <div className="border-t-[3px] border-[var(--wt-teal)] border-b border-[var(--wt-line)] bg-[var(--wt-surface)]">
        <motion.div
          initial={false}
          animate={{ height: scrolled ? 60 : 72 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: EASE_OUT }}
          className="mx-auto flex max-w-7xl items-center gap-3 px-4"
        >
          <button
            type="button"
            onClick={onHome}
            aria-label="World Tourism home"
            className="flex shrink-0 cursor-pointer items-center rounded-md px-1 py-1 focus:outline-none focus-visible:outline-none"
          >
            <img
              src={theme === "dark" ? "/brand/logo-dark-transparent.svg" : "/brand/logo-light.svg"}
              alt="World Tourism"
              className="h-[30px] w-auto sm:h-[36px]"
            />
          </button>

          <div className="ml-auto flex min-w-0 items-center gap-2">
            {/* Desktop search */}
            <label className="relative hidden items-center md:flex">
              <Search size={16} className="pointer-events-none absolute left-3.5 text-[var(--wt-muted)]" aria-hidden />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search destinations..."
                aria-label="Search articles"
                className="h-11 w-64 rounded-full border border-[var(--wt-line)] bg-[var(--wt-sand)] pl-9 pr-4 text-sm text-[var(--wt-ink)] outline-none focus:outline-none focus-visible:outline-none transition-[width,border-color] duration-200 ease-out placeholder:text-[var(--wt-muted)] focus:w-76 focus:border-[var(--wt-teal)] focus:bg-[var(--wt-surface)] lg:focus:w-88"
              />
            </label>

            <IconButton label="Search" onClick={() => setSearchOpen((v) => !v)} className="md:hidden">
              {searchOpen ? <X size={20} /> : <Search size={20} />}
            </IconButton>

            <IconButton label={`Saved articles (${bookmarkCount})`} onClick={onOpenBookmarks}>
              <Bookmark size={20} aria-hidden />
              <AnimatePresence initial={false}>
                {bookmarkCount > 0 && (
                  <motion.span
                    key={bookmarkCount}
                    initial={reduce ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", duration: 0.3, bounce: 0.35 }}
                    className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--wt-sunset)] px-1 text-[11px] font-bold leading-none text-white"
                  >
                    {bookmarkCount > 99 ? "99+" : bookmarkCount}
                  </motion.span>
                )}
              </AnimatePresence>
            </IconButton>

            <IconButton
              label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={onToggleTheme}
            >
              {theme === "dark" ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
            </IconButton>

            {reader ? (
              <div className="flex items-center gap-1.5 rounded-full border border-[var(--wt-line)] bg-[var(--wt-mist)]/60 pl-3 pr-1.5 py-1">
                <span className="max-w-[120px] truncate text-xs font-semibold text-[var(--wt-ink)]">
                  {reader.name || reader.email}
                </span>
                <button
                  type="button"
                  onClick={onLogoutReader}
                  aria-label="Sign out"
                  title="Sign out"
                  className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[var(--wt-ink)] hover:bg-white/80"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                aria-label="Sign in"
                title="Sign in"
                className="grid h-11 w-11 cursor-pointer place-items-center rounded-full md:border md:border-[var(--wt-line)] md:bg-[var(--wt-sand)] text-[var(--wt-teal)] transition-colors md:hover:border-[var(--wt-teal)] md:hover:bg-[var(--wt-mist)]/50"
              >
                <User size={18} aria-hidden />
              </button>
            )}
          </div>
        </motion.div>

        {/* Mobile search row */}
        <AnimatePresence initial={false}>
          {searchOpen && (
            <motion.div
              key="m-search"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 56, opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.2, ease: EASE_OUT }}
              className="overflow-hidden md:hidden"
            >
              <div className="px-4 pb-2.5">
                <input
                  autoFocus
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search destinations, articles"
                  aria-label="Search articles"
                  className="h-11 w-full rounded-full border border-[var(--wt-line)] bg-[var(--wt-sand)] px-4 text-base outline-none focus:border-[var(--wt-teal)]"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Tier 3: Region & Category dropdowns with Mist chips and Teal active state */}
      <nav aria-label="Sections" className="border-b border-[var(--wt-line)] bg-[var(--wt-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2.5 px-4 py-2">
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
              className={`flex h-11 cursor-pointer items-center gap-2 rounded-[14px] px-4 text-sm font-semibold transition-all duration-150 ${
                selectedRegion
                  ? "bg-[var(--wt-teal)] text-white"
                  : "bg-[var(--wt-mist)] text-[var(--wt-ink)] hover:brightness-95"
              }`}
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
                <div
                  onClick={() => setRegionsOpen(false)}
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 sm:static sm:inset-auto sm:block sm:p-0 sm:bg-transparent"
                >
                  <motion.div
                    role="menu"
                    onClick={(e) => e.stopPropagation()}
                    initial={reduce ? false : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    style={{ transformOrigin: "top left" }}
                    className="w-full max-w-[420px] sm:w-[min(calc(100vw-2rem),420px)] sm:absolute sm:left-0 sm:top-[calc(100%+6px)] z-50 max-h-[65vh] sm:max-h-[60vh] overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-3 shadow-[0_18px_40px_-12px_rgba(19,35,47,.25)]"
                  >
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                      {[{ label: "All regions", value: "" }, ...regions.map((r) => ({ label: r, value: r }))].map((r) => {
                        const active = (selectedRegion || "") === r.value;
                        return (
                          <button
                            key={r.value || "all"}
                            role="menuitemradio"
                            aria-checked={active}
                            type="button"
                            onClick={() => {
                              onRegionChange(r.value);
                              setRegionsOpen(false);
                            }}
                            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 ${
                              active
                                ? "bg-[var(--wt-teal)] font-semibold text-white"
                                : "text-[var(--wt-ink)] hover:bg-[var(--wt-mist)]/60"
                            }`}
                          >
                            {r.label}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Categories Dropdown */}
          <div ref={topicsRef} className="relative shrink-0">
            <button
              type="button"
              aria-expanded={topicsOpen}
              aria-haspopup="true"
              onClick={() => {
                setTopicsOpen((v) => !v);
                setRegionsOpen(false);
              }}
              className={`flex h-11 cursor-pointer items-center gap-2 rounded-[14px] px-4 text-sm font-semibold transition-all duration-150 ${
                selectedCategory
                  ? "bg-[var(--wt-teal)] text-white"
                  : "bg-[var(--wt-mist)] text-[var(--wt-ink)] hover:brightness-95"
              }`}
            >
              <Tag size={15} className={selectedCategory ? "text-white" : "text-[var(--wt-teal)]"} aria-hidden />
              {selectedCategory ? getShortCategoryLabel(selectedCategory) : "All topics"}
              <ChevronDown
                size={16}
                aria-hidden
                className={`transition-transform duration-200 ease-out ${topicsOpen ? "rotate-180" : ""}`}
              />
            </button>

            <AnimatePresence>
              {topicsOpen && (
                <div
                  onClick={() => setTopicsOpen(false)}
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 sm:static sm:inset-auto sm:block sm:p-0 sm:bg-transparent"
                >
                  <motion.div
                    role="menu"
                    onClick={(e) => e.stopPropagation()}
                    initial={reduce ? false : { opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    style={{ transformOrigin: "top left" }}
                    className="w-full max-w-[460px] sm:w-[min(calc(100vw-2rem),460px)] sm:absolute sm:left-0 sm:top-[calc(100%+6px)] z-50 max-h-[65vh] sm:max-h-[60vh] overflow-y-auto overscroll-contain rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-3 shadow-[0_18px_40px_-12px_rgba(19,35,47,.25)]"
                  >
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {allTabs.map((t) => {
                        const active = (selectedCategory || "") === t.value;
                        return (
                          <button
                            key={t.value || "all"}
                            role="menuitemradio"
                            aria-checked={active}
                            type="button"
                            onClick={() => {
                              onCategoryChange(t.value);
                              setTopicsOpen(false);
                            }}
                            className={`min-h-[40px] cursor-pointer rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 ${
                              active
                                ? "bg-[var(--wt-teal)] font-semibold text-white"
                                : "text-[var(--wt-ink)] hover:bg-[var(--wt-mist)]/60"
                            }`}
                          >
                            {t.label}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>

          {onDateChange && (
            <div className="relative flex items-center gap-1.5">
              <input
                type="date"
                placeholder="dd/mm/yyyy"
                aria-label="Filter stories by date"
                value={selectedDate}
                onChange={(e) => onDateChange(e.target.value)}
                className={`h-10 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-3 text-xs font-medium outline-none cursor-pointer ${
                  selectedDate
                    ? "text-[var(--wt-ink)]"
                    : "text-transparent [&::-webkit-datetime-edit]:text-transparent"
                }`}
              />
              {!selectedDate && (
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--wt-muted)]">
                  dd/mm/yyyy
                </span>
              )}
            </div>
          )}

          {(selectedRegion || selectedCategory || selectedDate) && (
            <button
              type="button"
              onClick={() => {
                onRegionChange("");
                onCategoryChange("");
                onDateChange?.("");
              }}
              className="ml-auto min-h-[40px] cursor-pointer rounded-full px-3 text-xs font-semibold text-[var(--wt-teal)] hover:bg-[var(--wt-mist)]/60"
            >
              Reset filters
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
