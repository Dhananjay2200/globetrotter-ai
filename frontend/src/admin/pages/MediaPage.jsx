import React, { useMemo, useState } from 'react';
import { Edit3, RefreshCw } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const LICENCES = ['All', 'Pixabay', 'Pexels', 'AI', 'Own'];

export default function MediaPage({ articles = [] }) {
  const [items, setItems] = useState(() => adminMockService.getMediaItems(articles));
  const [licence, setLicence] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [altDraft, setAltDraft] = useState('');

  const filtered = useMemo(
    () => (licence === 'All' ? items : items.filter((m) => m.licence === licence)),
    [items, licence]
  );

  const saveAlt = (id) => {
    const next = items.map((m) => (m.id === id ? { ...m, alt: altDraft } : m));
    setItems(next);
    adminMockService.saveMediaItems(next);
    setEditingId(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Media Library</h1>
          <p className="text-xs text-[var(--wt-muted)]">Copyright-safe images with licence filters, alt text editing, and usage counts</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {LICENCES.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLicence(l)}
              className={`h-9 rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
                licence === l
                  ? 'bg-[var(--wt-teal)] text-white'
                  : 'border border-[var(--wt-line)] bg-[var(--wt-surface)]'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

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
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={altDraft}
                    onChange={(e) => setAltDraft(e.target.value)}
                    className="flex-1 rounded-lg border border-[var(--wt-teal)] bg-[var(--wt-page)] px-2 py-1 text-xs outline-none"
                  />
                  <button type="button" onClick={() => saveAlt(m.id)} className="rounded-lg bg-[var(--wt-teal)] px-2.5 text-white font-semibold cursor-pointer">
                    Save
                  </button>
                </div>
              ) : (
                <p className="line-clamp-2 font-medium">{m.alt}</p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[var(--wt-line)] text-[11px] text-[var(--wt-muted)]">
                <span>Used in {m.usageCount} article(s)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(m.id);
                      setAltDraft(m.alt);
                    }}
                    className="inline-flex items-center gap-1 text-[var(--wt-teal)] font-semibold cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" /> Alt
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = items.map((x) => (x.id === m.id ? { ...x, updatedAt: new Date().toISOString() } : x));
                      setItems(next);
                      adminMockService.saveMediaItems(next);
                    }}
                    className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Replace
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
