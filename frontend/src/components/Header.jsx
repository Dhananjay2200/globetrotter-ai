import { useState } from 'react';
import { Bookmark, Globe2, Layers, LogOut, Moon, Search, Sun, User, X } from 'lucide-react';

export default function Header({
  searchQuery, onSearchChange, regions, categories, selectedRegion, onRegionChange,
  selectedCategory, onCategoryChange, selectedDate, onDateChange, bookmarkCount,
  onOpenBookmarks, theme, onToggleTheme, onHome, headlines, reader, onOpenLogin,
  onLogoutReader, onArchive, archive, languageSelector, onExplore, home
}) {
  const [search, setSearch] = useState(false);
  return <header className="travel-header sticky top-0 z-40">
    <div className="wt-container flex items-center flex-wrap gap-2 py-3">
      <button onClick={onHome} aria-label="World Tourism home" className="mr-auto">
        <img className="w-32 sm:w-40" src={theme === 'dark' ? '/brand/logo-dark-transparent.svg' : '/brand/logo-light.svg'} alt="World Tourism"/>
      </button>
      <nav className="travel-tabs" aria-label="Sections">
        <button aria-pressed={home} onClick={onHome}>All guides</button>
        <button onClick={onExplore}>Destinations</button>
        <button aria-pressed={archive} onClick={()=>{setSearch(false);onArchive()}}>Archive</button>
      </nav>
      <div className="travel-filters">
        {languageSelector}
        <label><Layers size={15}/><select aria-label="Category" value={selectedCategory} onChange={e=>onCategoryChange(e.target.value)}>
          <option value="">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}
        </select></label>
        <label><Globe2 size={15}/><select aria-label="Region" value={selectedRegion} onChange={e=>onRegionChange(e.target.value)}>
          <option value="">All regions</option>{regions.map(r=><option key={r}>{r}</option>)}
        </select></label>
      </div>
      <button className="travel-icon" aria-expanded={search} aria-label="Search" onClick={()=>setSearch(!search)}>{search ? <X/> : <Search/>}</button>
      <button className="travel-icon" aria-label={'Saved articles ('+bookmarkCount+')'} onClick={onOpenBookmarks}><Bookmark fill={bookmarkCount?'currentColor':'none'}/></button>
      <button className="travel-icon" aria-label="Toggle theme" onClick={onToggleTheme}>{theme==='dark'?<Sun color="#a3e635"/>:<Moon/>}</button>
      <button className="travel-icon account" title={reader ? 'Sign out '+(reader.name || reader.email) : 'Sign in'} aria-label={reader?'Sign out':'Sign in'} onClick={reader?onLogoutReader:onOpenLogin}>{reader?<LogOut/>:<User/>}</button>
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
