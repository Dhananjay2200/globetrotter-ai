import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';

const ANALYTICS_VIEWS = [
  'Overview',
  'Per Article',
  'Per Page Type',
  'Per Category',
  'Sources / Referrers',
  'Devices',
  'Countries',
  'Search Keywords',
  'Real-time',
];

export default function AnalyticsPage({ trafficData = null, articles = [] }) {
  const [view, setView] = useState('Overview');
  const [days, setDays] = useState(30);

  const summary = trafficData?.summary || {};
  const recentVisits = Array.isArray(trafficData?.recent_visits) ? trafficData.recent_visits : [];
  const sources = Array.isArray(trafficData?.sources) ? trafficData.sources : [];

  const categoryPerf = useMemo(() => {
    const map = {};
    articles.forEach((a) => {
      const cat = a.category || 'Travel';
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map).map(([name, count]) => ({ name: name.slice(0, 18), count })).slice(0, 8);
  }, [articles]);

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Visits', summary.total_visits ?? 0],
      ['Human Visits', summary.human_visits ?? 0],
      ['AI Referrals', summary.ai_referrals ?? 0],
      ['AI Crawlers', summary.ai_crawlers ?? 0],
      ['Avg Duration (s)', summary.avg_duration_seconds ?? 0],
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
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] px-3 text-xs font-semibold"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button
            type="button"
            onClick={exportCsv}
            className="h-10 rounded-[14px] bg-[var(--wt-teal)] px-4 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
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
              view === v ? 'bg-[var(--wt-teal)] text-white' : 'bg-[var(--wt-surface)] border border-[var(--wt-line)]'
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">Visitors ({days}d)</p>
          <p className="mt-1 font-heading text-2xl font-bold">{summary.total_visits ?? 0}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">AI Referrals</p>
          <p className="mt-1 font-heading text-2xl font-bold text-[var(--wt-teal)]">{summary.ai_referrals ?? 0}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">AI & Search Crawlers</p>
          <p className="mt-1 font-heading text-2xl font-bold">{(summary.ai_crawlers ?? 0) + (summary.search_crawlers ?? 0)}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">Avg Engaged Time</p>
          <p className="mt-1 font-heading text-2xl font-bold">{summary.avg_duration_seconds ?? 0}s</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">{view} — Category Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryPerf}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(14,124,123,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0E7C7B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">Recent Visits & Sources</h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--wt-line)] text-xs">
            {(recentVisits.length ? recentVisits : sources).slice(0, 12).map((item, i) => (
              <div key={i} className="py-2 flex items-center justify-between gap-2">
                <span className="truncate font-medium">{item.path || item.source || '/'}</span>
                <span className="text-[var(--wt-muted)] shrink-0">{item.source_type || item.count || 'direct'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
