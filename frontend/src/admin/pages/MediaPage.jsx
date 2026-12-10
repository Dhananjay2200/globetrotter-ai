import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Image as ImageIcon } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const LICENCES = ['All', 'Pixabay', 'Pexels', 'AI', 'Own'];

export default function MediaPage({ articles = [] }) {
  const derivedFromArticles = useMemo(() => {
    const list = (articles || [])
      .map((a) => {
        const url = a.primary_image_url || a.image_url || a.image || a.hero_image_url;
        if (!url) return null;
        const attr = String(a.image_attribution || a.source || '').toLowerCase();
        const licence = a.is_ai_image || attr.includes('ai') ? 'AI' : attr.includes('pexels') ? 'Pexels' : attr.includes('pixabay') ? 'Pixabay' : 'Own';
        return { id: a.id || a.slug, url, alt: a.title || a.headline || 'Travel story image', licence };
      })
      .filter(Boolean);
    return list.length > 0 ? list : adminMockService.getMediaItems(articles);
  }, [articles]);

  const [items, setItems] = useState(derivedFromArticles);
  const [licence, setLicence] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [altDraft, setAltDraft] = useState('');

  useEffect(() => {
    setItems(derivedFromArticles);
  }, [derivedFromArticles]);

  const filtered = useMemo(
    () => (licence === 'All' ? items : items.filter((m) => m.licence === licence)),
    [items, licence]
  );

  const saveAlt = (id) => {
    const next = items.map((m) => (m.id === id ? { ...m, alt: altDraft } : m));
    setItems(next);
    adminMockService.saveMediaItems?.(next);
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Media Library ({filtered.length})</h1>
          <p className="text-xs text-[var(--wt-muted)]">Copyright-safe images with licence filters and alt text editing</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {LICENCES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLicence(l)}
              className={`h-9 rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
                licence === l ? 'bg-[var(--wt-teal)] text-white' : 'border border-[var(--wt-line)] bg-[var(--wt-surface)]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-10 text-center">
          <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="text-sm font-semibold">No media images found for this filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((m) => (
            <div key={m.id} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] overflow-hidden shadow-[var(--wt-shadow)] flex flex-col">
              <div className="relative aspect-video bg-[var(--wt-page)]">
                <img src={m.url} alt={m.alt} loading="lazy" className="w-full h-full object-cover" />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[var(--wt-mist)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--wt-teal)]">
                  {m.licence}
                </span>
              </div>
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3 text-xs">
                {editingId === m.id ? (
                  <div className="space-y-2">
                    <input value={altDraft} onChange={(e) => setAltDraft(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs" />
                    <button type="button" onClick={() => saveAlt(m.id)} className="px-3 py-1 rounded bg-[var(--wt-teal)] text-white text-[11px] font-semibold cursor-pointer">Save</button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium line-clamp-2">{m.alt}</p>
                    <button type="button" onClick={() => { setEditingId(m.id); setAltDraft(m.alt || ''); }} className="p-1 opacity-70 hover:opacity-100 cursor-pointer" title="Edit alt text">
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
