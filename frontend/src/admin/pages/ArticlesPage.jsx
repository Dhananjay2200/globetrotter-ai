import { desk, replaceCover } from '../api/useDesk';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pin,
  RefreshCw,
  Search,
  LoaderCircle,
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
  { id: 'comments', label: 'Comments' },
];

const PAGE_SIZE = 100;

export default function ArticlesPage({
  readOnly,
  articles = [],
  categories = [],
  comments = [],
  statusCounts = null,
  totalLikes = null,
  totalShares = null,
  onPreviewArticle,
  onPublishArticle,
  onBatchPublish,
  onUnpublishArticle,
  onDeleteArticle,
  onToggleCommentVisibility,
  onDeleteComment,
  onRefresh,
}) {
  const [tab, setTab] = useState('published');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [minQuality, setMinQuality] = useState(0);
  const [page, setPage] = useState(1);
  const [running, setRunning] = useState(null);
  const [pinnedId, setPinnedId] = useState(null);

  useEffect(() => {
    desk('hero')
      .then((res) => setPinnedId(res?.id ?? null))
      .catch(() => {});
  }, []);
  async function searchCovers(ids) {
    if (running || !ids.length) return;
    if (ids.length > 1 && !window.confirm('Search for ' + ids.length + ' covers? Configured providers may charge for generation.')) return;
    let saved = 0, failed = 0;
    try {
      for (const [index,id] of ids.entries()) {
        setRunning({id, progress: (index+1) + ' / ' + ids.length});
        try { if (await replaceCover(id)) saved++; }
        catch { failed++; }
      }
      notify('Covers saved ' + saved + ' / Unchanged ' + (ids.length-saved-failed) + ' / Failed ' + failed);
      if (saved) onRefresh?.();
    } finally { setRunning(null); }
  }

  async function pin(id) {
    try {
      if (pinnedId === id) {
        await desk('hero', { method: 'DELETE' });
        setPinnedId(null);
        notify('Unpinned from hero.');
      } else {
        const result = await desk('hero/' + id, { method: 'POST' });
        setPinnedId(id);
        notify('Pinned to hero until ' + new Date(result.until).toLocaleString());
      }
    } catch (err) {
      notify(err.message);
    }
  }

  const [selected, setSelected] = useState(new Set());
  const [notice, setNotice] = useState('');

  const filtered = useMemo(() => {
    if (tab === 'comments') return [];
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (a.status !== tab) return false;
      if (catFilter && a.category !== catFilter) return false;
      if (dateFilter) {
        const raw = a.published_at || a.created_at;
        if (!raw) return false;
        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw));
        if (ymd !== dateFilter) return false;
      }
      if (minQuality > 0 && Number(a.quality_score || 0) < minQuality) return false;
      if (!q) return true;
      return `${a.title} ${a.slug} ${a.article_code || ''}`.toLowerCase().includes(q);
    });
  }, [articles, tab, search, catFilter, dateFilter, minQuality]);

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

  const totalWholeBlogLikes = useMemo(
    () => (totalLikes != null ? Number(totalLikes) : articles.reduce((sum, a) => sum + Number(a.likes_count || 0), 0)),
    [articles, totalLikes]
  );
  const totalWholeBlogShares = useMemo(
    () => (totalShares != null ? Number(totalShares) : articles.reduce((sum, a) => sum + Number(a.shares_count || 0), 0)),
    [articles, totalShares]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Articles</h1>
          <p className="text-xs text-[var(--wt-muted)]">Manage published, ready buffer, held, rejected, archived articles, and reader comments (100/page)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="h-10 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] px-3.5 flex items-center gap-3 text-xs font-semibold tabular-nums">
            <span>Total Likes: <strong className="text-rose-600">{totalWholeBlogLikes}</strong></span>
            <span className="opacity-40">|</span>
            <span>Total Shares: <strong className="text-[var(--wt-teal)]">{totalWholeBlogShares}</strong></span>
            <span className="opacity-40">|</span>
            <span>Comments: <strong className="text-[var(--wt-ink)]">{comments.length}</strong></span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-2 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 text-xs font-semibold cursor-pointer hover:border-[var(--wt-teal)]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--wt-teal)]" /> Refresh
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-[14px] border border-[var(--wt-teal)]/30 bg-[var(--wt-mist)]/50 px-4 py-2.5 text-xs font-semibold text-[var(--wt-ink)]">
          {notice}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--wt-line)] pb-3">
        {TABS.map((t) => {
          const count = t.id === 'comments' ? comments.length : (statusCounts?.[t.id] ?? articles.filter((a) => a.status === t.id).length);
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

      {tab === 'comments' ? (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] divide-y divide-[var(--wt-line)]">
          {comments.length === 0 ? (
            <p className="p-8 text-center text-xs text-[var(--wt-muted)]">No reader comments yet.</p>
          ) : (
            comments.map((cm) => (
              <div key={cm.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{cm.author_name || 'Reader'}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${cm.is_hidden ? 'bg-amber-500/20 text-amber-600' : 'bg-emerald-500/20 text-emerald-700'}`}>
                      {cm.is_hidden ? 'Hidden' : 'Visible'}
                    </span>
                    {cm.article_title && <span className="text-[var(--wt-muted)] truncate max-w-[260px]">on {cm.article_title}</span>}
                  </div>
                  <p className="text-[var(--wt-ink)]">{cm.content}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    hidden={readOnly} onClick={() => onToggleCommentVisibility?.(cm.id, cm.is_hidden)}
                    className="h-9 rounded-xl border border-[var(--wt-line)] px-3 font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[var(--wt-teal)]"
                  >
                    {cm.is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {cm.is_hidden ? 'Show' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    hidden={readOnly} onClick={() => onDeleteComment?.(cm.id)}
                    className="h-9 rounded-xl bg-red-600/15 text-red-600 px-3 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>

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

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            aria-label="Filter articles by date"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-xs outline-none"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setPage(1);
              }}
              className="h-10 px-2.5 rounded-xl border border-[var(--wt-line)] text-xs font-semibold cursor-pointer hover:border-[var(--wt-teal)]"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {!readOnly && (tab === 'needs_review' || tab === 'draft') && filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--wt-teal)]/60 bg-[var(--wt-mist)]/30 px-4 py-2.5 text-xs">
          <span className="font-semibold">
            {filtered.length} {tab === 'draft' ? 'archived' : 'held'} article(s) {tab === 'draft' ? 'ready to publish' : 'awaiting review'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {selected.size > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await onBatchPublish?.(Array.from(selected));
                  setSelected(new Set());
                }}
                className="rounded-lg bg-[var(--wt-teal)] text-white px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Publish Selected ({selected.size})
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await onBatchPublish?.(filtered.map((a) => a.id));
                setSelected(new Set());
              }}
              className="rounded-lg bg-[#F26B3A] text-white px-3.5 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {tab === 'draft' ? `Publish All Archived (${filtered.length})` : `Publish All Held (${filtered.length})`}
            </button>
          </div>
        </div>
      )}

      {/* Bulk Actions */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[var(--wt-teal)] bg-[var(--wt-mist)]/40 px-4 py-2.5 text-xs">
          <span className="font-bold">{selected.size} selected</span>
          {(tab === 'needs_review' || tab === 'quality_passed' || tab === 'draft') && (
            <button
              type="button"
              onClick={async () => {
                await onBatchPublish?.(Array.from(selected));
                setSelected(new Set());
              }}
              className="rounded-lg bg-[var(--wt-teal)] text-white px-3 py-1.5 font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Publish selected
            </button>
          )}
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
            disabled={!!running} onClick={() => searchCovers([...selected])}
            className="rounded-lg bg-[var(--wt-surface)] border border-[var(--wt-line)] px-3 py-1.5 font-semibold cursor-pointer"
          >
            {running ? running.progress : 'Replace covers'}
          </button>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 rounded-[12px] border border-[var(--wt-teal)] bg-[#13232F] px-4 py-2.5 text-xs font-semibold text-white shadow-xl">
          {notice}
        </div>
      )}

      {/* Articles Table */}
      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)] bg-[var(--wt-page)]/60">
              <th className="p-3 w-8">
                <input
                  type="checkbox" hidden={readOnly}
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
                      type="checkbox" hidden={readOnly}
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
                      {!readOnly && <>
                      {tab === 'needs_review' || tab === 'quality_passed' || tab === 'draft' ? (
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
                          onClick={async () => {
                            await onUnpublishArticle?.(a.id);
                            notify(`Moved article #${a.id} out of Held queue.`);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      )}
                      <button
                        type="button"
                        title={pinnedId === a.id ? 'Pinned to hero (click to unpin)' : 'Pin to hero'}
                        hidden={a.status !== "published"}
                        onClick={() => pin(a.id)}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          pinnedId === a.id
                            ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/50'
                            : 'hover:bg-[var(--wt-mist)]/60 text-[var(--wt-sunset)]'
                        }`}
                      >
                        <Pin className={`w-4 h-4 ${pinnedId === a.id ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        title="Replace image"
                        disabled={!!running} onClick={() => searchCovers([a.id])}
                        className="p-1.5 rounded-lg hover:bg-[var(--wt-mist)]/60 cursor-pointer"
                      >
                        {running?.id === a.id ? <LoaderCircle className="w-4 h-4 animate-spin" aria-label="Finding cover" /> : <ImageIcon className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        title="Archive / Delete"
                        onClick={() => onDeleteArticle?.(a.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/15 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      </>}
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
          <span className="text-[var(--wt-muted)] tabular-nums">
            Showing {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} · Page {safePage} of {totalPages}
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
        </>
      )}
    </div>
  );
}
