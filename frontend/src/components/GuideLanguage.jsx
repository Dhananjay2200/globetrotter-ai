import TravelSelect from './TravelSelect';
import { Languages } from 'lucide-react';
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
    <TravelSelect label="Guide language" icon={Languages} value={language}
      options={[[ 'en', 'English' ], ...Object.entries(languages)]}
      onChange={next => {
        choose(next);
        try { localStorage.setItem('wt-guide-language', next); }
        catch { /* Session only when storage is blocked. */ }
      }}/>
  );
  return { language, selector };
}
