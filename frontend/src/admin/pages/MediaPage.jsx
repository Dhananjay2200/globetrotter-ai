import React, { useEffect, useState } from 'react';
import { api, API_BASE } from '../../services/api';
import { replaceCover } from '../api/useDesk';

export default function MediaPage({ readOnly = false, duplicatesOnly = false }) {
  const [working, setWorking] = useState(null);
  const [backfilling, setBackfilling] = useState(false);
  const [notice, setNotice] = useState('');
  const [visible, setVisible] = useState(12);
  const [gridLimit, setGridLimit] = useState(24);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(duplicatesOnly);
  const [reload, setReload] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError(false);
      setReport(null);
      try {
        const res = await fetch(`${API_BASE}/admin-ops/image-usage`, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { Authorization: 'Bearer ' + (api.getStoredToken() || '') },
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setReport(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    load();
    return () => controller.abort();
  }, [reload]);

  async function handleBackfill() {
    setBackfilling(true);
    setNotice('');
    try {
      const res = await fetch(`${API_BASE}/admin-ops/backfill-missing-images?limit=25`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + (api.getStoredToken() || '') },
      });
      if (!res.ok) throw new Error(`Backfill failed (HTTP ${res.status})`);
      const result = await res.json();
      setNotice(`Checked ${result.checked} guides: ${result.updated} updated, ${result.skipped} skipped.`);
      setReload((n) => n + 1);
    } catch (err) {
      setNotice(err.message || 'Backfill failed.');
    } finally {
      setBackfilling(false);
    }
  }

  const q = search.trim().toLowerCase();
  const items = (report?.items || [])
    .filter(
      (item) =>
        (!filter || item.ids.length > 1) &&
        (!q ||
          `${item.title} ${item.license || ''} ${item.ids.map((id) => `wt-${id}`).join(' ')}`
            .toLowerCase()
            .includes(q))
    )
    .slice()
    .sort((a, b) => {
      if (filter && b.ids.length !== a.ids.length) return b.ids.length - a.ids.length;
      return Math.max(...b.ids) - Math.max(...a.ids);
    });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Travel Media</h1>
          <p className="text-xs text-[var(--wt-muted)]">Published article covers, reuse audit, and missing image recovery</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setGridLimit(24);
            }}
            placeholder="Search title, WT-id, licence..."
            className="h-9 rounded-lg border border-[var(--wt-line)] bg-transparent px-3 text-xs font-normal"
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={filter}
              onChange={(e) => {
                setFilter(e.target.checked);
                setGridLimit(24);
              }}
            />
            Reused only
          </label>
          {!readOnly && report?.missing?.length > 0 && (
            <button
              type="button"
              disabled={backfilling}
              onClick={handleBackfill}
              className="rounded-lg bg-[var(--wt-teal)] text-white px-3 py-2 cursor-pointer disabled:opacity-50"
            >
              {backfilling ? 'Backfilling...' : 'Backfill missing'}
            </button>
          )}
          <button
            type="button"
            className="rounded-lg border border-[var(--wt-line)] px-3 py-2 cursor-pointer"
            onClick={() => setReload((n) => n + 1)}
          >
            Refresh
          </button>
        </div>
      </div>

      {!report ? (
        <p role="status" className="text-xs text-[var(--wt-muted)]">
          {error ? 'Unable to load image usage.' : 'Checking published images...'}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              ['Articles', report.total],
              ['Distinct images', report.items.length],
              ['Reused images', report.reused],
              ['Extra uses', report.duplicates],
              ['Missing', report.missing.length],
            ].map(([label, value]) => (
              <div key={label} className="wg-surface p-4">
                <dt className="text-xs text-[var(--wt-muted)]">{label}</dt>
                <dd className="font-heading text-2xl font-bold">{value}</dd>
              </div>
            ))}
          </dl>

          {notice && <p role="status" className="text-sm">{notice}</p>}

          {report.missing_articles?.length > 0 && (
            <details className="wg-surface p-4">
              <summary className="cursor-pointer font-semibold text-sm">
                Missing images ({report.missing_articles.length})
              </summary>
              <p className="my-3 text-xs text-[var(--wt-muted)]">
                Find a relevant licensed travel photo for guides missing a cover.
              </p>
              {report.missing_articles.slice(0, visible).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-3 border-t border-[var(--wt-line)] py-3 text-xs"
                >
                  <div className="flex-1 min-w-40">
                    <strong>WT-{item.id} - {item.title}</strong>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      disabled={working !== null}
                      className="rounded-lg bg-[var(--wt-teal)] px-3 py-2 text-white cursor-pointer disabled:opacity-50"
                      onClick={async () => {
                        setWorking(item.id);
                        setNotice('');
                        try {
                          const ok = await replaceCover(item.id);
                          setNotice(ok ? `Image saved for WT-${item.id}` : `No new image found for WT-${item.id}`);
                          setReload((n) => n + 1);
                        } catch (err) {
                          setNotice(err.message);
                        } finally {
                          setWorking(null);
                        }
                      }}
                    >
                      {working === item.id ? 'Finding image...' : 'Find image'}
                    </button>
                  )}
                </div>
              ))}
              {visible < report.missing_articles.length && (
                <button
                  type="button"
                  className="text-xs underline mt-2 cursor-pointer"
                  onClick={() => setVisible((n) => n + 12)}
                >
                  Show more
                </button>
              )}
            </details>
          )}

          {!items.length && (
            <p className="text-sm text-[var(--wt-muted)]">
              {filter ? 'No reused images found.' : 'No published images.'}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {items.slice(0, gridLimit).map((m) => {
              const latestId = Math.max(...m.ids);
              return (
                <article key={`${latestId}-${m.url}`} className="wg-surface overflow-hidden">
                  <img src={m.url} alt={m.title} loading="lazy" className="aspect-video w-full object-cover" />
                  <div className="p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong className={m.ids.length > 1 ? 'text-amber-500' : ''}>
                        {m.ids.length} {m.ids.length === 1 ? 'article' : 'articles'}
                      </strong>
                      <span className="text-[11px] font-mono text-[var(--wt-muted)]">WT-{latestId}</span>
                    </div>
                    <p className="line-clamp-2">{m.title}</p>
                    <p className="text-[var(--wt-muted)] break-words">{m.license || 'License unavailable'}</p>
                    <details>
                      <summary className="cursor-pointer">Attribution and article IDs</summary>
                      <p className="break-all mt-2">{m.credit || 'Attribution unavailable'}</p>
                      <p className="mt-2">{m.ids.slice().sort((a, b) => b - a).join(', ')}</p>
                    </details>
                  </div>
                </article>
              );
            })}
          </div>

          {gridLimit < items.length && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setGridLimit((n) => n + 24)}
                className="rounded-lg border border-[var(--wt-line)] px-4 py-2 text-xs font-semibold cursor-pointer hover:border-[var(--wt-teal)]"
              >
                Show more ({items.length - gridLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
