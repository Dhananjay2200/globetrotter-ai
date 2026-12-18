import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, Clock, FileText, Key, Layers } from 'lucide-react';
import ServerUsage from './ServerUsage';
import GoogleAnalyticsReport from './GoogleAnalyticsReport';
import { desk } from '../api/useDesk';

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

  if (!automationStatus) return <>Unavailable</>;
  if (quotaReached) return <span className="text-base sm:text-lg leading-tight font-bold">Daily quota reached</span>;
  if (!automationStatus?.is_running) return <>Paused</>;
  if (countdown == null) return <>5m 00s</>;
  const m = Math.floor(countdown / 60);
  const s = countdown % 60;
  return <>{`${m}m ${String(s).padStart(2, '0')}s`}</>;
});

export default React.memo(function DashboardPage({ accessRole, metrics, error, articles = [], automationStatus = null }) {
  const extra = metrics ?? { hourlyPublish: [], passFailReasons: [], alerts: [], serverHealth: {} };
  const dailyTarget = Number(metrics?.dailyTarget ?? automationStatus?.daily_target ?? 200) || 200;
  const isOwner = accessRole === 'Owner';

  const [envProviders, setEnvProviders] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const [checking, setChecking] = useState(isOwner);
  const [checkedAt, setCheckedAt] = useState('');
  const [healthError, setHealthError] = useState('');

  useEffect(() => {
    if (!isOwner) {
      setChecking(false);
      return undefined;
    }
    let cancelled = false;
    setChecking(true);
    setHealthError('');
    desk('providers', { method: 'POST' })
      .then((data) => {
        if (cancelled) return;
        setEnvProviders(Array.isArray(data?.providers) ? data.providers : []);
        setCheckedAt(data?.checked_at ? new Date(data.checked_at).toLocaleTimeString() : new Date().toLocaleTimeString());
      })
      .catch(() => {
        if (!cancelled) {
          setEnvProviders([]);
          setCheckedAt('');
          setHealthError('Could not check providers. Refresh to retry.');
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => { cancelled = true; };
  }, [refresh, isOwner]);

  const healthyCount = envProviders.filter((p) => p.status === 'Healthy').length;

  const loadedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'published' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const publishedToday = Math.max(
    Number(metrics?.publishedToday ?? 0),
    Number(automationStatus?.articles_generated_today ?? 0),
    loadedToday
  );
  const readyBuffer = metrics?.readyBuffer ?? articles.filter((a) => a.status === 'quality_passed').length;
  const sc = metrics?.statusCounts;
  const totalForRate = sc ? Object.values(sc).reduce((s, n) => s + Number(n || 0), 0) : articles.length;
  const passedForRate = sc
    ? Number(sc.published || 0) + Number(sc.quality_passed || 0)
    : articles.filter((a) => a.status === 'published' || a.status === 'quality_passed').length;
  const passRate = totalForRate ? `${Math.round((passedForRate / totalForRate) * 100)}%` : '—';
  const totalWritten = Number(metrics?.totalArticles ?? articles.length);

  const kpis = [
    { label: 'Total articles written', value: totalWritten.toLocaleString(), icon: FileText, tone: 'text-[#3CC4BF]' },
    { label: 'Published today', value: `${publishedToday} / ${dailyTarget}`, icon: CheckCircle2, tone: 'text-[#3CC4BF]' },
    { label: 'Ready buffer', value: readyBuffer, icon: Layers, tone: 'text-[#0E7C7B]' },
    { label: 'Pass rate (24h)', value: passRate, icon: Activity, tone: 'text-[#3CC4BF]' },
    { label: 'Next publish', value: <NextPublishCountdown automationStatus={automationStatus} publishedToday={publishedToday} />, icon: Clock, tone: 'text-[#0E7C7B]' },
    { label: 'API checks passed', value: envProviders.length ? `${healthyCount} / ${envProviders.length}` : '—', icon: Key, tone: 'text-[#3CC4BF]' },
  ];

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
      <div>
        <h1 className="font-display text-2xl font-bold">Dashboard</h1>
        <p className="text-xs text-[var(--wg-muted)]">Publishing velocity, quality gate, traffic, and API health</p>
      </div>

      {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[var(--wg-muted)]">
                <span>{kpi.label}</span>
                <Icon className={`w-4 h-4 ${kpi.tone}`} />
              </div>
              <p className="mt-2 font-display text-2xl font-bold">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {isOwner && <ServerUsage />}
      <GoogleAnalyticsReport days={30} compact />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-1">24h Publish Timeline</h2>
          <p className="text-xs text-[var(--wg-muted)] mb-4">Published guides per hour (IST)</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" debounce={150}>
              <BarChart data={extra.hourlyPublish}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(138,145,168,0.16)" />
                <XAxis dataKey="hour" tick={{ fontSize: 10, fill: '#8A91A8' }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: '#8A91A8' }} />
                <Tooltip />
                <ReferenceLine y={dailyTarget / 24} stroke="#3CC4BF" strokeDasharray="4 4" label={{ value: 'Target', fill: '#3CC4BF', fontSize: 10 }} />
                <Bar isAnimationActive={false} dataKey="published" fill="#0E7C7B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
            <h2 className="font-display text-sm font-bold mb-3">Quality Gate Breakdown (24h)</h2>
            <div className="space-y-3 text-xs">
              {!extra.passFailReasons.length && <p className="text-[var(--wg-muted)]">No activity recorded in the last 24 hours.</p>}
              {extra.passFailReasons.map((r) => (
                <div key={r.reason} className="flex items-center justify-between rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3 py-2.5">
                  <span className="font-medium">{r.reason}</span>
                  <span className={`font-bold px-2 py-0.5 rounded-full ${r.type === 'pass' ? 'bg-[#3CC4BF]/20 text-[#3CC4BF]' : 'bg-red-500/20 text-red-400'}`}>
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-2 text-xs">
            <h2 className="font-display text-sm font-bold">Latest Alerts</h2>
            {!extra.alerts.length && <p className="text-[var(--wg-muted)]">No active alerts</p>}
            {extra.alerts.slice(0, 3).map((al) => (
              <div key={al.id} className="flex items-start gap-2 text-[var(--wg-muted)]">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{al.title}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="min-w-0 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <h2 className="font-display text-sm font-bold mb-3">Top 10 Guides</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]">
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 px-2 text-right">Score</th>
                  <th className="py-2 pl-2 text-right">Likes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {topArticles.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-3 font-medium truncate max-w-[260px]">{a.title}</td>
                    <td className="py-2 px-2 text-right font-semibold text-[#0E7C7B]">{a.quality_score ?? '—'}</td>
                    <td className="py-2 pl-2 text-right">{a.likes_count ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="min-w-0 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold">API Key Health</h2>
            {isOwner && (
              <button
                type="button"
                disabled={checking}
                onClick={() => setRefresh((n) => n + 1)}
                className="rounded-lg border border-[var(--wg-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--wg-input-bg)] disabled:opacity-50"
              >
                Refresh
              </button>
            )}
          </div>
          <p role="status" className="my-2 text-xs text-[var(--wg-muted)]">
            {!isOwner ? 'Owner access required to inspect provider keys.' : checking ? 'Checking providers...' : healthError || `Last checked at ${checkedAt}`}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)]">
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pl-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {envProviders.map((k) => (
                  <tr key={k.name}>
                    <td className="py-2.5 pr-3 font-semibold break-all">{k.name}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${k.status === 'Healthy' ? 'bg-[#3CC4BF]/20 text-[#3CC4BF]' : 'bg-amber-500/15 text-amber-400'}`}>
                        {k.status}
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
