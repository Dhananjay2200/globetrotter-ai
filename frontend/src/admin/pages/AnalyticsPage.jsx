import {desk} from '../api/useDesk';
import React, { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bot, Download } from 'lucide-react';

const ANALYTICS_VIEWS = [
  'Overview',
  'Search Engines',
  'AI Tools & Bots',
  'Per Article',
  'Per Category',
  'Sources / Referrers',
  'Devices',
  'Countries',
  'Real-time',
];

function formatDurationHuman(sec) {
  const s = Math.max(0, Math.round(Number(sec || 0)));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function GoogleReport() {
  const [data,setData] = useState(null);
  const [status,setStatus] = useState('');
  const [days,setDays] = useState(30);
  async function load() {
    setStatus('Loading...');
    try {setData(await desk('ga4?days=' + days));setStatus('');}
    catch(e){setData(null);setStatus(e.message);}
  }
  return <section className="space-y-4 rounded-xl border border-[var(--wt-line)] p-5">
    <div className="flex flex-wrap items-center gap-3"><h2 className="font-bold mr-auto">Google Analytics 4</h2>
    <select className="bg-transparent" aria-label="GA4 date range" value={days} onChange={e=>{setDays(e.target.value);setData(null);}} disabled={status==='Loading...'}>
      {[7,30,90].map(n=><option key={n} value={n}>Last {n} days</option>)}</select>
    <button onClick={load} className="rounded-lg bg-[var(--wt-teal)] text-white px-3 py-2" disabled={status==='Loading...'}>Load GA4</button></div>
    {status && <p role="status">{status}</p>}
    {data && <><div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {Object.entries({Live:data.liveUsers,Users:data.activeUsers,Sessions:data.sessions,Views:data.screenPageViews}).map(([label,n])=><div key={label}>{label}<strong className="block text-xl">{n}</strong></div>)}
    </div><p>{data.activityError || data.timeZone}</p>
    <div className="overflow-auto max-h-72"><table className="w-full text-sm text-left"><thead><tr><th>Date and time</th><th>Location</th><th>Device</th><th>Views</th></tr></thead>
    <tbody>{data.activity?.map((r,i)=><tr key={i}><td>{r.dateHourMinute?.replace(/(....)(..)(..)(..)(..)/,'$1-$2-$3 $4:$5')}</td>
    <td>{[r.city,r.region,r.country].filter(Boolean).join(', ')}</td><td>{[r.deviceCategory,r.mobileDeviceModel,r.operatingSystem,r.browser].filter(Boolean).join(' ? ')}</td><td>{r.views}</td></tr>)}</tbody></table></div></>}
  </section>;
}

export default function AnalyticsPage({ trafficData = null, articles = [], onDaysChange, onDateRangeChange }) {
  const [view, setView] = useState('Overview');
  const [days, setDays] = useState(30);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const summary = trafficData?.summary || {};
  const recentVisits = Array.isArray(trafficData?.recent_visits)
    ? trafficData.recent_visits
    : Array.isArray(trafficData?.recent_events)
      ? trafficData.recent_events
      : [];
  const bySource = Array.isArray(trafficData?.by_source) ? trafficData.by_source : [];
  const sources = Array.isArray(trafficData?.sources) ? trafficData.sources : [];
  const totalVisits = summary.total_visits ?? trafficData?.total_visits ?? recentVisits.length;
  const searchVisits =
    trafficData?.search_visits ??
    (bySource.length ? bySource : sources)
      .filter((s) => ['search_engine', 'search_crawler'].includes((s.source_type || '').toLowerCase()))
      .reduce((sum, s) => sum + (s.count || 0), 0);
  const aiReferrals =
    summary.ai_referrals ??
    (bySource.length ? bySource : sources)
      .filter((s) => (s.source_type || '').toLowerCase() === 'ai_search')
      .reduce((sum, s) => sum + (s.count || 0), 0);
  const aiCrawlers =
    summary.ai_crawlers ??
    (bySource.length ? bySource : sources)
      .filter((s) => (s.source_type || '').toLowerCase() === 'ai_crawler')
      .reduce((sum, s) => sum + (s.count || 0), 0);
  const avgDurationSec = summary.avg_duration_seconds ?? 0;

  const aiSources = useMemo(() => {
    const list = bySource.length ? bySource : sources;
    return list.filter(
      (s) =>
        ['ai_search', 'ai_crawler'].includes((s.source_type || '').toLowerCase()) ||
        /chatgpt|openai|perplexity|gemini|claude|copilot|gptbot|anthropic/i.test(s.source_name || s.source || '')
    );
  }, [bySource, sources]);

  const categoryPerf = useMemo(() => {
    const map = {};
    articles.forEach((a) => {
      const cat = a.category || 'Travel';
      map[cat] = (map[cat] || 0) + 1;
    });
    return Object.entries(map).map(([name, count]) => ({ name: name.slice(0, 18), count })).slice(0, 8);
  }, [articles]);

  const activeChartData = useMemo(() => {
    const countMap = (items, getter) => {
      const m = {};
      items.forEach((it) => {
        const k = String(getter(it) || 'Unknown').trim() || 'Unknown';
        m[k] = (m[k] || 0) + 1;
      });
      return Object.entries(m)
        .map(([name, count]) => ({ name: name.slice(0, 18), count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8);
    };
    const srcList = bySource.length ? bySource : sources;
    switch (view) {
      case 'Search Engines':
        return srcList
          .filter((s) => ['search_engine', 'search_crawler'].includes((s.source_type || '').toLowerCase()) || /google|bing|duckduckgo|yahoo|brave/i.test(s.source_name || ''))
          .slice(0, 8)
          .map((s) => ({ name: (s.source_name || 'Search').slice(0, 18), count: s.count ?? 0 }));
      case 'AI Tools & Bots':
        return aiSources.slice(0, 8).map((s) => ({ name: (s.source_name || 'AI').slice(0, 18), count: s.count ?? 0 }));
      case 'Per Article':
        return countMap(recentVisits.filter((r) => r.article_slug || (r.path || '').includes('/blog')), (r) => r.article_slug || r.path);
      case 'Sources / Referrers':
        return srcList.slice(0, 8).map((s) => ({ name: (s.source_name || 'Direct').slice(0, 18), count: s.count ?? 0 }));
      case 'Devices':
        return countMap(recentVisits, (r) => r.device_name || 'Desktop');
      case 'Countries':
        return countMap(recentVisits, (r) => r.location || 'India');
      case 'Real-time':
        return countMap(recentVisits.slice(0, 20), (r) => r.source_name || 'Direct');
      default:
        return categoryPerf;
    }
  }, [view, bySource, sources, aiSources, recentVisits, categoryPerf]);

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
      <GoogleReport/>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Analytics &amp; AI Tracking</h1>
          <p className="text-xs text-[var(--wt-muted)]">Traffic telemetry, AI tool referrals, bot fetches, reading time, devices, countries, and CSV export</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--wt-muted)] font-semibold">From</span>
            <input
              type="date"
              aria-label="Analytics from date"
              value={fromDate}
              onChange={(e) => {
                const v = e.target.value;
                setFromDate(v);
                onDateRangeChange?.(v, toDate);
              }}
              className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] px-2.5 text-xs font-semibold"
            />
            <span className="text-[var(--wt-muted)] font-semibold">To</span>
            <input
              type="date"
              aria-label="Analytics to date"
              value={toDate}
              onChange={(e) => {
                const v = e.target.value;
                setToDate(v);
                onDateRangeChange?.(fromDate, v);
              }}
              className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] px-2.5 text-xs font-semibold"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  onDateRangeChange?.('', '');
                }}
                className="h-10 px-3 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] text-xs font-semibold cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
          <select
            value={days}
            onChange={(e) => {
              const next = Number(e.target.value);
              setDays(next);
              setFromDate('');
              setToDate('');
              onDaysChange?.(next);
            }}
            className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-surface)] px-3 text-xs font-semibold"
          >
            <option value={1}>Today / 24h</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 1 year</option>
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
          <p className="text-xs text-[var(--wt-muted)]">Total Visits</p>
          <p className="mt-1 font-heading text-2xl font-bold">{totalVisits}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">Search Engines (Google/Bing)</p>
          <p className="mt-1 font-heading text-2xl font-bold text-[var(--wt-teal)]">{searchVisits}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">AI Referrals &amp; Bots</p>
          <p className="mt-1 font-heading text-2xl font-bold">{aiReferrals + aiCrawlers}</p>
        </div>
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
          <p className="text-xs text-[var(--wt-muted)]">Avg Engaged Time</p>
          <p className="mt-1 font-heading text-2xl font-bold">{formatDurationHuman(avgDurationSec)}</p>
        </div>
      </div>

      {/* AI Tools & Bot Fetch Breakdown */}
      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
        <h2 className="font-heading text-base font-bold mb-3 inline-flex items-center gap-2">
          <Bot className="w-4 h-4 text-[var(--wt-teal)]" /> AI Tools &amp; Bot Fetches
        </h2>
        {aiSources.length === 0 && bySource.length === 0 ? (
          <p className="text-xs text-[var(--wt-muted)]">No AI or referral traffic recorded yet.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(aiSources.length > 0 ? aiSources : bySource).slice(0, 8).map((s, idx) => (
              <div key={idx} className="rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)]/60 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold truncate">{s.source_name || s.source || 'Direct'}</p>
                  <p className="text-[10px] text-[var(--wt-muted)]">{s.source_type || 'visit'}</p>
                </div>
                <span className="font-mono font-bold text-[var(--wt-teal)]">{s.count ?? 0}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">{view} Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(14,124,123,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--wt-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--wt-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--wt-surface)',
                    borderColor: 'var(--wt-line)',
                    color: 'var(--wt-ink)',
                  }}
                />
                <Bar isAnimationActive={false} dataKey="count" fill="#0E7C7B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5">
          <h2 className="font-heading text-base font-bold mb-3">
            Recent Visits &amp; Sources {fromDate || toDate ? `(${fromDate || '...'} to ${toDate || '...'})` : ''} · {recentVisits.length} events
          </h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--wt-line)] text-xs">
            {recentVisits.length === 0 ? (
              <p className="py-6 text-center text-[var(--wt-muted)]">No matching traffic events.</p>
            ) : (
              recentVisits.slice(0, 30).map((item, i) => (
                <div key={i} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.source_name || 'Direct'} · {item.path || '/'}</p>
                    <p className="text-[10px] text-[var(--wt-muted)] truncate">
                      {item.device_name || 'Web'} {item.location ? `· ${item.location}` : ''} {item.duration_seconds ? `· ${item.duration_seconds}s` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wt-page)] text-[var(--wt-muted)] shrink-0">
                    {item.source_type || 'direct'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
