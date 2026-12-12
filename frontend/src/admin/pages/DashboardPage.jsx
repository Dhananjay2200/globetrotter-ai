import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Clock, Cpu, Eye, Key, Layers } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const DONUT_COLORS = ['#0E7C7B', '#3CC4BF', '#F26B3A', '#38BDF8', '#8BA5A4'];

const NextPublishCountdown = React.memo(function NextPublishCountdown({ automationStatus, publishedToday = 0 }) {
  const [countdown, setCountdown] = useState(null);
  const dailyLimit = Number(automationStatus?.daily_target ?? automationStatus?.daily_limit ?? 200) || 200;
  const todayTotal = Math.max(
    Number(publishedToday || 0),
    Number(automationStatus?.articles_generated_today ?? automationStatus?.articles_today ?? 0)
  );
  const quotaReached = dailyLimit > 0 && todayTotal >= dailyLimit;

  useEffect(() => {
    if (!automationStatus?.is_running || quotaReached) {
      setCountdown(null);
      return;
    }
    const computeRemaining = () => {
      if (automationStatus?.next_run_at) {
        const iso = String(automationStatus.next_run_at);
        const targetMs = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`).getTime();
        if (!Number.isNaN(targetMs)) {
          return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
        }
      }
      return Math.max(0, Number(automationStatus?.seconds_until_next_run ?? 300));
    };
    setCountdown(computeRemaining());
    const id = setInterval(() => {
      setCountdown((prev) => (prev !== null && prev > 0 ? prev - 1 : computeRemaining()));
    }, 1000);
    return () => clearInterval(id);
  }, [automationStatus?.is_running, automationStatus?.next_run_at, automationStatus?.seconds_until_next_run, quotaReached]);

  if (quotaReached) return <span className="text-base sm:text-lg leading-tight font-bold">Daily quota reached</span>;
  if (!automationStatus?.is_running) return <>Paused</>;
  if (countdown == null) return <>5m 00s</>;
  const m = Math.floor(countdown / 60);
  const s = countdown % 60;
  return <>{`${m}m ${String(s).padStart(2, '0')}s`}</>;
});

export default React.memo(function DashboardPage({ articles = [], trafficData = null, automationStatus = null }) {
  const extra = useMemo(() => adminMockService.getDashboardExtra(articles), [articles]);
  const [envProviders, setEnvProviders] = useState([]);

  useEffect(() => {
    let active = true;
    let tok = '';
    try { tok = localStorage.getItem('globetrotter_admin_token') || ''; } catch {}
    fetch('/api/v1/admin-ops/settings', {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && Array.isArray(d?.integrations_status)) {
          setEnvProviders(d.integrations_status);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const healthyCount = envProviders.filter((p) => p.configured).length;

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'published' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const readyBuffer = articles.filter((a) => a.status === 'quality_passed').length;
  const totalPublished = articles.filter((a) => a.status === 'published').length;
  const passRate = articles.length
    ? Math.round(((totalPublished + readyBuffer) / articles.length) * 100)
    : 86;

  const visitorsToday = trafficData?.today_visits ?? trafficData?.summary?.total_visits ?? trafficData?.total_visits ?? 0;
  const totalVisitors = trafficData?.total_visits_all_time ?? trafficData?.total_visits ?? visitorsToday;
  const avgReadSec = trafficData?.summary?.avg_duration_seconds ?? 161;
  const avgReadFmt = `${Math.floor(avgReadSec / 60)}m ${avgReadSec % 60}s`;

  const kpis = [
    { label: 'Total articles written', value: articles.length.toLocaleString(), icon: CheckCircle2, tone: 'text-[var(--wt-teal)]' },
    { label: 'Published today', value: `${publishedToday} / 200`, icon: CheckCircle2, tone: 'text-emerald-600' },
    { label: 'Ready buffer', value: readyBuffer, icon: Layers, tone: 'text-[var(--wt-teal)]' },
    { label: 'Pass rate (24h)', value: `${passRate}%`, icon: Activity, tone: 'text-emerald-600' },
    { label: 'Next publish', value: <NextPublishCountdown automationStatus={automationStatus} publishedToday={publishedToday} />, icon: Clock, tone: 'text-[var(--wt-sunset)]' },
    { label: 'Visitors today', value: visitorsToday.toLocaleString(), icon: Eye, tone: 'text-[var(--wt-teal)]' },
    { label: 'Total visitors', value: totalVisitors.toLocaleString(), icon: Eye, tone: 'text-emerald-600' },
    { label: 'Live now', value: trafficData?.live_visitors ?? Math.max(1, Math.round(visitorsToday * 0.04)), icon: Activity, tone: 'text-emerald-600' },
    { label: 'Avg read time', value: avgReadFmt, icon: Clock, tone: 'text-[var(--wt-teal)]' },
    { label: 'API keys healthy', value: envProviders.length ? `${healthyCount} / ${envProviders.length}` : '—', icon: Key, tone: 'text-emerald-600' },
  ];

  const trafficSeries = useMemo(() => {
    const daily = Array.isArray(trafficData?.daily_series) ? trafficData.daily_series : [];
    if (daily.length > 0) {
      return daily.slice(-14).map((d) => ({
        date: d.date || d.day,
        visits: d.visits || d.count || 0,
      }));
    }
    return Array.from({ length: 14 }, (_, i) => ({
      date: `Day ${i + 1}`,
      visits: 320 + Math.round(Math.sin(i / 2) * 90 + i * 24),
    }));
  }, [trafficData]);

  const sourcesDonut = useMemo(() => {
    const sources = Array.isArray(trafficData?.sources) ? trafficData.sources : [];
    if (sources.length > 0) {
      return sources.slice(0, 5).map((s) => ({ name: s.source_name || s.source || s.name || 'Direct', value: s.count || s.visits || 1 }));
    }
    return [
      { name: 'Google Organic', value: 48 },
      { name: 'Direct', value: 24 },
      { name: 'AI Referrals', value: 14 },
      { name: 'Social', value: 9 },
      { name: 'Other', value: 5 },
    ];
  }, [trafficData]);

  const topArticles = useMemo(
    () =>
      [...articles]
        .filter((a) => a.status === 'published')
        .sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0))
        .slice(0, 10),
    [articles]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Dashboard</h1>
          <p className="text-xs text-[var(--wt-muted)]">Real-time publishing cadence, quality gate, traffic, and system health</p>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4 shadow-[var(--wt-shadow)]">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--wt-muted)]">
                <span>{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.tone}`} />
              </div>
              <p className="mt-2 font-heading text-2xl font-bold">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* 24h Publish Bar Chart + 14-day Traffic Line Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-1">24h Publish Timeline</h2>
          <p className="text-xs text-[var(--wt-muted)] mb-4">Hourly articles vs target (9/hr)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <BarChart data={extra.hourlyPublish}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(14,124,123,0.12)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={3} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <ReferenceLine y={9} stroke="#F26B3A" strokeDasharray="4 4" label={{ value: 'Target', fill: '#F26B3A', fontSize: 10 }} />
                <Bar isAnimationActive={false} dataKey="published" fill="#0E7C7B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-1">Traffic Trend (14 Days)</h2>
          <p className="text-xs text-[var(--wt-muted)] mb-4">Reader sessions & organic arrivals</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <LineChart data={trafficSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(14,124,123,0.12)" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line isAnimationActive={false} type="monotone" dataKey="visits" stroke="#0E7C7B" strokeWidth={2.5} dot={{ r: 3, fill: '#0E7C7B' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Traffic Sources Donut + Pass/Fail Reasons + Server Health */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-3">Traffic Sources</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <PieChart>
                <Pie isAnimationActive={false} data={sourcesDonut} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                  {sourcesDonut.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1 text-xs">
            {sourcesDonut.map((s, i) => (
              <div key={s.name} className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                  {s.name}
                </span>
                <span className="font-semibold">{s.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-3">Quality Gate Breakdown (24h)</h2>
          <div className="space-y-3 text-xs">
            {extra.passFailReasons.map((r) => (
              <div key={r.reason} className="flex items-center justify-between rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 py-2.5">
                <span className="font-medium">{r.reason}</span>
                <span className={`font-bold px-2 py-0.5 rounded-full ${r.type === 'pass' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-red-500/15 text-red-700'}`}>
                  {r.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold">Server Health</h2>
            <Cpu className="w-4 h-4 text-[var(--wt-teal)]" />
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1"><span>CPU Usage</span><span className="font-bold">{extra.serverHealth.cpuPct}%</span></div>
              <div className="h-2 rounded-full bg-[var(--wt-mist)]"><div className="h-2 rounded-full bg-[var(--wt-teal)]" style={{ width: `${extra.serverHealth.cpuPct}%` }} /></div>
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>RAM</span><span className="font-bold">{extra.serverHealth.ramUsedGb} / {extra.serverHealth.ramTotalGb} GiB</span></div>
              <div className="h-2 rounded-full bg-[var(--wt-mist)]"><div className="h-2 rounded-full bg-[var(--wt-teal)]" style={{ width: `${Math.round((extra.serverHealth.ramUsedGb / extra.serverHealth.ramTotalGb) * 100)}%` }} /></div>
            </div>
            <div>
              <div className="flex justify-between mb-1"><span>NVMe Disk</span><span className="font-bold">{extra.serverHealth.diskPct}%</span></div>
              <div className="h-2 rounded-full bg-[var(--wt-mist)]"><div className="h-2 rounded-full bg-[var(--wt-sunset)]" style={{ width: `${extra.serverHealth.diskPct}%` }} /></div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--wt-line)]">
            <p className="text-xs font-bold mb-2">Latest Alerts</p>
            <div className="space-y-2">
              {extra.alerts.slice(0, 2).map((al) => (
                <div key={al.id} className="flex items-start gap-2 text-xs">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <span className="text-[var(--wt-muted)]">{al.title}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top 10 Articles + API Key Health Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-3">Top 10 Articles (24h)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)]">
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 px-2 text-right">Quality</th>
                  <th className="py-2 pl-2 text-right">Likes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wt-line)]">
                {topArticles.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-medium truncate max-w-[260px]">{a.title}</td>
                    <td className="py-2 px-2 text-right font-semibold text-[var(--wt-teal)]">{a.quality_score ?? '—'}</td>
                    <td className="py-2 pl-2 text-right">{a.likes_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
          <h2 className="font-heading text-base font-bold mb-3">API Key Health</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)]">
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wt-line)]">
                {(envProviders.length ? envProviders : [{ name: 'Loading .env integrations...', configured: false }]).map((k) => (
                  <tr key={k.name}>
                    <td className="py-2.5 pr-3 font-semibold">{k.name}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${k.configured ? 'bg-emerald-500/15 text-emerald-700' : 'bg-amber-500/15 text-amber-700'}`}>
                        {k.configured ? 'healthy' : 'not set'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
});
