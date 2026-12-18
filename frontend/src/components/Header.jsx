import { useLabels } from './TravelTranslations';
import TravelSelect from './TravelSelect';
import { useEffect, useRef, useState } from 'react';
import { Bookmark, Globe2, Layers, LogOut, Moon, Search, Sun, User, X } from 'lucide-react';

function ReaderProfile({ reader, onLogout }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const panel = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!panel.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);

  async function logout() {
    setBusy(true);
    setFailed(false);
    try {
      await onLogout();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return <div ref={panel} className="relative" onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      trigger.current.focus();
    }
  }}>
    <button ref={trigger} className="travel-icon account" aria-label="Profile" aria-expanded={open}
      onClick={() => setOpen(value => !value)}><User/></button>
    {open && <div className="absolute end-0 top-full mt-2 z-50 w-56 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] text-[var(--wt-ink)] shadow-xl p-2">
      <div className="px-3 py-2 border-b border-[var(--wt-line)]">
        <div className="truncate font-semibold">{reader.name || 'My account'}</div>
        <div className="truncate text-xs text-[var(--wt-muted)]">{reader.email}</div>
      </div>
      <button disabled={busy} onClick={logout} className="mt-1 flex items-center gap-2 w-full rounded-lg px-3 py-2 hover:bg-[var(--wt-mist)] text-sm font-semibold">
        <LogOut size={16}/>{busy ? 'Logging out...' : 'Logout'}
      </button>
      {failed && <p role="alert" className="text-sm p-2">Logout failed. Please try again.</p>}
    </div>}
  </div>;
}

export default function Header({
  searchQuery, onSearchChange, regions, categories, selectedRegion, onRegionChange,
  selectedCategory, onCategoryChange, selectedDate, onDateChange, bookmarkCount,
  onOpenBookmarks, theme, onToggleTheme, onHome, headlines, reader, onOpenLogin,
  onLogoutReader, onArchive, archive, languageSelector, onExplore, home
}) {
  const t = useLabels();
  const [search, setSearch] = useState(false);
  return <header className="travel-header sticky top-0 z-40">
    <div className="wt-container flex items-center flex-wrap gap-2 py-3">
      <button onClick={onHome} aria-label="World Tourism home" className="mr-auto">
        <img className="w-32 sm:w-40" src={theme === 'dark' ? '/brand/logo-dark-transparent.svg' : '/brand/logo-light.svg'} alt="World Tourism"/>
      </button>
      <nav className="travel-tabs" aria-label="Sections">
        <button aria-pressed={home} onClick={onHome}>{t.all}</button>
        <button onClick={onExplore}>{t.destinations}</button>
        <button aria-pressed={archive} onClick={()=>{setSearch(false);onArchive()}}>{t.archive}</button>
      </nav>
      <div className="travel-filters">
        {languageSelector}
        <TravelSelect label="Category" icon={Layers} value={selectedCategory} onChange={onCategoryChange}
          options={[['',t.categories], ...categories.map(c => [c,c])]}/>
        <TravelSelect label="Region" icon={Globe2} value={selectedRegion} onChange={onRegionChange}
          options={[['',t.regions], ...regions.map(r => [r,r])]}/>
      </div>
      <button className="travel-icon" aria-expanded={search} aria-label="Search" onClick={()=>setSearch(!search)}>{search ? <X/> : <Search/>}</button>
      <button className="travel-icon" aria-label={'Saved articles ('+bookmarkCount+')'} onClick={onOpenBookmarks}><Bookmark fill={bookmarkCount?'currentColor':'none'}/></button>
      <button className="travel-icon" aria-label="Toggle theme" onClick={onToggleTheme}>{theme==='dark'?<Sun color="#F26B3A"/>:<Moon/>}</button>
      {reader ? <ReaderProfile reader={reader} onLogout={onLogoutReader}/>
        : <button className="travel-icon account" aria-label="Sign in" title="Sign in" onClick={onOpenLogin}><User/></button>}
    </div>
    {search && <div className="wt-container pb-3 flex flex-wrap gap-2" onKeyDown={e=>{if(e.key==='Escape')setSearch(false)}}>
      <input autoFocus type="search" aria-label="Search guides" placeholder="Search destinations, countries or guides" value={searchQuery} onChange={e=>onSearchChange(e.target.value)} className="flex-1 min-w-44"/>
      <input aria-label="Published date" type="date" value={selectedDate} onChange={e=>onDateChange(e.target.value)}/>
      <button onClick={onHome}>Clear filters</button>
      {!searchQuery && headlines.length>0 && <div className="w-full flex gap-4 overflow-x-auto text-xs py-1">{headlines.map((h,i)=><button key={i} className="truncate shrink-0 max-w-64" onClick={()=>{setSearch(false);h.onClick()}}>{h.title}</button>)}</div>}
    </div>}
    {!search && (searchQuery || selectedDate) && <div className="wt-container pb-2 truncate text-sm"><button onClick={onHome}>Clear filters &times;</button> {searchQuery} {selectedDate}</div>}
  </header>;
}
