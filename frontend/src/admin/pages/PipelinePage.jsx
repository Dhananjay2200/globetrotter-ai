import React from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { useDesk } from '../api/useDesk';

export default function PipelinePage({automationStatus, jobs = [], onToggleAutopilot, onTriggerSingle, toggling}) {
  const {data, error, refresh} = useDesk('metrics', 30000);
  const isRunning = Boolean(automationStatus?.is_running);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Pipeline</h1>
          <p className="text-xs text-[var(--wt-muted)]">Automation, publishing and duplicate records</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTriggerSingle}
            className="h-10 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--wt-teal)]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--wt-teal)]" /> Trigger 1 Run
          </button>
          <button
            type="button"
            disabled={toggling}
            onClick={onToggleAutopilot}
            className={`h-10 rounded-[14px] px-4 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              isRunning ? 'bg-amber-600' : 'bg-[var(--wt-teal)]'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Engine' : 'Resume Engine'}
          </button>
        </div>
      </div>

      <button onClick={()=>refresh()} className="underline text-sm">Refresh activity</button>
      {error && <p role="alert">{error}</p>}
      <div className="rounded-xl border border-[var(--wt-line)] p-4">
        <h2>Schedule ? {isRunning ? 'Active' : 'Paused'}</h2>
        <p>Daily goal {automationStatus?.daily_target ?? '?'} ? Interval {automationStatus?.interval_seconds ?? '?'} seconds</p>
        {(automationStatus?.recent_logs || []).slice(-5).map((line,i)=><p key={i} className="text-xs break-words">{line}</p>)}
      </div>
      <h2>Duplicate decisions ? last 24 hours</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(data?.blocked || {}).map(([name,count])=><div key={name} className="rounded-xl border border-[var(--wt-line)] p-4 text-sm">{name}<strong className="block text-xl">{count}</strong></div>)}
      </div>
      <h2>Repeated values across saved records</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Object.entries(data?.repeated || {}).map(([name,count])=><div key={name} className="rounded-xl border border-[var(--wt-line)] p-4 text-sm">{name}<strong className="block text-xl">{count}</strong></div>)}
      </div>
      <h2>Recent guides</h2>
      <div className="divide-y divide-[var(--wt-line)]">{data?.recent.map(item=><div key={item.id} className="flex justify-between gap-3 text-sm py-3">
        <span>{item.title}</span><span>{item.status} ? {item.score ?? 'Unscored'}</span>
      </div>)}</div>
      <h2>Publishing jobs</h2>
      {jobs.slice(0,10).map(job=><p key={job.id}>#{job.article_id} ? {job.status}</p>)}
    </div>
  );
}
