import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, Image as ImageIcon } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const LICENCES = ['All', 'CC0', 'Pixabay', 'Pexels', 'AI', 'Own'];

export default function MediaPage({ articles = [] }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [licence, setLicence] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [altDraft, setAltDraft] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/v1/publish/feed?limit=100&offset=0')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const posts = Array.isArray(data?.posts) ? data.posts : [];
        const realItems = posts
          .map((p) => {
            const url = p?.featured_image?.url || p?.primary_image_url || p?.image_url;
            if (!url) return null;
            const rawLic = `${p?.featured_image?.license || ''} ${p?.featured_image?.attribution || ''}`.toLowerCase();
            const lic = rawLic.includes('pexels')
              ? 'Pexels'
              : rawLic.includes('pixabay')
                ? 'Pixabay'
                : rawLic.includes('ai')
                  ? 'AI'
                  : rawLic.includes('cc0') || rawLic.includes('wikimedia') || rawLic.includes('commons')
                    ? 'CC0'
                    : 'Own';
            return {
              id: p.article_id || p.post_id || p.slug,
              url,
              alt: p?.featured_image?.alt_text || p.title || 'Travel photo',
              licence: lic,
              attribution: p?.featured_image?.attribution || '',
            };
          })
          .filter(Boolean);
        setItems(realItems.length > 0 ? realItems : adminMockService.getMediaItems(articles));
      })
      .catch(() => {
        if (active) setItems(adminMockService.getMediaItems(articles));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [articles]);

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

      {loading && items.length === 0 ? (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-10 text-center text-xs text-[var(--wt-muted)]">
          Loading media library...
        </div>
      ) : filtered.length === 0 ? (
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
