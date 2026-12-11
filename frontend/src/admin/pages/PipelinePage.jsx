import React, { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

const PIPELINE_TABS = [
  { id: 'live', label: 'Live' },
  { id: 'runs', label: 'Runs' },
  { id: 'sources', label: 'Sources' },
  { id: 'matrix', label: 'Topic matrix' },
  { id: 'schedule', label: 'Schedule' },
  { id: 'dedup', label: 'De-dup report' },
];

export default function PipelinePage({
  automationStatus,
  jobs = [],
  onToggleAutopilot,
  onTriggerSingle,
  toggling,
}) {
  const [tab, setTab] = useState('live');
  const [data] = useState(() => adminMockService.getPipelineData());
  const [sources, setSources] = useState(data.sources);
  const [testNotice, setTestNotice] = useState('');

  const isRunning = Boolean(automationStatus?.is_running);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Pipeline</h1>
          <p className="text-xs text-[var(--wt-muted)]">10-stage content engine telemetry, source connectors, topic matrix, and de-duplication</p>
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

      <div className="flex flex-wrap gap-2 border-b border-[var(--wt-line)] pb-3">
        {PIPELINE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-9 rounded-full px-4 text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-[var(--wt-teal)] text-white' : 'bg-[var(--wt-surface)] border border-[var(--wt-line)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {testNotice && (
        <div className="rounded-[14px] border border-[var(--wt-teal)]/30 bg-[var(--wt-mist)]/50 px-4 py-2 text-xs font-semibold">
          {testNotice}
        </div>
      )}

      {tab === 'live' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.live.map((item) => (
            <div key={item.attemptId} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/brand/loader.svg" alt="" className="w-8 h-8" />
                <div>
                  <p className="text-sm font-bold">{item.topic}</p>
                  <p className="text-xs text-[var(--wt-muted)]">{item.stage} · {item.provider}</p>
                </div>
              </div>
              <span className="text-xs font-mono font-semibold text-[var(--wt-teal)]">{item.elapsedSec}s</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'runs' && (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)]">
                <th className="p-3">Run ID</th>
                <th className="p-3">Stage</th>
                <th className="p-3">Model</th>
                <th className="p-3">Tokens (In/Out)</th>
                <th className="p-3">Latency</th>
                <th className="p-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wt-line)]">
              {data.runs.map((r) => (
                <tr key={r.id}>
                  <td className="p-3 font-mono">{r.id}</td>
                  <td className="p-3 font-semibold">{r.stage}</td>
                  <td className="p-3">{r.model}</td>
                  <td className="p-3">{r.tokensIn} / {r.tokensOut}</td>
                  <td className="p-3">{r.latencyMs} ms</td>
                  <td className="p-3"><span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-700 font-semibold">{r.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'sources' && (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] divide-y divide-[var(--wt-line)]">
          {sources.map((s) => (
            <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-sm">{s.name}</p>
                <p className="text-[var(--wt-muted)]">{s.type} · {s.lastStatus}</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setTestNotice(`Tested "${s.name}": ${s.lastStatus}`)}
                  className="rounded-xl border border-[var(--wt-line)] px-3 py-1.5 font-semibold cursor-pointer hover:border-[var(--wt-teal)]"
                >
                  Test now
                </button>
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={() => setSources(sources.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'matrix' && (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)]">
                <th className="p-3">Evergreen Angle</th>
                <th className="p-3 text-right">Open Keys</th>
                <th className="p-3 text-right">Used Keys</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--wt-line)]">
              {data.topicMatrix.map((m) => (
                <tr key={m.angle}>
                  <td className="p-3 font-semibold">{m.angle}</td>
                  <td className="p-3 text-right text-[var(--wt-teal)] font-bold">{m.open}</td>
                  <td className="p-3 text-right">{m.used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'schedule' && (
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-sm">Cadence: Every 5 min (300s interval)</p>
            <span className="text-[var(--wt-muted)]">Recent Publishing Jobs ({jobs.length})</span>
          </div>
          <div className="divide-y divide-[var(--wt-line)]">
            {jobs.slice(0, 10).map((j) => (
              <div key={j.id} className="py-2 flex items-center justify-between">
                <span>Article #{j.article_id} · {j.idempotency_key?.slice(0, 12)}</span>
                <span className="font-semibold text-[var(--wt-teal)]">{j.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'dedup' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: 'L1 Source Dropped', value: data.dedupReport.l1Dropped },
            { label: 'L2 Story Dropped', value: data.dedupReport.l2Dropped },
            { label: 'L3 Rewritten', value: data.dedupReport.l3Rewritten },
            { label: 'L4 Slug Fixed', value: data.dedupReport.l4SlugFixed },
            { label: 'Published Near-Dupes', value: data.dedupReport.publishedPairsAboveThreshold },
          ].map((stat) => (
            <div key={stat.label} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4">
              <p className="text-xs text-[var(--wt-muted)]">{stat.label}</p>
              <p className="mt-1 font-heading text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
