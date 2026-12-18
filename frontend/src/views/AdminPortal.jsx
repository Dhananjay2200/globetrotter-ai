import { useDesk } from '../admin/api/useDesk';
import '../admin/desk.css';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import AdminLoginView from '../components/AdminLoginView';
import BrandLoader from '../components/BrandLoader';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
const ArticlesPage = lazy(() => import('../admin/pages/ArticlesPage'));
const GeneratePage = lazy(() => import('../admin/pages/GeneratePage'));
const CategoriesPage = lazy(() => import('../admin/pages/CategoriesPage'));
const MediaPage = lazy(() => import('../admin/pages/MediaPage'));
const PipelinePage = lazy(() => import('../admin/pages/PipelinePage'));
const AnalyticsPage = lazy(() => import('../admin/pages/AnalyticsPage'));
const SourceRequestsPage = lazy(() => import('../admin/pages/SourceRequestsPage'));
const SettingsPage = lazy(() => import('../admin/pages/SettingsPage'));
const UsersPage = lazy(() => import('../admin/pages/UsersPage'));

import { api } from '../services/api';

const ADMIN_THEME_KEY = 'wt_admin_theme';

export default function AdminPortal({ onSelectArticle, onExitToUserPortal }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [account, setAccount] = useState(null);
  const { data: metrics, error: metricsError, refresh: refreshMetrics } = useDesk(isAuthenticated ? 'metrics' : null, 30000);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [adminTheme, setAdminTheme] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_THEME_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [articles, setArticles] = useState([]);
  const [comments, setComments] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [automationStatus, setAutomationStatus] = useState(null);
  const [trafficData, setTrafficData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingAutopilot, setTogglingAutopilot] = useState(false);

  const toggleAdminTheme = () => {
    setAdminTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(ADMIN_THEME_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadAllData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [firstChunk, cmts, jbs, auto, traffic, meta] = await Promise.all([
        api.getArticles(250, 0).catch(() => []),
        api.getAdminComments().catch(() => []),
        api.getPublishingJobs().catch(() => []),
        api.getAutomationStatus().catch(() => null),
        api.getTrafficAnalytics(30, 200).catch(() => null),
        api.getMetadata().catch(() => null),
      ]);
      const firstRows = Array.isArray(firstChunk) ? firstChunk : [];
      setArticles((prev) => {
        if (silent && prev.length > firstRows.length && prev[0]?.id === firstRows[0]?.id) return prev;
        return firstRows;
      });
      setComments(Array.isArray(cmts) ? cmts : cmts?.comments || []);
      setJobs(Array.isArray(jbs) ? jbs : []);
      if (auto) setAutomationStatus(auto);
      if (traffic) setTrafficData(traffic);
      if (Array.isArray(meta?.tourism_categories)) {
        setCategories(meta.tourism_categories);
      }
      if (!silent) setLoading(false);

      // Load remaining article pages in background without blocking UI
      if (!silent && firstRows.length === 250) {
        let all = [...firstRows];
        let offset = 250;
        while (offset < 10000) {
          const chunk = await api.getArticles(500, offset).catch(() => []);
          const rows = Array.isArray(chunk) ? chunk : [];
          if (!rows.length) break;
          all = all.concat(rows);
          offset += rows.length;
          if (rows.length < 500) break;
        }
        if (all.length > firstRows.length) {
          setArticles(all);
        }
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Verify 15-day persistent admin session on mount
  useEffect(() => {
    const checkSession = async () => {
      const token = api.getStoredToken();
      if (!token) {
        api.logout();
        setIsAuthenticated(false);
        setCheckingAuth(false);
        return;
      }
      try {
        setAccount(await api.verifyAuth());
        setIsAuthenticated(true);
        loadAllData();
      } catch {
        api.logout();
        setIsAuthenticated(false);
      } finally {
        setCheckingAuth(false);
      }
    };
    checkSession();
  }, [loadAllData]);

  // Poll lightweight automation status every 20s when tab is visible
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        api.getAutomationStatus().then(setAutomationStatus).catch(() => {});
      }
    }, 20000);
    return () => clearInterval(id);
  }, [isAuthenticated]);

  const publishedToday = useMemo(() => {
    const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    return articles.filter((a) => {
      if (a.status !== 'published' || !a.published_at) return false;
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(a.published_at));
      return d === todayStr;
    }).length;
  }, [articles]);

  const extra = useMemo(() => ({ alerts: articles.filter(a=>['failed','needs_review'].includes(a.status))
    .slice(0,5).map(a=>({id:a.id,title:a.title,message:a.status})) }), [articles]);
  const activities = useMemo(
    () =>
      jobs.slice(0, 8).map((j) => ({
        label: `Article #${j.article_id} · ${j.status}`,
        time: j.updated_at ? new Date(j.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      })),
    [jobs]
  );

  const handleToggleAutopilot = async () => {
    setTogglingAutopilot(true);
    try {
      if (automationStatus?.is_running) {
        await api.stopAutomation();
      } else {
        await api.startAutomation(automationStatus?.interval_seconds ?? 300, automationStatus?.daily_target ?? 200);
      }
      const next = await api.getAutomationStatus().catch(() => null);
      if (next) setAutomationStatus(next);
    } finally {
      setTogglingAutopilot(false);
    }
  };

  const handleTriggerSingle = async () => {
    await api.triggerSingleAutonomousRun().catch(() => {});
    setTimeout(loadAllData, 3000);
  };

  const handlePublishArticle = async (id) => {
    await api.publishArticle(id);
    loadAllData();
  };

  const handleUnpublishArticle = async (id) => {
    await api.unpublishArticle(id);
    loadAllData();
  };

  const handleDeleteArticle = async (id) => {
    await api.deleteArticle(id);
    loadAllData();
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#0C171F] flex items-center justify-center">
        <BrandLoader label="Verifying admin session…" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onLoginSuccess={async () => {
          setAccount(await api.verifyAuth());
          setActiveTab('dashboard');
          setIsAuthenticated(true);
          loadAllData();
        }}
        onCancel={onExitToUserPortal}
      />
    );
  }

  return (
    <AdminShell
      accessRole={account?.role}
      username={account?.username}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      adminTheme={adminTheme}
      onToggleTheme={toggleAdminTheme}
      onExitToPublic={onExitToUserPortal}
      onLogout={() => {
        api.logout();
        setIsAuthenticated(false);
      }}
      publishedToday={metrics?.publishedToday ?? automationStatus?.articles_generated_today ?? publishedToday}
      dailyTarget={metrics?.dailyTarget ?? automationStatus?.daily_target ?? 200}
      alerts={extra.alerts}
      activities={activities}
      articles={articles}
      categories={categories}
      onSelectArticle={onSelectArticle}
    >
      {loading && articles.length === 0 ? (
        <BrandLoader label="Loading World Tourism Admin…" className="py-24" />
      ) : (
        <Suspense fallback={<BrandLoader label="Loading section…" className="py-16" />}>
          {activeTab === 'dashboard' ? (
            <DashboardPage accessRole={account?.role} metrics={metrics} error={metricsError} articles={articles} trafficData={trafficData} automationStatus={automationStatus} />
          ) : activeTab === 'articles' ? (
            <ArticlesPage readOnly={account?.role === "Viewer"}
              articles={articles}
              categories={categories}
              comments={comments}
              statusCounts={metrics?.statusCounts}
              totalLikes={metrics?.totalLikes}
              totalShares={metrics?.totalShares}
              onPreviewArticle={onSelectArticle}
              onPublishArticle={handlePublishArticle}
              onBatchPublish={async (ids) => {
                if (!Array.isArray(ids) || ids.length === 0) return;
                await Promise.all(ids.map((id) => api.publishArticle(id)));
                loadAllData({ silent: true });
              }}
              onUnpublishArticle={handleUnpublishArticle}
              onDeleteArticle={handleDeleteArticle}
              onToggleCommentVisibility={async (id, curHidden) => {
                await api.setCommentVisibility(id, !curHidden);
                loadAllData({ silent: true });
              }}
              onDeleteComment={async (id) => {
                await api.deleteComment(id);
                loadAllData({ silent: true });
              }}
              onRefresh={() => loadAllData({ silent: true })}
            />
          ) : activeTab === 'generate' ? (
            <GeneratePage categories={categories} onRefresh={() => loadAllData({ silent: true })} />
          ) : activeTab === 'categories' ? (
            <CategoriesPage readOnly={account?.role !== "Owner"} initialCategories={categories} />
          ) : activeTab === 'media' ? (
            <MediaPage readOnly={account?.role === "Viewer"} />
          ) : activeTab === 'pipeline' ? (
            <PipelinePage data={metrics} error={metricsError} refresh={refreshMetrics}
              automationStatus={automationStatus}
              jobs={jobs}
              onToggleAutopilot={handleToggleAutopilot}
              onTriggerSingle={handleTriggerSingle}
              toggling={togglingAutopilot}
            />
          ) : activeTab === 'analytics' ? (
            <AnalyticsPage
              trafficData={trafficData}
              articles={articles}
              onDaysChange={async (nextDays) => {
                const t = await api.getTrafficAnalytics(nextDays, 200).catch(() => null);
                if (t) setTrafficData(t);
              }}
              onDateRangeChange={async (start, end) => {
                const t = await api.getTrafficAnalytics(3650, 200, start, end).catch(() => null);
                if (t) setTrafficData(t);
              }}
            />
          ) : activeTab === 'sources' ? (
            <SourceRequestsPage articles={articles} />
          ) : activeTab === 'settings' ? (
            <SettingsPage onAuthExpired={() => { api.logout(); setIsAuthenticated(false); }} />
          ) : (
            <UsersPage />
          )}
        </Suspense>
      )}
    </AdminShell>
  );
}
