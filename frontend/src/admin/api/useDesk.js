import { useCallback, useEffect, useState } from 'react';
import { api, API_BASE } from '../../services/api';

export async function desk(path, options = {}) {
  const token = api.getStoredToken();
  const response = await fetch(API_BASE + '/travel/admin/' + path, {
    ...options, cache: 'no-store',
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Unable to load the travel desk.');
  return body;
}

export function useDesk(path, interval = 0) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async signal => {
    try {
      const result = await desk(path, { signal });
      if (!signal?.aborted) { setData(result); setError(''); }
    } catch (err) { if (!signal?.aborted) setError(err.message); }
  }, [path]);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    const load = () => refresh(controller.signal);
    load();
    const timer = interval && setInterval(() => { if (!document.hidden) load(); }, interval);
    return () => { controller.abort(); clearInterval(timer); };
  }, [interval, refresh]);
  return { data, error, refresh };
}

export async function replaceCover(id) {
  const response = await fetch(API_BASE + '/images/discover/' + id + '?count=1', {
    method: 'POST', headers: { Authorization: 'Bearer ' + api.getStoredToken() },
  });
  if (!response.ok) throw new Error('Cover search failed (' + response.status + ').');
  const rows = await response.json();
  return Array.isArray(rows) && rows.length > 0;
}
