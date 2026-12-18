import React, { useEffect, useState } from 'react';
import { api, API_BASE } from '../../services/api';

const LAYERS = [
  ['L1', 'Source', 'Shared canonical citation URL or identical published text after whitespace normalization (SHA-256).'],
  ['L2', 'Story / destination', 'Same topic ID or exact normalized headline within 120 days.'],
  ['L3', 'Own corpus', 'At least 30% Jaccard similarity across five-word sequences on World Tourism.'],
  ['L4', 'Titles & slugs', 'At least 60% title trigram similarity within 90 days, identical slug, or matching meta description.'],
];

function Pairs({ rows, title }) {
  return (
    <div className="wg-surface p-4 space-y-3">
      <h3 className="font-bold text-sm">{title}</h3>
      {!rows.length && <p className="text-xs text-[var(--wt-muted)]">No pairs to display.</p>}
      {rows.map((pair) => (
        <div
          key={pair.ids.join('-')}
          className="border-t border-[var(--wt-line)] pt-3 flex flex-wrap justify-between gap-3 text-xs"
        >
          <div className="flex-1 min-w-0 space-y-1 break-words">
            <p>#{pair.ids[0]} {pair.article}</p>
            <p className="text-[var(--wt-muted)]">#{pair.ids[1]} {pair.previous}</p>
          </div>
          <div className="space-y-1 tabular-nums">
            <p>Body {(pair.body * 100).toFixed(1)}% / Title {(pair.title * 100).toFixed(1)}%</p>
            <p className="text-amber-500">{pair.layers.join(' / ')}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function DedupReport({ children }) {
  const [day, setDay] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const path = `${API_BASE}/admin-ops/dedup-report${day ? `?day=${day}` : ''}`;
    fetch(path, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + (api.getStoredToken() || '') },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Report unavailable (HTTP ' + response.status + ')');
        const result = await response.json();
        if (!controller.signal.aborted) setReport(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [day, reload]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-heading text-lg font-bold mr-auto">Four-layer article audit</h2>
        <input
          aria-label="Report date (IST)"
          type="date"
          value={day || report?.day || ''}
          onChange={(e) => {
            if (e.target.value !== day) {
              setReport(null);
              setDay(e.target.value);
            }
          }}
          className="rounded-lg border border-[var(--wt-line)] bg-transparent p-2 text-xs"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => setReload((n) => n + 1)}
          className="rounded-lg bg-[var(--wt-teal)] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-500">{error}{report && ' Showing the last successful report.'}</p>}
      {!error && !report && <p role="status" className="text-xs text-[var(--wt-muted)]">Comparing published guides...</p>}
      {report && (
        <>
          <p className="text-sm">
            {report.day} IST / {report.published} published / {report.history} earlier guides /{' '}
            {report.comparisons.toLocaleString()} pairs compared
          </p>
          {report.truncated && (
            <p className="text-amber-500 text-xs">
              Partial audit. Includes up to 500 latest guides for the day and 1,000 earlier guides.
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {LAYERS.map(([code, label, details]) => (
              <div key={code} className="wg-surface p-4 space-y-2">
                <h3 className="font-semibold text-sm">
                  <span className="text-[var(--wt-teal)]">{code}</span> {label}
                </h3>
                <p className="text-lg font-bold">
                  {report.comparisons ? report.matches?.[code] || 0 : '-'} flagged pairs
                </p>
                <p className="text-xs text-[var(--wt-muted)]">{details}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--wt-muted)]">
            Recorded L2 drops for the selected day: {report.story_drops}. Flags are for review and can overlap.
          </p>
          <Pairs title="Flagged published pairs (up to 10)" rows={report.flagged || []} />
          <Pairs title="Random sample of closest pairs by body or title (up to 10)" rows={report.samples || []} />
        </>
      )}
      {report && children}
    </section>
  );
}
