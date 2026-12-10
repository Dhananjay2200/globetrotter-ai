import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, Download } from 'lucide-react';

const ANALYTICS_VIEWS = [
  'Overview',
  'AI Tools & Bots',
  'Per Article',
  'Per Page Type',
  'Per Category',
  'Sources / Referrers',
  'Devices',
  'Countries',
  'Search Keywords',
  'Real-time',
];

function countBy(items, getKey, limit = 10) {
  const map = {};
  items.forEach((item) => {
    const key = String(getKey(item) || 'Unknown').trim() || 'Unknown';
    map[key] = (map[key] || 0) + 1;
  });
  return Object.entries(map)
    .map(([name, count]) => ({ name: name.slice(0, 20), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export default function AnalyticsPage({ trafficData = null, articles = [], onDaysChange }) {
  const [view, setView] = useState('Overview');
  const [days, setDays] = useState(30);

  const summary = trafficData?.summary || {};
  const sources = Array.isArray(trafficData?.sources)
    ? trafficData.sources
    : Array.isArray(trafficData?.by_source)
      ? trafficData.by_source
      : [];
  const recentVisits = Array.isArray(trafficData?.recent_events)
    ? trafficData.recent_events
    : Array.isArray(trafficData?.recent_visits)
      ? trafficData.recent_visits
      : [];

  const totalVisits = summary.total_visits ?? trafficData?.total_visits ?? recentVisits.length;
  const aiReferrals =
    summary.ai_referrals ??
    sources.filter((s) => (s.source_type || '').toLowerCase() === 'ai_search').reduce((sum, s) => sum + (s.count || 0), 0);
  const aiCrawlers =
    summary.ai_crawlers ??
    sources.filter((s) => ['ai_crawler', 'search_crawler'].includes((s.source_type || '').toLowerCase())).reduce((sum, s) => sum + (s.count || 0), 0);
  const avgDurationSec = useMemo(() => {
    if (summary.avg_duration_seconds != null) return summary.avg_duration_seconds;
    const withDur = recentVisits.filter((r) => Number(r.duration_seconds || 0) > 0);
    if (!withDur.length) return 0;
    return Math.round(withDur.reduce((sum, r) => sum + Number(r.duration_seconds || 0), 0) / withDur.length);
  }, [summary.avg_duration_seconds, recentVisits]);

  const aiSources = useMemo(
    () =>
      sources.filter(
        (s) =>
          ['ai_search', 'ai_crawler'].includes((s.source_type || '').toLowerCase()) ||
          /chatgpt|openai|perplexity|gemini|claude|copilot|gptbot|anthropic/i.test(s.source_name || '')
      ),
    [sources]
  );

  const categoryPerf = useMemo(
    () => countBy(articles, (a) => a.category || 'Travel', 8),
    [articles]
  );

  const chartData = useMemo(() => {
    switch (view) {
      case 'AI Tools & Bots':
        return (aiSources.length > 0 ? aiSources : sources).slice(0, 8).map((s) => ({
          name: (s.source_name || 'Direct').slice(0, 18),
          count: s.count ?? 0,
        }));
      case 'Sources / Referrers':
        return sources.slice(0, 10).map((s) => ({ name: (s.source_name || 'Direct').slice(0, 18), count: s.count ?? 0 }));
      case 'Per Article': {
        const ev = countBy(recentVisits.filter((r) => r.article_slug || (r.path || '').includes('/article')), (r) => r.article_slug || r.path, 8);
        if (ev.length) return ev;
        return [...articles].sort((a, b) => (b.views_count || 0) - (a.views_count || 0)).slice(0, 8).map((a) => ({ name: (a.title || a.slug || 'Story').slice(0, 18), count: a.views_count || 0 }));
      }
      case 'Per Page Type':
        return countBy(recentVisits, (r) => {
          const p = (r.path || '/').toLowerCase();
          if (p === '/' || p === '/app' || p === '/app/') return 'Home';
          if (p.includes('/article') || p.includes('/blog')) return 'Article';
          if (p.includes('/admin')) return 'Admin';
          return 'Other';
        });
      case 'Devices':
        return countBy(recentVisits, (r) => r.device_name || r.device_type || 'Desktop');
      case 'Countries':
        return countBy(recentVisits, (r) => r.location || r.country || 'Unknown');
      case 'Search Keywords':
        return countBy(recentVisits.filter((r) => (r.path || '').includes('?') || r.search_query), (r) => r.search_query || r.path?.split('?')[1] || 'Query');
      case 'Real-time':
        return countBy(recentVisits.slice(0, 25), (r) => r.source_name || 'Direct');
      case 'Per Category':
      case 'Overview':
      default:
        return categoryPerf;
    }
  }, [view, sources, recentVisits, articles, categoryPerf]);

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Visits', totalVisits],
      ['AI Referrals', aiReferrals],
      ['AI & Search Crawlers', aiCrawlers],
      ['Avg Duration (s)', avgDurationSec],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `world-tourism-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Analytics</h1>
          <p className="text-xs text-[var(--wt-muted)]">Traffic telemetry, reading time, sources, devices, countries, and search keywords</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDays(next);
              onDaysChange?.(next);
            }}
            className="h-9 rounded-full border border-[var(--wt-line)] bg-[var(--wt-surface)] px-3 text-xs font-semibold"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button type="button" onClick={exportCsv} className="h-9 rounded-full bg-[var(--wt-teal)] px-4 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {ANALYTICS_VIEWS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`h-9 rounded-full px-3.5 text-xs font-semibold cursor-pointer ${
              view === v ? 'bg-[var(--wt-teal)] text-white' : 'border border-[var(--wt-line)] bg-[var(--wt-surface)]'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4"><p className="text-xs text-[var(--wt-muted)]">Visitors ({days}d)</p><p className="mt-1 text-2xl font-bold">{totalVisits}</p></div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4"><p className="text-xs text-[var(--wt-muted)]">AI Referrals</p><p className="mt-1 text-2xl font-bold text-[var(--wt-teal)]">{aiReferrals}</p></div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4"><p className="text-xs text-[var(--wt-muted)]">AI &amp; Search Crawlers</p><p className="mt-1 text-2xl font-bold">{aiCrawlers}</p></div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4"><p className="text-xs text-[var(--wt-muted)]">Avg Engaged Time</p><p className="mt-1 text-2xl font-bold">{avgDurationSec}s</p></div>
      </div>

      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
        <h2 className="font-heading text-base font-bold mb-3 inline-flex items-center gap-2">
          <Bot className="w-4 h-4 text-[var(--wt-teal)]" /> AI Tools &amp; Bot Fetches
        </h2>
        {aiSources.length === 0 && sources.length === 0 ? (
          <p className="text-xs text-[var(--wt-muted)]">No AI or referral traffic recorded yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(aiSources.length > 0 ? aiSources : sources).slice(0, 8).map((s, idx) => (
              <div key={idx} className="rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{s.source_name || 'Direct'}</p>
                  <p className="text-[10px] text-[var(--wt-muted)]">{s.source_type || 'visit'}</p>
                </div>
                <span className="font-mono font-bold text-[var(--wt-teal)] tabular-nums">{s.count ?? 0}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">{view}</h2>
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[var(--wt-muted)]">No {view.toLowerCase()} data recorded yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(128,128,128,0.18)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">Recent Visits &amp; Sources ({recentVisits.length})</h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--wt-line)] text-xs">
            {recentVisits.length === 0 ? (
              <p className="py-6 text-center text-[var(--wt-muted)]">No traffic events recorded yet.</p>
            ) : (
              recentVisits.slice(0, 30).map((r, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{r.source_name || 'Direct'} · {r.path}</p>
                    <p className="text-[10px] text-[var(--wt-muted)] truncate">{r.device_name || 'Web'} {r.location ? `· ${r.location}` : ''} {r.duration_seconds ? `· ${r.duration_seconds}s` : ''}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[var(--wt-muted)]">{r.source_type}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
