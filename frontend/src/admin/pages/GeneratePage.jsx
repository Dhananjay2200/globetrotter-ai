import React, { useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { api } from '../../services/api';

export default function GeneratePage({ categories = [], onRefresh }) {
  const [brief, setBrief] = useState('');
  const [category, setCategory] = useState(categories[0] || 'Hidden Gems & Unexplored Places');
  const [mode, setMode] = useState('buffer'); // 'publish' | 'buffer' | 'draft'
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!brief.trim()) return;
    setRunning(true);
    setError('');
    setResult(null);
    setProgress(25);

    let timer;
    try {
      timer = setInterval(() => setProgress((p) => Math.min(90, p + 15)), 700);
      const res = await api.queueGuide({
        destination: brief.trim(),
        category,
        mode,
      });
      clearInterval(timer);
      setProgress(100);
      setResult(res);
      onRefresh?.();
    } catch (err) {
      const raw = String(err?.message || '');
      if (raw.includes('504') || raw.toLowerCase().includes('gateway time-out')) {
        setError('Server proxy timed out after 60s (504). The article may still finish generating in the background—check Articles in 30 seconds or increase Nginx proxy_read_timeout.');
      } else if (raw.trim().startsWith('<')) {
        setError('Server returned an unexpected gateway error. Please check backend/Nginx logs.');
      } else {
        setError(raw || 'Generation failed. Check LLM/API logs.');
      }
    } finally {
      clearInterval(timer);
      setRunning(false);
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 50);
    if (!lines.length || running) return;
    setRunning(true);
    setError('');
    setBulkStatus(`Running 0 / ${lines.length} briefs…`);
    let done = 0;
    try {
      for (const line of lines) {
        await api.queueGuide({
          destination: line,
          category,
          mode,
        });
        done += 1;
        setBulkStatus(`Generated ${done} / ${lines.length} briefs…`);
      }
      setBulkStatus(`Completed ${done} / ${lines.length} briefs.`);
      setBulkText('');
      onRefresh?.();
    } catch (err) {
      setError(err?.message || `Bulk generation stopped after ${done} / ${lines.length}.`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading text-2xl font-bold">Generate Article</h1>
        <p className="text-xs text-[var(--wt-muted)]">Write an article from a one-line brief or queue up to 50 briefs in bulk</p>
      </div>

      {/* Single Brief */}
      <form onSubmit={handleGenerate} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 shadow-[var(--wt-shadow)] space-y-4">
        <h2 className="font-heading text-base font-bold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[var(--wt-sunset)]" /> Write an article from one line
        </h2>

        <div>
          <label className="block text-xs font-semibold mb-1.5">One-line brief / destination</label>
          <input
            type="text"
            required
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder="e.g. Rann of Kutch 3-day winter itinerary from Bhuj with tent timings"
            className="h-11 w-full rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-page)] px-4 text-sm outline-none focus:border-[var(--wt-teal)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-11 w-full rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-sm outline-none"
            >
              {(categories.length ? categories : ['Hidden Gems & Unexplored Places']).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Publish mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="h-11 w-full rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-sm outline-none"
            >
              <option value="publish">Publish if quality passes</option>
              <option value="buffer">Add to buffer (Ready)</option>
              <option value="draft">Save as draft</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={running}
          className="h-11 rounded-full bg-[var(--wt-sunset)] px-6 text-sm font-semibold text-white cursor-pointer hover:brightness-105 disabled:opacity-50"
        >
          {running ? 'Generating…' : 'Run Engine'}
        </button>

        {running && (
          <div className="pt-4 flex flex-col items-center gap-3 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-page)] p-6">
            <img src="/brand/loader.svg" alt="" className="w-16 h-16" />
            <div className="w-full max-w-md h-2 rounded-full bg-[var(--wt-mist)] overflow-hidden">
              <div className="h-full bg-[var(--wt-teal)] transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
            <p className="text-xs font-medium text-[var(--wt-muted)]">Running research → write → quality gate → image…</p>
          </div>
        )}

        {error && (
          <p className="text-xs font-semibold text-red-600">{error}</p>
        )}

        {result && (
          <div className="rounded-[14px] border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {result.status} &middot; {result.title || result.article_title || 'Article ready'}
            </p>
            {result.quality_score != null && <p>Quality Gate Score: {result.quality_score}/10</p>}
          </div>
        )}
      </form>

      {/* Bulk Brief */}
      <form onSubmit={handleBulkSubmit} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 shadow-[var(--wt-shadow)] space-y-4">
        <h2 className="font-heading text-base font-bold">Bulk Brief (max 50 lines)</h2>
        <textarea
          rows={5}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          placeholder="Paste one destination/brief per line (up to 50 lines)…"
          className="w-full rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-page)] p-3.5 text-sm outline-none focus:border-[var(--wt-teal)]"
        />
        <div className="flex items-center justify-between gap-3">
          <button
            type="submit"
            className="h-10 rounded-full bg-[var(--wt-teal)] px-5 text-xs font-semibold text-white cursor-pointer"
          >
            Queue Bulk Briefs
          </button>
          {bulkStatus && <span className="text-xs font-semibold text-[var(--wt-teal)]">{bulkStatus}</span>}
        </div>
      </form>
    </div>
  );
}
