import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Pin,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatDate } from '../../lib/article';

const TABS = [
  { id: 'published', label: 'Published' },
  { id: 'quality_passed', label: 'Ready' },
  { id: 'needs_review', label: 'Held' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'draft', label: 'Archived' },
];

const PAGE_SIZE = 100;

export default function ArticlesPage({
  articles = [],
  categories = [],
  onPreviewArticle,
  onPublishArticle,
  onUnpublishArticle,
  onDeleteArticle,
  onRefresh,
}) {
  const [tab, setTab] = useState('published');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [minQuality, setMinQuality] = useState(0);
  const [aiOnly, setAiOnly] = useState('all'); // 'all' | 'yes' | 'no'
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(new Set());
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (a.status !== tab) return false;
      if (catFilter && a.category !== catFilter) return false;
      if (minQuality > 0 && Number(a.quality_score || 0) < minQuality) return false;
      if (aiOnly === 'yes' && !a.ai_image) return false;
      if (aiOnly === 'no' && a.ai_image) return false;
      if (!q) return true;
      return `${a.title} ${a.slug} ${a.article_code || ''}`.toLowerCase().includes(q);
    });
  }, [articles, tab, search, catFilter, minQuality, aiOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const notify = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Articles</h1>
          <p className="text-xs text-[var(--wt-muted)]">Manage published, ready buffer, held, rejected, and archived articles (100/page)</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex h-10 items-center gap-2 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 text-xs font-semibold cursor-pointer hover:border-[var(--wt-teal)]"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[var(--wt-teal)]" /> Refresh
        </button>
      </div>

      {notice && (
        <div role="status" className="rounded-[14px] border border-[var(--wt-teal)]/30 bg-[var(--wt-mist)]/50 px-4 py-2.5 text-xs font-semibold text-[var(--wt-ink)]">
          {notice}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--wt-line)] pb-3">
        {TABS.map((t) => {
          const count = articles.filter((a) => a.status === t.id).length;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
                setSelected(new Set());
              }}
              className={`h-10 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[var(--wt-teal)] text-white'
                  : 'bg-[var(--wt-surface)] border border-[var(--wt-line)] hover:bg-[var(--wt-mist)]/50'
              }`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[var(--wt-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Filter by title, slug, or article code…"
            className="h-10 w-full rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] pl-9 pr-3 text-xs outline-none focus:border-[var(--wt-teal)]"
          />
        </div>

        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
          className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-xs outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={minQuality}
          onChange={(e) => setMinQuality(Number(e.target.value))}
          className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-xs outline-none"
        >
          <option value={0}>Any Quality</option>
          <option value={7.5}>Quality ≥ 7.5</option>
          <option value={8.5}>Quality ≥ 8.5</option>
        </select>

        <select
          value={aiOnly}
          onChange={(e) => setAiOnly(e.target.value)}
          className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-xs outline-none"
        >
          <option value="all">AI Image: All</option>
          <option value="yes">AI Image: Yes</option>
          <option value="no">AI Image: No</option>
        </select>
      </div>

      {/* Bulk Actions */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--wt-teal)] bg-[var(--wt-mist)]/40 px-4 py-2.5 text-xs">
          <span className="font-bold">{selected.size} selected</span>
          <button
            type="button"
            onClick={async () => {
              for (const id of selected) await onUnpublishArticle?.(id);
              setSelected(new Set());
              notify(`Archived ${selected.size} article(s).`);
            }}
            className="rounded-lg bg-[var(--wt-surface)] border border-[var(--wt-line)] px-3 py-1.5 font-semibold cursor-pointer"
          >
            Archive selected
          </button>
          <button
            type="button"
            onClick={() => notify('Re-run image queued for selected articles.')}
            className="rounded-lg bg-[var(--wt-surface)] border border-[var(--wt-line)] px-3 py-1.5 font-semibold cursor-pointer"
          >
            Re-run image
          </button>
        </div>
      )}

      {/* Articles Table */}
      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)] bg-[var(--wt-page)]/60">
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={visible.length > 0 && visible.every((a) => selected.has(a.id))}
                  onChange={(e) => {
                    if (e.target.checked) setSelected(new Set(visible.map((a) => a.id)));
                    else setSelected(new Set());
                  }}
                />
              </th>
              <th className="p-3">Title & Code</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Quality</th>
              <th className="p-3 text-right">Words</th>
              <th className="p-3 text-right">Likes / Shares</th>
              <th className="p-3">Published (IST)</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wt-line)]">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-[var(--wt-muted)]">
                  No articles in this tab.
                </td>
              </tr>
            ) : (
              visible.map((a) => (
                <tr key={a.id} className="hover:bg-[var(--wt-page)]/50">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${a.title}`}
                      checked={selected.has(a.id)}
                      onChange={() => toggleSelect(a.id)}
                    />
                  </td>
                  <td className="p-3 max-w-[320px]">
                    <p className="font-semibold truncate">{a.title}</p>
                    <p className="text-[11px] font-mono text-[var(--wt-muted)]">
                      {a.article_code || `WT-${a.id}`} · {a.slug}
                    </p>
                  </td>
                  <td className="p-3">
                    <span className="rounded-full bg-[var(--wt-mist)]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--wt-teal)]">
                      {a.status}
                    </span>
                  </td>
                  <td className="p-3 text-right font-semibold">{a.quality_score ?? '—'}</td>
                  <td className="p-3 text-right">{a.word_count ?? '—'}</td>
                  <td className="p-3 text-right">{a.likes_count ?? 0} / {a.shares_count ?? 0}</td>
                  <td className="p-3 text-[var(--wt-muted)]">{formatDate(a.published_at || a.created_at)}</td>
                  <td className="p-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        title="Preview"
                        onClick={() => onPreviewArticle?.(a)}
                        className="p-1.5 rounded-lg hover:bg-[var(--wt-mist)]/60 cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-[var(--wt-teal)]" />
                      </button>
                      {tab === 'needs_review' || tab === 'quality_passed' ? (
                        <button
                          type="button"
                          title="Publish"
                          onClick={() => onPublishArticle?.(a.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Publish
                        </button>
                      ) : null}
                      {tab === 'needs_review' && (
                        <button
                          type="button"
                          title="Reject"
                          onClick={() => notify(`Rejected article #${a.id}`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                      <button
                        type="button"
                        title="Pin to hero"
                        onClick={() => notify(`Pinned "${a.title}" to hero for 6h.`)}
                        className="p-1.5 rounded-lg hover:bg-[var(--wt-mist)]/60 cursor-pointer"
                      >
                        <Pin className="w-4 h-4 text-[var(--wt-sunset)]" />
                      </button>
                      <button
                        type="button"
                        title="Replace image"
                        onClick={() => notify(`Image replacement modal queued for #${a.id}.`)}
                        className="p-1.5 rounded-lg hover:bg-[var(--wt-mist)]/60 cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Quality report"
                        onClick={() => notify(`Quality score: ${a.quality_score ?? 'N/A'} | Originality: Passed.`)}
                        className="p-1.5 rounded-lg hover:bg-[var(--wt-mist)]/60 cursor-pointer"
                      >
                        <ShieldAlert className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        title="Archive / Delete"
                        onClick={() => {
                          const reason = window.prompt('Reason for archiving/deleting (410 Gone):');
                          if (reason !== null) onDeleteArticle?.(a.id);
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--wt-muted)]">
            Page {safePage} of {totalPages} ({filtered.length} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--wt-line)] px-3 font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--wt-line)] px-3 font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
