/**
 * World Tourist & Admin Command Center - Centralized API Service Layer.
 * Uses VITE_API_URL / VITE_BASE_URL, defaulting cleanly to same-origin ('') in production builds.
 */

const rawBaseUrl =
  import.meta.env.VITE_API_URL ??
  import.meta.env.VITE_BASE_URL ??
  import.meta.env.VITE_API_BASE_URL ??
  '';
const normalizedOrigin = String(rawBaseUrl)
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api(\/v1)?$/i, '');
export const API_BASE = `${normalizedOrigin}/api/v1`;

const LEGACY_TOKEN_KEY = 'globetrotter_admin_token';
const LEGACY_USER_KEY = 'globetrotter_admin_user';
const ADMIN_LOGIN_AT_KEY = 'globetrotter_admin_login_at';
const ADMIN_SESSION_TTL_MS = 15 * 24 * 60 * 60 * 1000;

function clearLegacyAdminStorage() {
  try {
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
    localStorage.removeItem(ADMIN_LOGIN_AT_KEY);
    sessionStorage.removeItem(LEGACY_TOKEN_KEY);
    sessionStorage.removeItem(LEGACY_USER_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function getValidStoredAdminToken() {
  try {
    const token = localStorage.getItem(LEGACY_TOKEN_KEY);
    const loginAt = Number(localStorage.getItem(ADMIN_LOGIN_AT_KEY) || 0);
    if (token && loginAt > 0 && Date.now() - loginAt < ADMIN_SESSION_TTL_MS) {
      return token;
    }
    if (token || loginAt) {
      clearLegacyAdminStorage();
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

let inMemoryAdminToken = getValidStoredAdminToken();

async function fetchJson(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (inMemoryAdminToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${inMemoryAdminToken}`;
  }

  const fetchOpts = {
    credentials: 'include',
    ...options,
    headers,
  };

  const res = await fetch(url, fetchOpts);
  if (!res.ok) {
    const errText = await res.text();
    let errMsg = `Request failed (${res.status})`;
    try {
      const errJson = JSON.parse(errText);
      errMsg = errJson.detail || errMsg;
    } catch {
      errMsg = errText || errMsg;
    }
    const err = new Error(errMsg);
    err.status = res.status;
    err.retryAfter = Number(res.headers.get('Retry-After')) || 0;
    throw err;
  }
  return res.json();
}

export const api = {
  // Public Feed, Post Viewer & Metadata (World Tourist — cache-friendly for 1M users)
  async getFeed(categoryOrOpts = null, country = null, limit = 100, offset = 0) {
    let cat = categoryOrOpts;
    let cntry = country;
    let lim = limit;
    let off = offset;

    if (categoryOrOpts && typeof categoryOrOpts === 'object' && !Array.isArray(categoryOrOpts)) {
      cat = categoryOrOpts.category ?? null;
      cntry = categoryOrOpts.country ?? null;
      lim = categoryOrOpts.limit ?? 100;
      off = categoryOrOpts.offset ?? 0;
    }

    const params = new URLSearchParams();
    if (cat && cat !== 'All') params.append('category', cat);
    if (cntry) params.append('country', cntry);
    params.append('limit', String(lim));
    params.append('offset', String(off));
    return fetchJson(`/publish/feed?${params.toString()}`);
  },

  async getPostBySlug(slug) {
    return fetchJson(`/publish/post/${encodeURIComponent(slug)}`);
  },

  async getMetadata() {
    return fetchJson('/topics/metadata');
  },

  // Publishing & Jobs (Admin Portal)
  async getPublishingJobs() {
    return fetchJson('/publish/jobs?limit=50', { cache: 'no-store' });
  },

  async publishArticle(articleId) {
    return fetchJson(`/publish/${articleId}?force=true`, { method: 'POST', cache: 'no-store' });
  },

  async unpublishArticle(articleId) {
    return fetchJson(`/publish/unpublish/${articleId}`, { method: 'POST', cache: 'no-store' });
  },

  async batchPublish() {
    return fetchJson('/publish/batch/run', { method: 'POST', cache: 'no-store' });
  },

  async publishSelected(articleIds) {
    return fetchJson('/publish/batch/selected', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ article_ids: articleIds, force: true }),
    });
  },

  // Articles & Pipeline
  async getArticles(limit = 500, offset = 0) {
    return fetchJson(`/articles?limit=${limit}&offset=${offset}`, { cache: 'no-store' });
  },

  // Reader Engagement (Likes, Shares, Comments) & Traffic Analytics
  async likeArticle(articleId, action = 'like') {
    return fetchJson(`/engagement/articles/${articleId}/like`, {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ action }),
    });
  },

  async shareArticle(articleId) {
    return fetchJson(`/engagement/articles/${articleId}/share`, {
      method: 'POST',
      cache: 'no-store',
    });
  },

  async getComments(articleId) {
    return fetchJson(`/engagement/articles/${articleId}/comments`, { cache: 'no-store' });
  },

  async postComment(articleId, authorName, content) {
    return fetchJson(`/engagement/articles/${articleId}/comments`, {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ author_name: authorName, content }),
    });
  },

  async getAdminComments(articleId = null) {
    const q = articleId ? `?article_id=${articleId}` : '';
    return fetchJson(`/engagement/admin/comments${q}`, { cache: 'no-store' });
  },

  async setCommentVisibility(commentId, isHidden) {
    return fetchJson(`/engagement/admin/comments/${commentId}/visibility`, {
      method: 'PATCH',
      cache: 'no-store',
      body: JSON.stringify({ is_hidden: Boolean(isHidden) }),
    });
  },

  async deleteComment(commentId) {
    return fetchJson(`/engagement/admin/comments/${commentId}`, {
      method: 'DELETE',
      cache: 'no-store',
    });
  },

  async trackVisit(payload) {
    let timezone = '';
    let session_id = null;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      session_id = sessionStorage.getItem('wt_visit_sid');
      if (!session_id) {
        session_id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem('wt_visit_sid', session_id);
      }
    } catch {}
    return fetchJson('/analytics/track', {
      method: 'POST',
      cache: 'no-store',
      keepalive: Boolean(payload?.is_heartbeat),
      body: JSON.stringify({ timezone, session_id, ...payload }),
    });
  },

  async getTrafficAnalytics(days = 30, limit = 50, startDate = '', endDate = '') {
    const params = new URLSearchParams({ days: String(days), limit: String(limit) });
    if (startDate) params.set('start_date', startDate);
    if (endDate) params.set('end_date', endDate);
    return fetchJson(`/analytics/traffic?${params.toString()}`, { cache: 'no-store' });
  },

  async getArticleDetail(articleId) {
    return fetchJson(`/articles/${articleId}`, { cache: 'no-store' });
  },

  async deleteArticle(articleId) {
    return fetchJson(`/articles/${articleId}`, { method: 'DELETE', cache: 'no-store' });
  },

  // High-Concurrency Cache Management
  async getCacheStats() {
    return fetchJson('/publish/cache/stats', { cache: 'no-store' });
  },

  async flushCache() {
    return fetchJson('/publish/cache/flush', { method: 'POST', cache: 'no-store' });
  },

  async queueGuide(payload) {
    const {id} = await fetchJson('/workflow/jobs', {method:'POST',body:JSON.stringify(payload)});
    for (;;) {
      await new Promise(resolve => setTimeout(resolve, 3000));
      const result = await fetchJson('/workflow/jobs/' + id, {cache:'no-store'});
      if (result.status === 'failed') throw new Error(result.message);
      if (result.is_duplicate) throw new Error('This brief matches an existing guide.');
      if (result.status !== 'running') return result;
    }
  },

  async runWorkflow(payload) {
    return fetchJson('/workflow/run', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify(payload),
    });
  },

  async getWorkflowStages() {
    return fetchJson('/workflow/stages');
  },

  // 24/7 Autonomous Publisher
  async getAutomationStatus() {
    return fetchJson('/automation/status', { cache: 'no-store' });
  },

  async startAutomation(interval_seconds = 300, daily_target = 200) {
    return fetchJson('/automation/start', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ interval_seconds, daily_target }),
    });
  },

  async stopAutomation() {
    return fetchJson('/automation/stop', { method: 'POST', cache: 'no-store' });
  },

  async triggerSingleAutonomousRun() {
    return fetchJson('/automation/trigger-single', { method: 'POST', cache: 'no-store' });
  },

  // System Health
  async getHealth() {
    return fetchJson('/health', { cache: 'no-store' });
  },

  async getAuthLockoutStatus() {
    return fetchJson('/auth/lockout-status', { cache: 'no-store' });
  },

  // Admin Authentication (Persisted for 15 days across reloads; cleared on Logout or 15-day expiry)
  async login(username, password, code = '') {
    clearLegacyAdminStorage();
    const data = await fetchJson('/auth/login', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ username, password, code }),
    });
    if (data.token) {
      inMemoryAdminToken = data.token;
      try {
        localStorage.setItem(LEGACY_TOKEN_KEY, data.token);
        localStorage.setItem(ADMIN_LOGIN_AT_KEY, String(Date.now()));
      } catch {
        // ignore
      }
    }
    return data;
  },

  async verifyAuth() {
    return fetchJson('/auth/verify', { cache: 'no-store' });
  },

  logout() {
    inMemoryAdminToken = null;
    clearLegacyAdminStorage();
    fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    }).catch(() => {});
  },

  getStoredToken() {
    inMemoryAdminToken = getValidStoredAdminToken();
    return inMemoryAdminToken;
  },

  // Public Reader Google Sign-In
  async getGoogleAuthConfig() {
    return fetchJson('/auth/google/config', { cache: 'no-store' });
  },

  async loginReaderWithGoogle(credential) {
    return fetchJson('/auth/google', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ credential }),
    });
  },

  async getReaderSession() {
    return fetchJson('/auth/reader/me', { cache: 'no-store' });
  },

  async logoutReader() {
    const response = await fetch(`${API_BASE}/auth/reader/logout`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!response.ok && response.status !== 401) throw new Error('Logout failed');
  },

  async sendFooterContactMail(email, message = '') {
    return fetchJson('/auth/contact', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ email, message }),
    });
  },
};
