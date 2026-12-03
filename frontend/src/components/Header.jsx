import React, { useEffect, useRef, useState } from 'react';
import { Compass, Search, Bookmark, X, Globe2, Layers, Menu, ChevronDown, Sun, Moon } from 'lucide-react';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';

export default function Header({
  searchQuery,
  onSearchChange,
  regions = [],
  categories = [],
  activeRegion,
  onSelectRegion,
  activeCategory,
  onSelectCategory,
  bookmarkCount = 0,
  onOpenBookmarks,
  onGoHome,
  filterMode,
  onFilterModeChange,
  theme = 'light',
  onToggleTheme,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [regDropdownOpen, setRegDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const regDropdownRef = useRef(null);

  const pills = filterMode === 'regions' ? regions : categories;
  const activeValue = filterMode === 'regions' ? activeRegion : activeCategory;
  const handleSelectPill = filterMode === 'regions' ? onSelectRegion : onSelectCategory;

  useEffect(() => {
    if (!catDropdownOpen && !regDropdownOpen) return;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setCatDropdownOpen(false);
      }
      if (regDropdownRef.current && !regDropdownRef.current.contains(e.target)) {
        setRegDropdownOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setCatDropdownOpen(false);
        setRegDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [catDropdownOpen, regDropdownOpen]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [sidebarOpen]);

  const selectAndClose = (val) => {
    handleSelectPill(val);
    setSidebarOpen(false);
  };

  return (
    <>
      <header className="sticky top-3 z-40 px-3 sm:px-6 lg:px-8 pt-2">
        {/* Floating Spatial Glass Masthead */}
        <div className="max-w-7xl mx-auto spatial-glass rounded-3xl px-4 sm:px-6 py-3 lg:py-0 lg:h-18 flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
          {/* Top Row: Brand Logo + Mobile Actions (Saved & 3-line Menu) */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0 min-w-0"
            >
              <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#6A3483] to-[#4A2160] text-[#F2B84B] flex items-center justify-center shadow-md shadow-[#26102F]/25 group-hover:scale-105 transition-transform shrink-0">
                <Compass className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <span className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] block leading-none">
                  World Tourist
                </span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-secondary)] font-semibold hidden sm:block mt-0.5">
                  Destinations &amp; Culture
                </span>
              </div>
            </button>

            {/* Mobile-only Theme Toggle + Saved + 3-line Hamburger */}
            <div className="flex items-center gap-2 lg:hidden shrink-0">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full spatial-pill text-[var(--text-primary)] hover:border-[#F2B84B] transition-colors cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4 text-[#F2B84B]" /> : <Moon className="w-4 h-4 text-[#6A3483]" />}
                </button>
              )}

              <button
                type="button"
                onClick={onOpenBookmarks}
                aria-label="Open saved stories"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full spatial-pill text-xs font-medium text-[var(--text-primary)] hover:border-[#6A3483] transition-colors cursor-pointer"
              >
                <Bookmark className="w-4 h-4 text-[#6A3483] dark:text-[#F2B84B]" />
                {bookmarkCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#6A3483] text-white leading-none">
                    {bookmarkCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open regions and categories sidebar"
                aria-expanded={sidebarOpen}
                className="inline-flex items-center justify-center w-10 h-10 rounded-2xl spatial-pill text-[var(--text-primary)] hover:border-[#6A3483] transition-colors cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search Input (full width on mobile below brand row, inline on desktop) */}
          <div className="w-full lg:flex-1 lg:max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search destinations, countries, stories…"
                aria-label="Search stories"
                style={{ background: 'var(--input-bg)' }}
                className="w-full pl-10 pr-9 py-2 rounded-full border border-[var(--pill-border)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#6A3483] focus:ring-2 focus:ring-[#6A3483]/20 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Desktop Regions & Categories Dropdowns + Saved Bookmarks */}
          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <div className="relative" ref={regDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setRegDropdownOpen((v) => !v);
                  setCatDropdownOpen(false);
                }}
                aria-expanded={regDropdownOpen}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                  activeRegion && activeRegion !== 'All'
                    ? 'bg-[#6A3483] text-white border-[#6A3483]'
                    : 'spatial-pill text-[var(--text-primary)] hover:border-[#6A3483]'
                }`}
              >
                <Globe2 className="w-4 h-4" />
                <span>
                  {activeRegion && activeRegion !== 'All' ? activeRegion : 'Regions'}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${regDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {regDropdownOpen && (
                <div className="absolute right-0 mt-3 w-64 rounded-3xl spatial-glass py-2 z-50 max-h-96 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterModeChange('regions');
                      onSelectRegion('All');
                      setRegDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      activeRegion === 'All'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    All Regions
                  </button>
                  <div className="my-1 border-t border-[var(--divider)]" />
                  {regions.map((reg) => {
                    const selected = activeRegion === reg;
                    return (
                      <button
                        key={reg}
                        type="button"
                        onClick={() => {
                          onFilterModeChange('regions');
                          onSelectRegion(reg);
                          setRegDropdownOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#6A3483] text-white font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {reg}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setCatDropdownOpen((v) => !v);
                  setRegDropdownOpen(false);
                }}
                aria-expanded={catDropdownOpen}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-sm font-medium transition-colors cursor-pointer ${
                  activeCategory && activeCategory !== 'All'
                    ? 'bg-[#6A3483] text-white border-[#6A3483]'
                    : 'spatial-pill text-[var(--text-primary)] hover:border-[#6A3483]'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>
                  {activeCategory && activeCategory !== 'All'
                    ? getShortCategoryLabel(activeCategory)
                    : 'Categories'}
                </span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${catDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {catDropdownOpen && (
                <div className="absolute right-0 mt-3 w-60 rounded-3xl spatial-glass py-2 z-50 max-h-96 overflow-y-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterModeChange('categories');
                      onSelectCategory('All');
                      setCatDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                      activeCategory === 'All'
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--accent-soft)]'
                    }`}
                  >
                    All Categories
                  </button>
                  <div className="my-1 border-t border-[var(--divider)]" />
                  {categories.map((cat) => {
                    const selected = activeCategory === cat;
                    const catStyle = getCategoryStyle(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          onFilterModeChange('categories');
                          onSelectCategory(cat);
                          setCatDropdownOpen(false);
                        }}
                        className={`w-full px-4 py-2 text-left text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer ${
                          selected
                            ? 'bg-[#6A3483] text-white font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${selected ? 'bg-white' : catStyle.dot}`} />
                        <span>{getShortCategoryLabel(cat)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenBookmarks}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full spatial-pill text-sm font-medium text-[var(--text-primary)] hover:border-[#6A3483] transition-colors shrink-0 cursor-pointer"
            >
              <Bookmark className="w-4 h-4 text-[#6A3483]" />
              <span>Saved</span>
              {bookmarkCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-semibold rounded-full bg-[#6A3483] text-white leading-none">
                  {bookmarkCount}
                </span>
              )}
            </button>

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full spatial-pill text-[var(--text-primary)] hover:border-[#F2B84B] transition-colors shrink-0 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-[#F2B84B]" /> : <Moon className="w-4 h-4 text-[#6A3483]" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Regions & Categories Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end bg-[#1C1917]/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Explore Regions and Categories"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-80 max-w-[85vw] h-full bg-[#FAF9F6] border-l border-[#E5E7EB] shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sidebar Header */}
            <div className="px-5 py-4 bg-white border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-[#0D9488] text-white flex items-center justify-center">
                  <Compass className="w-4 h-4" />
                </span>
                <span className="font-editorial text-lg font-bold text-[#1C1917]">
                  Explore
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close explore sidebar"
                className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-[#FAF9F6] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Regions / Categories Mode Switcher */}
            <div className="px-4 pt-4 pb-2">
              <div className="grid grid-cols-2 rounded-xl bg-white border border-[#E5E7EB] p-1">
                <button
                  type="button"
                  onClick={() => onFilterModeChange('regions')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    filterMode === 'regions'
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Globe2 className="w-3.5 h-3.5" />
                  Regions
                </button>
                <button
                  type="button"
                  onClick={() => onFilterModeChange('categories')}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    filterMode === 'categories'
                      ? 'bg-[#1C1917] text-white'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Categories
                </button>
              </div>
            </div>

            {/* Scrollable Options List */}
            <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2 space-y-1.5">
              <button
                type="button"
                onClick={() => selectAndClose('All')}
                className={`w-full px-3.5 py-2.5 rounded-xl text-left text-sm font-semibold border transition-colors cursor-pointer ${
                  activeValue === 'All'
                    ? 'bg-[#0D9488] text-white border-[#0D9488]'
                    : 'bg-white text-[#1C1917] border-[#E5E7EB] hover:border-[#0D9488]/60'
                }`}
              >
                All {filterMode === 'regions' ? 'Regions' : 'Categories'}
              </button>

              {pills.map((item) => {
                const isSelected = activeValue === item;
                const label = filterMode === 'categories' ? getShortCategoryLabel(item) : item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => selectAndClose(item)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-left text-sm font-medium border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#0D9488] text-white border-[#0D9488] font-semibold'
                        : 'bg-white text-[#57534E] border-[#E5E7EB] hover:border-[#0D9488]/60 hover:text-[#1C1917]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
