import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { desk } from '../api/useDesk';
import DedupReport from './DedupReport';
import MediaPage from './MediaPage';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'runs', label: 'Runs' },
  { id: 'sources', label: 'Sources' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'dedup', label: 'De-dup report' },
];

export default function PipelinePage({
  data,
  error,
  refresh,
  automationStatus,
  jobs = [],
  onToggleAutopilot,
  onTriggerSingle,
  toggling,
}) {
  const [tab, setTab] = useState('live');
  const [busy, setBusy] = useState(false);
  const [providers, setProviders] = useState([]);
  const [notice, setNotice] = useState('');
  const isRunning = Boolean(automationStatus?.is_running);

  const run = async (task) => {
    setBusy(true);
    setNotice('');
    try {
      const msg = await task?.();
      if (typeof msg === 'string') setNotice(msg);
    } catch (err) {
      setNotice('Failed: ' + (err?.message || 'Request failed'));
    } finally {
      setBusy(false);
    }
  };

  const checkProviders = async () => {
    setProviders([]);
    const res = await desk('providers', { method: 'POST' });
    setProviders(res?.providers || (Array.isArray(res) ? res : []));
    return 'Checked ' + new Date().toLocaleTimeString();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Pipeline</h1>
          <p className="text-xs text-[var(--wt-muted)]">
            Automation scheduler, saved guides, live provider checks, and duplicate audit
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy || toggling}
            onClick={() => run(onTriggerSingle)}
            className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C7B] disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0E7C7B]" /> Trigger 1 Run
          </button>
          <button
            type="button"
            disabled={toggling || busy}
            onClick={() => run(onToggleAutopilot)}
            className={`h-10 rounded-[12px] px-4 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              isRunning ? 'bg-amber-500 text-[#0C171F]' : 'bg-[#0E7C7B] text-white'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Engine' : 'Resume Engine'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--wg-border)] pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-[12px] px-4 text-xs font-semibold cursor-pointer ${
              tab === t.id
                ? 'bg-[#0E7C7B] text-white'
                : 'bg-[var(--wg-surface)] border border-[var(--wg-border)]'
            }`}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => refresh?.()}
          className="ml-auto text-xs underline text-[var(--wt-muted)] cursor-pointer"
        >
          Refresh activity
        </button>
      </div>

      {error && <p role="alert" className="text-xs text-rose-500">{error}</p>}
      {(busy || notice) && (
        <p role="status" className="text-xs text-[var(--wt-muted)]">
          {busy ? 'Waiting for server...' : notice}
        </p>
      )}

      {(tab === 'live' || tab === 'schedule') && (
        <div className="space-y-4 text-sm">
          <div className="wg-surface p-5 space-y-2">
            <h2 className="font-bold">
              Scheduler: {automationStatus ? (isRunning ? 'Running' : 'Paused') : 'Unavailable'}
            </h2>
            <p>
              Today: {automationStatus?.articles_generated_today ?? '-'} /{' '}
              {automationStatus?.daily_target ?? '-'}
            </p>
            <p>
              Interval:{' '}
              {automationStatus?.interval_seconds
                ? `${Math.round(automationStatus.interval_seconds / 60)} min`
                : 'Unavailable'}
            </p>
            <p>
              Ready: {data?.readyBuffer ?? 0}
            </p>
            <p>
              Next run:{' '}
              {automationStatus?.next_run_at
                ? new Date(automationStatus.next_run_at).toLocaleString()
                : 'No scheduled time'}
            </p>
            {(automationStatus?.recent_logs || []).slice(-5).map((line, i) => (
              <p key={i} className="text-xs text-[var(--wt-muted)] break-words">
                {line}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold text-sm">Duplicate decisions / last 24 hours</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(data?.blocked || {}).map(([name, count]) => (
                <div key={name} className="wg-surface p-4 text-xs">
                  <span className="text-[var(--wt-muted)]">{name}</span>
                  <strong className="block text-xl mt-1">{count}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold text-sm">Repeated values across saved records</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(data?.repeated || {}).map(([name, count]) => (
                <div key={name} className="wg-surface p-4 text-xs">
                  <span className="text-[var(--wt-muted)]">{name}</span>
                  <strong className="block text-xl mt-1">{count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'runs' && (
        <div className="space-y-4 text-sm">
          <div className="wg-surface p-4 space-y-2">
            <h2 className="font-bold">Recent guides</h2>
            {!data?.recent?.length && <p className="text-xs text-[var(--wt-muted)]">No recent guides.</p>}
            <div className="divide-y divide-[var(--wt-line)]">
              {(data?.recent || []).map((item) => (
                <div key={item.id} className="flex justify-between gap-3 py-2.5 text-xs">
                  <span className="truncate">{item.title}</span>
                  <span className="shrink-0 font-semibold">
                    {item.status} / {item.score ?? 'Unscored'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="wg-surface p-4 space-y-2">
            <h2 className="font-bold">Publishing jobs</h2>
            {!jobs.length && <p className="text-xs text-[var(--wt-muted)]">No publishing jobs.</p>}
            <div className="divide-y divide-[var(--wt-line)]">
              {jobs.slice(0, 15).map((job) => (
                <div key={job.id} className="flex justify-between gap-3 py-2 text-xs">
                  <span>Article #{job.article_id}</span>
                  <strong className="uppercase">{job.status}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'sources' && (
        <div className="space-y-3 text-sm">
          <button
            type="button"
            disabled={busy}
            className="rounded-lg bg-[#0E7C7B] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            onClick={() => run(checkProviders)}
          >
            {busy ? 'Checking...' : 'Check live providers'}
          </button>
          {providers.map((p) => (
            <div key={p.name || p.provider} className="wg-surface p-3 flex justify-between gap-3 text-xs">
              <span>{p.name || p.provider}</span>
              <strong>{p.status || (p.ok ? 'OK' : 'Down')}</strong>
            </div>
          ))}
        </div>
      )}

      {tab === 'dedup' && (
        <DedupReport>
          <MediaPage duplicatesOnly />
        </DedupReport>
      )}
    </div>
  );
}
