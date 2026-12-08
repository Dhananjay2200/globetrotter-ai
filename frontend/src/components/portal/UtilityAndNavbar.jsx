import React, { useState } from 'react';
import { Bookmark, Globe, Moon, Search, Sun, X } from 'lucide-react';
import { INDIC_HEADLINES, NAV_CATEGORIES, UI_COPY } from '../../data/newsPortalData';

export default function UtilityAndNavbar({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  activeSection,
  onSelectSection,
  searchQuery,
  setSearchQuery,
  bookmarksCount = 0,
  onOpenBookmarks,
  onGoHome,
  breakingPosts = [],
  onOpenPost,
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const copy = UI_COPY[lang] || UI_COPY.en;

  const todayLabel = new Date().toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : lang === 'gu' ? 'gu-IN' : 'en-IN',
    { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
  );

  const tickerItems =
    lang === 'hi' || lang === 'gu'
      ? INDIC_HEADLINES[lang].map((title, idx) => ({ id: `ind-${idx}`, title, slug: breakingPosts[idx]?.slug, _raw: breakingPosts[idx] }))
      : breakingPosts.slice(0, 8);

  return (
    <div className="sticky top-0 z-40">
      {/* 1. Utility Strip */}
      <div className="w-full bg-[#0A2E3A] text-[#FBF8F2] border-b border-[#BFE6E0]/20 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[38px] py-1 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 font-mono-tabular">
            <span>{todayLabel}</span>
            <span className="text-[#BFE6E0]/45" aria-hidden="true">|</span>
            <span className="text-[#BFE6E0]">{copy.weather}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Language Switcher: English / हिन्दी / ગુજરાતી */}
            <div className="inline-flex items-center rounded-lg bg-white/10 p-0.5" role="group" aria-label="Language switcher">
              <Globe className="w-3.5 h-3.5 text-[#BFE6E0] mx-1.5" aria-hidden="true" />
              {[
                { id: 'en', label: 'English' },
                { id: 'hi', label: 'हिन्दी' },
                { id: 'gu', label: 'ગુજરાતી' },
              ].map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onChangeLang(l.id)}
                  className={`min-h-[28px] px-2 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    lang === l.id
                      ? 'bg-[#F4A62A] text-[#0A2E3A]'
                      : 'text-[#FBF8F2]/80 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Light / Dark Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-[32px] min-h-[28px] px-2 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#FBF8F2] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#F4A62A]" /> : <Moon className="w-3.5 h-3.5 text-[#BFE6E0]" />}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Floating Lagoon-Glass Navbar */}
      <div className="px-3 sm:px-6 lg:px-8 pt-2">
        <header className="max-w-7xl mx-auto spatial-glass rounded-2xl px-4 py-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            {/* Brand + LIVE Pulse */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onGoHome}
                className="min-h-[44px] flex items-center gap-2.5 text-left cursor-pointer"
              >
                <span className="w-8 h-8 rounded-xl bg-[#0A2E3A] border border-[#BFE6E0]/40 text-[#F4A62A] flex items-center justify-center font-editorial font-bold text-lg">
                  W
                </span>
                <span className="font-editorial font-bold text-xl sm:text-2xl tracking-tight text-[var(--text-primary)]">
                  World Tourist
                </span>
              </button>

              <button
                type="button"
                onClick={() => document.getElementById('breaking-board')?.scrollIntoView({ behavior: 'smooth' })}
                className="wt-btn min-h-[34px] px-2.5 rounded-full bg-[#F4A62A]/15 border border-[#F4A62A]/50 text-[#F4A62A] text-[11px] font-mono-tabular font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-[#F4A62A] animate-pulse" aria-hidden="true" />
                <span>{copy.live}</span>
              </button>
            </div>

            {/* Search + Saved Controls */}
            <div className="flex items-center gap-2">
              {searchOpen ? (
                <form
                  onSubmit={(e) => e.preventDefault()}
                  className="flex items-center gap-1.5"
                >
                  <label htmlFor="wt-portal-search" className="sr-only">
                    {copy.searchPlaceholder}
                  </label>
                  <input
                    id="wt-portal-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    autoFocus
                    className="min-h-[44px] w-40 sm:w-64 px-3 rounded-xl spatial-pill text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    aria-label="Close search"
                    className="min-w-[44px] min-h-[44px] rounded-xl spatial-pill flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Open search"
                  className="wt-btn min-w-[44px] min-h-[44px] rounded-xl spatial-pill flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenBookmarks}
                aria-label={`${copy.saved} (${bookmarksCount})`}
                className="wt-btn min-h-[44px] px-3 rounded-xl spatial-pill inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                <Bookmark className="w-4 h-4 text-[#E8553D]" />
                <span className="hidden sm:inline">{copy.saved}</span>
                <span className="font-mono-tabular px-1.5 py-0.5 rounded-md bg-[#E8553D]/15 text-[#E8553D]">
                  {bookmarksCount}
                </span>
              </button>
            </div>
          </div>

          {/* Horizontal Scannable Category Tabs */}
          <nav
            aria-label="News categories"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-[var(--divider)]"
          >
            {NAV_CATEGORIES.map((cat) => {
              const active = activeSection === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectSection(cat.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E8553D] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--divider)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat[lang] || cat.en}
                </button>
              );
            })}
          </nav>
        </header>
      </div>

      {/* 3. Breaking-News Departure Board Strip */}
      {tickerItems.length > 0 && (
        <div
          id="breaking-board"
          className="departure-wrapper max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2"
        >
          <div className="rounded-xl bg-[#0A2E3A] text-[#FBF8F2] border border-[#BFE6E0]/25 px-3 py-2 flex items-center gap-3 overflow-hidden shadow-md">
            <span className="shrink-0 px-2.5 py-1 rounded-md bg-[#F4A62A] text-[#0A2E3A] font-mono-tabular text-[11px] font-bold tracking-wider uppercase">
              {copy.breaking}
            </span>
            <div className="flex-1 overflow-hidden">
              <div className="departure-track gap-8">
                {[...tickerItems, ...tickerItems].map((item, idx) => (
                  <button
                    key={`${item.id || item.slug}-${idx}`}
                    type="button"
                    onClick={() => item._raw ? onOpenPost?.(item._raw) : item.slug && onOpenPost?.(item)}
                    className="font-mono-tabular text-xs sm:text-sm text-[#FBF8F2]/95 hover:text-[#F4A62A] whitespace-nowrap inline-flex items-center gap-2 cursor-pointer"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E8553D]" aria-hidden="true" />
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
