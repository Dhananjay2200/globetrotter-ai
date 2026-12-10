import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLoginView from '../components/AdminLoginView';
import BrandLoader from '../components/BrandLoader';
import AdminShell from '../admin/AdminShell';
import DashboardPage from '../admin/pages/DashboardPage';
import ArticlesPage from '../admin/pages/ArticlesPage';
import GeneratePage from '../admin/pages/GeneratePage';
import CategoriesPage from '../admin/pages/CategoriesPage';
import MediaPage from '../admin/pages/MediaPage';
import PipelinePage from '../admin/pages/PipelinePage';
import AnalyticsPage from '../admin/pages/AnalyticsPage';
import SourceRequestsPage from '../admin/pages/SourceRequestsPage';
import SettingsPage from '../admin/pages/SettingsPage';
import UsersPage from '../admin/pages/UsersPage';
import { adminMockService } from '../admin/api/adminMockService';
import { api } from '../services/api';

const ADMIN_THEME_KEY = 'wt_admin_theme';

export default function AdminPortal({ onSelectArticle, onExitToUserPortal }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [adminTheme, setAdminTheme] = useState(() => {
    try {
      return localStorage.getItem(ADMIN_THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [articles, setArticles] = useState([]);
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

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [arts, jbs, auto, traffic, meta] = await Promise.all([
        api.getArticles(1000, 0),
        api.getPublishingJobs().catch(() => []),
        api.getAutomationStatus().catch(() => null),
        api.getTrafficAnalytics(30, 80).catch(() => null),
        api.getMetadata().catch(() => null),
      ]);
      setArticles(Array.isArray(arts) ? arts : []);
      setJobs(Array.isArray(jbs) ? jbs : []);
      if (auto) setAutomationStatus(auto);
      if (traffic) setTrafficData(traffic);
      if (Array.isArray(meta?.tourism_categories)) {
        setCategories(meta.tourism_categories);
      }
    } catch (err) {
      console.error('Failed to load admin data:', err);
    } finally {
      setLoading(false);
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
        await api.verifyAuth();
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

  // Poll automation status every 10s
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const id = setInterval(() => {
      api.getAutomationStatus().then(setAutomationStatus).catch(() => {});
    }, 10000);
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

  const extra = useMemo(() => adminMockService.getDashboardExtra(articles), [articles]);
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
        await api.startAutomation(300, 200);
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
      <div className="min-h-screen bg-[#FFF6E9] flex items-center justify-center">
        <BrandLoader label="Verifying admin session…" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AdminLoginView
        onLoginSuccess={() => {
          setIsAuthenticated(true);
          loadAllData();
        }}
        onCancel={onExitToUserPortal}
      />
    );
  }

  return (
    <AdminShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      adminTheme={adminTheme}
      onToggleTheme={toggleAdminTheme}
      onExitToPublic={onExitToUserPortal}
      onLogout={() => {
        api.logout();
        setIsAuthenticated(false);
      }}
      publishedToday={publishedToday}
      dailyTarget={200}
      alerts={extra.alerts}
      activities={activities}
      articles={articles}
      categories={categories}
      onSelectArticle={onSelectArticle}
    >
      {loading && articles.length === 0 ? (
        <BrandLoader label="Loading World Tourism Admin…" className="py-24" />
      ) : activeTab === 'dashboard' ? (
        <DashboardPage articles={articles} trafficData={trafficData} automationStatus={automationStatus} />
      ) : activeTab === 'articles' ? (
        <ArticlesPage
          articles={articles}
          categories={categories}
          onPreviewArticle={onSelectArticle}
          onPublishArticle={handlePublishArticle}
          onUnpublishArticle={handleUnpublishArticle}
          onDeleteArticle={handleDeleteArticle}
          onRefresh={loadAllData}
        />
      ) : activeTab === 'generate' ? (
        <GeneratePage categories={categories} onRefresh={loadAllData} />
      ) : activeTab === 'categories' ? (
        <CategoriesPage initialCategories={categories} />
      ) : activeTab === 'media' ? (
        <MediaPage articles={articles} />
      ) : activeTab === 'pipeline' ? (
        <PipelinePage
          automationStatus={automationStatus}
          jobs={jobs}
          onToggleAutopilot={handleToggleAutopilot}
          onTriggerSingle={handleTriggerSingle}
          toggling={togglingAutopilot}
        />
      ) : activeTab === 'analytics' ? (
        <AnalyticsPage trafficData={trafficData} articles={articles} />
      ) : activeTab === 'source_requests' ? (
        <SourceRequestsPage />
      ) : activeTab === 'settings' ? (
        <SettingsPage />
      ) : (
        <UsersPage />
      )}
    </AdminShell>
  );
}
