import React, { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, Clock, Layers, Plus, RefreshCw, Repeat, Star, Trash2 } from 'lucide-react';
import { desk, useDesk } from '../api/useDesk';

export default function CategoriesPage({readOnly}) {
  const {data, error, refresh} = useDesk('categories', 30000);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const cats = draft ?? data?.rows ?? [];
  const [newName, setNewName] = useState('');
  const [mergeSource, setMergeSource] = useState('');
  const [mergeTarget, setMergeTarget] = useState('');
  const [notice, setNotice] = useState('');

  const cycles = data?.rows?.length ? Math.ceil(data.target / data.rows.length) : 0;
  const completed = cycles ? Math.min(...data.rows.map(c => c.today >= c.target ? cycles : c.today)) : 0;
  const persist = setDraft;
  async function save() {
    setBusy(true);
    try {
      const items = cats.map(c => ({...c, subtopics: (c.themes ?? (c.subtopics || []).join(',')).split(',').map(t=>t.trim()).filter(Boolean)}));
      const updated = await desk('categories', {method:'PUT',body:JSON.stringify(items)});
      setDraft(updated.rows);
      await refresh();
      setDraft(null);
      setNotice('Rotation saved. Existing articles keep their category.');
    } catch(err) { setNotice(err.message); }
    finally { setBusy(false); }
  }

  const notify = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const next = [
      ...cats,
      {
        id: `cat-${Date.now()}`,
        name: newName.trim(),
        slug: newName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        parent: '',
        isDefault: false,
        showInMenu: true,
        subtopics: [],
        seoIntro: `Travel guides and practical tips for ${newName.trim()}.`,
        order: cats.length,
      },
    ];
    persist(next);
    setNewName('');
    notify('Category added.');
  };

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= cats.length) return;
    const copy = [...cats];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    persist(copy.map((c, i) => ({ ...c, order: i })));
  };

  const handleDelete = (id) => {
    if (cats.length <= 1) return;
    const target = cats.find((c) => c.id !== id);
    if (!window.confirm(`Remove this category from future rotation? Existing articles will stay unchanged.`)) return;
    persist(cats.filter((c) => c.id !== id));
    notify(`Removed from draft rotation. Save to apply.`);
  };

  const handleMerge = (e) => {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) return;
    const themes = c => (c.themes ?? (c.subtopics || []).join(',')).split(',').map(t=>t.trim()).filter(Boolean);
    const source = cats.find(c=>c.id===mergeSource);
    persist(cats.filter(c=>c.id!==mergeSource).map(c=>c.id===mergeTarget ?
      {...c,themes:[...new Set([...themes(c),...themes(source)])].join(', ')} : c));
    setMergeSource('');
    setMergeTarget('');
    notify('Rotation updated in draft. Published guides stay unchanged.');
  };

  const totalAllTime = (data?.rows || []).reduce((sum, r) => sum + Number(r.total || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Category and Tag</h1>
          <p className="text-xs text-[var(--wg-muted)]">
            Each full round covers all {data?.rows?.length ?? '...'} categories once. Daily targets split evenly at midnight IST.
          </p>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {!readOnly && (
            <button
              type="button"
              aria-expanded={editing}
              aria-controls="category-editor"
              onClick={() => setEditing((v) => !v)}
              className="rounded-xl bg-[#0E7C7B] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              {editing ? 'Hide editor' : 'Add or edit categories'}
            </button>
          )}
          <button
            type="button"
            onClick={() => refresh()}
            className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[#0E7C7B]"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#0E7C7B]" /> Refresh
          </button>
        </div>
      </div>

      <h2 className="font-display text-base font-bold">Publishing tracker</h2>

      {data?.rows?.length > 0 && <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="wg-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
              <span>Current Cycle</span>
              <Repeat className="w-4 h-4 text-[#0E7C7B]" />
            </div>
            <p className="font-display text-2xl font-bold">{completed} / {cycles}</p>
            <p className="text-[11px] text-[var(--wg-muted)]">Completed today: {completed}</p>
          </div>

          <div className="wg-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
              <span>Published / Target</span>
              <CheckCircle2 className="w-4 h-4 text-[#3CC4BF]" />
            </div>
            <p className="font-display text-2xl font-bold">{data.publishedToday} / {data.target}</p>
            <p className="text-[11px] text-[var(--wg-muted)]">Today (IST) across {data.rows.length} categories</p>
          </div>

          <div className="wg-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
              <span>Next category</span>
              <Clock className="w-4 h-4 text-[#0E7C7B]" />
            </div>
            <p className="font-display text-xl font-bold truncate">{data.next?.name || 'Quota Reached'}</p>
            <p className="text-[11px] text-[var(--wg-muted)] truncate">{data.next?.nextSubtopic || 'Next scheduled category'}</p>
          </div>

          <div className="wg-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-[var(--wg-muted)]">
              <span>All-Time Published</span>
              <Layers className="w-4 h-4 text-[#3CC4BF]" />
            </div>
            <p className="font-display text-2xl font-bold">{totalAllTime.toLocaleString()}</p>
            <p className="text-[11px] text-[var(--wg-muted)]">Total published guides</p>
          </div>
        </div>
        <div className="wg-surface p-4 grid md:grid-cols-2 gap-x-8 gap-y-4">
          {data.rows.map((row, idx) => {
            const isNext = data.next?.name === row.name && row.today < row.target;
            return <div key={row.id}>
              <div className="flex justify-between items-center gap-3 mb-2 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[var(--wt-muted)]">{String(idx + 1).padStart(2, '0')}</span>
                  <strong className="truncate">{row.name}</strong>
                  {isNext && <span className="px-1.5 py-0.5 rounded bg-[#0E7C7B]/20 text-[#3CC4BF] font-semibold">Next</span>}
                </span>
                <span className="shrink-0 tabular-nums">
                  {row.today} / {row.target} today · <span className="text-[var(--wt-muted)]">{row.total ?? 0} total</span>
                </span>
              </div>
              <div className="rounded-full h-1.5 bg-[var(--wt-page)] overflow-hidden">
                <div className="bg-[#0E7C7B] h-full transition-all" style={{width: Math.min(100,100*row.today/Math.max(1,row.target))+'%'}} />
              </div>
            </div>;
          })}
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
      <div id="category-editor" hidden={!editing} className="space-y-4">
      <div className="flex flex-wrap gap-4 items-center text-sm">
        <button className="rounded-xl bg-[#0E7C7B] text-white px-4 py-2 disabled:opacity-50" hidden={readOnly} onClick={save} disabled={!draft || busy}>{busy ? 'Saving...' : 'Save rotation'}</button>
        {data && <span>Today {data.publishedToday} / {data.target} &middot; Next {data.next.name} {data.next.nextSubtopic}</span>}
      </div>
      <fieldset disabled={readOnly || busy || !data} className="min-w-0 space-y-5">
      {notice && (
        <div className="rounded-[14px] border border-[var(--wt-teal)]/30 bg-[var(--wt-mist)]/50 px-4 py-2.5 text-xs font-semibold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form onSubmit={handleAdd} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4 flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name…"
            className="h-10 flex-1 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3 text-xs outline-none focus:border-[var(--wt-teal)]"
          />
          <button type="submit" className="h-10 rounded-xl bg-[var(--wt-teal)] px-4 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Add
          </button>
        </form>

        <form onSubmit={handleMerge} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4 flex flex-wrap gap-2">
          <select value={mergeSource} onChange={(e) => setMergeSource(e.target.value)} className="h-10 flex-1 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-2 text-xs">
            <option value="">Merge from…</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)} className="h-10 flex-1 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-2 text-xs">
            <option value="">Into…</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <button type="submit" className="h-10 rounded-xl bg-[var(--wt-sunset)] px-4 text-xs font-semibold text-white cursor-pointer">
            Merge
          </button>
        </form>
      </div>

      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)] bg-[var(--wt-page)]/60">
              <th className="p-3">Order</th>
              <th className="p-3">Name & SEO Intro</th>
              <th className="p-3">Menu</th>
              <th className="p-3">Today / target</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wt-line)]">
            {cats.map((c, idx) => (
              <tr key={c.id}>
                <td className="p-3">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => move(idx, -1)} aria-label="Move up" className="p-1 rounded hover:bg-[var(--wt-mist)]/50 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => move(idx, 1)} aria-label="Move down" className="p-1 rounded hover:bg-[var(--wt-mist)]/50 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                  </div>
                </td>
                <td className="p-3 space-y-1">
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))}
                    className="font-semibold bg-transparent border-b border-transparent focus:border-[var(--wt-teal)] outline-none w-full"
                  />
                  <input
                    type="text"
                    value={c.seoIntro || ''}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, seoIntro: e.target.value } : x)))}
                    className="text-[11px] text-[var(--wt-muted)] bg-transparent w-full outline-none"
                  />
                  <input aria-label={'Subcategories for '+c.name} className="w-full border rounded-lg p-2 bg-transparent" placeholder="Travel themes separated by commas"
                    value={c.themes ?? (c.subtopics || []).join(', ')}
                    onChange={e=>persist(cats.map(x=>x.id===c.id ? {...x,themes:e.target.value}:x))}/>
                  {c.nextSubtopic && <div>Next theme ? {c.nextSubtopic}</div>}
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={c.showInMenu}
                    onChange={(e) => persist(cats.map((x) => (x.id === c.id ? { ...x, showInMenu: e.target.checked } : x)))}
                  />
                </td>
                <td className="p-3">
                  {c.today ?? 0} / {c.target ?? '-'}
                  <div>{c.total ?? 0} all time</div>
                </td>
                <td className="p-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => persist(cats.map((x) => ({ ...x, isDefault: x.id === c.id })))}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        c.isDefault ? 'bg-[var(--wt-teal)] text-white' : 'border border-[var(--wt-line)]'
                      }`}
                    >
                      <Star className="w-3 h-3" /> {c.isDefault ? 'Default' : 'Set default'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      aria-label="Delete category"
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </fieldset>
      </div>
    </div>
  );
}
