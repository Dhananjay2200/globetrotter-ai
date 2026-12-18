import { useEffect, useState } from 'react';
import { API_BASE } from '../services/api';

export function useGuideLanguage(enabled = true) {
  const [languages, setLanguages] = useState({});
  const [choice, choose] = useState(() => {
    try { return localStorage.getItem('wt-guide-language') || 'en'; }
    catch { return 'en'; }
  });
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    fetch(API_BASE + '/travel/languages', { signal: ctrl.signal })
      .then(r => r.ok ? r.json() : {})
      .then(data => { if (!ctrl.signal.aborted) setLanguages(data); })
      .catch(() => {});
    return () => ctrl.abort();
  }, [enabled]);
  const language = Object.hasOwn(languages, choice) ? choice : 'en';
  const selector = Object.keys(languages).length > 0 && (
    <label className="inline-flex items-center gap-2 text-sm font-semibold">
      <span className="sr-only">Guide language</span>
      <select className="rounded-xl border border-[var(--wt-line)] p-2 bg-[var(--wt-surface)]"
        value={language} onChange={e => {
          choose(e.target.value);
          try { localStorage.setItem('wt-guide-language', e.target.value); }
          catch { /* Session-only when storage is blocked. */ }
        }}>
        <option value="en">English</option>
        {Object.entries(languages).map(([code,label]) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>
  );
  return { language, selector };
}
