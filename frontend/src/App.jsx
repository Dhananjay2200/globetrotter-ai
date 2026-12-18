import { Language } from './components/TravelTranslations';
import { useGuideLanguage } from './components/GuideLanguage';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './services/api';
import Header from './components/Header';
import HomeView from './views/HomeView';
import StoriesArchive from './views/StoriesArchive';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import BookmarksDrawer from './components/BookmarksDrawer';
import PrivacyPolicyPage from './components/PrivacyPolicyPage';
import TrustPage from './components/TrustPage';
import RequestSourcePage from './components/RequestSourcePage';
import CookieConsentBanner from './components/CookieConsentBanner';
import AdBanner from './components/AdBanner';
import ReaderLoginModal from './components/ReaderLoginModal';
import BrandLoader from './components/BrandLoader';
import { ErrorBanner } from './components/States';
import { normalizeArticle } from './lib/article';

const AdminPortal = lazy(() => import('./views/AdminPortal'));
const ArticleDetailPage = lazy(() => import('./components/ArticleDetailPage'));

const BOOKMARKS_KEY = 'world_tourist_bookmarks';
const THEME_KEY = 'world_tourism_theme';
const LIKED_POSTS_KEY = 'world_tourist_liked_articles';
const HOME_FEED_LIMIT = 100;
const ARCHIVE_PAGE_SIZE = 100;

function loadInitialTheme() {
  try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; }
  catch { return 'dark'; }
}

function isAdminLocation() {
  const hash = window.location.hash.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path === '/admin' ||
    path.endsWith('/admin') ||
    path.includes('/admin/') ||
    hash === '#admin' ||
    search.includes('portal=admin')
  );
}

function loadSavedBookmarks() {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadLikedIds() {
  try {
    const raw = localStorage.getItem(LIKED_POSTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveLikedIds(setObj) {
  try {
    localStorage.setItem(LIKED_POSTS_KEY, JSON.stringify(Array.from(setObj)));
  } catch {
    // Ignore storage errors
  }
}

export default function App() {
  const [portal, setPortal] = useState(() => (isAdminLocation() ? 'admin' : 'user'));
  const [theme, setTheme] = useState(loadInitialTheme);
  const [posts, setPosts] = useState([]);
  const [totalPosts, setTotalPosts] = useState(0);
  const [metadata, setMetadata] = useState({ regions: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRegion, setActiveRegion] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [archiveView, setArchiveView] = useState(() => window.location.hash === '#stories');
  const [storiesPage, setStoriesPage] = useState(1);
  const [archivePosts, setArchivePosts] = useState([]);
  const [archiveTotal, setArchiveTotal] = useState(0);
  const [archiveLoading, setArchiveLoading] = useState(false);

  // Detail View, Privacy Modal, Likes & Bookmarks States
  const [selectedPost, setSelectedPost] = useState(null);
  const [bookmarks, setBookmarks] = useState(loadSavedBookmarks);
  const [likedIds, setLikedIds] = useState(loadLikedIds);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [reader, setReader] = useState(null);
  const [readerLoginOpen, setReaderLoginOpen] = useState(false);
  const [privacyView, setPrivacyView] = useState(() => {
    const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    return p === '/privacy-policy' || p === '/privacy';
  });
  const [staticPage, setStaticPage] = useState(() => {
    const p = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    if (p === '/request-source') return 'request-source';
    const m = p.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
    return m ? m[1] : null;
  });
  const [cookieBannerOpen, setCookieBannerOpen] = useState(() => {
    try {
      return !localStorage.getItem('wt_cookie_consent');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', portal === 'admin' ? 'light' : theme);
    if (portal !== 'admin') {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // Ignore storage errors
      }
    }
  }, [theme, portal]);

  useEffect(() => {
    if (portal !== 'user') return;
    const pointer = () => document.documentElement.classList.add('travel-pointer');
    const keyboard = () => document.documentElement.classList.remove('travel-pointer');
    document.addEventListener('pointerdown', pointer, true);
    document.addEventListener('keydown', keyboard, true);
    return () => {
      keyboard();
      document.removeEventListener('pointerdown', pointer, true);
      document.removeEventListener('keydown', keyboard, true);
    };
  }, [portal]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const fetchAndSyncContent = useCallback(async () => {
    const [feedData, metaData] = await Promise.all([
      api.getFeed({ limit: HOME_FEED_LIMIT, offset: 0 }),
      api.getMetadata().catch(() => null),
    ]);

    const fetchedPosts = Array.isArray(feedData?.posts) ? feedData.posts : [];
    const apiRegions = Array.isArray(metaData?.global_regions) ? metaData.global_regions : [];
    const apiCategories = Array.isArray(metaData?.tourism_categories)
      ? metaData.tourism_categories
      : [];

    const postRegions = Array.from(new Set(fetchedPosts.map((p) => p.region).filter(Boolean)));
    const postCategories = Array.from(new Set(fetchedPosts.map((p) => p.category).filter(Boolean)));

    return {
      fetchedPosts,
      total: Number(feedData?.total ?? fetchedPosts.length),
      regions: apiRegions.length > 0 ? apiRegions : postRegions,
      categories: apiCategories.length > 0 ? apiCategories : postCategories,
    };
  }, []);

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAndSyncContent();
      setPosts(data.fetchedPosts);
      setTotalPosts(data.total);
      setMetadata({ regions: data.regions, categories: data.categories });
    } catch (err) {
      setError(err?.message || 'Unable to connect to the backend service.');
    } finally {
      setLoading(false);
    }
  }, [fetchAndSyncContent]);

  useEffect(() => {
    let active = true;
    fetchAndSyncContent()
      .then((data) => {
        if (!active) return;
        setPosts(data.fetchedPosts);
        setTotalPosts(data.total);
        setMetadata({ regions: data.regions, categories: data.categories });
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to connect to the backend service.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchAndSyncContent]);

  // Server-paged archive loader for #stories
  useEffect(() => {
    if (portal !== 'user' || !archiveView) return;
    let active = true;
    setArchiveLoading(true);
    const offset = (storiesPage - 1) * ARCHIVE_PAGE_SIZE;
    api
      .getFeed({
        category: activeCategory || null,
        limit: ARCHIVE_PAGE_SIZE,
        offset,
      })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.posts) ? res.posts : [];
        setArchivePosts(list);
        setArchiveTotal(Number(res?.total ?? list.length));
      })
      .catch(() => {
        if (!active) return;
        setArchivePosts(posts);
        setArchiveTotal(totalPosts || posts.length);
      })
      .finally(() => {
        if (active) setArchiveLoading(false);
      });
    return () => {
      active = false;
    };
  }, [portal, archiveView, storiesPage, activeCategory, posts, totalPosts]);

  // Silent live feed sync every 15s & on tab focus
  useEffect(() => {
    if (portal !== 'user') return undefined;

    let cancelled = false;
    const syncSilently = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      try {
        const data = await fetchAndSyncContent();
        if (cancelled) return;
        setPosts((prev) => {
          const prevSig = prev.map((p) => `${p.slug}:${p.published_at || ''}`).join('|');
          const nextSig = data.fetchedPosts.map((p) => `${p.slug}:${p.published_at || ''}`).join('|');
          return prevSig === nextSig ? prev : data.fetchedPosts;
        });
        setTotalPosts(data.total);
        setMetadata({ regions: data.regions, categories: data.categories });
        setError(null);
      } catch {
        // Keep existing view intact on transient network blips
      }
    };

    const intervalId = setInterval(syncSilently, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncSilently();
    };
    window.addEventListener('focus', syncSilently);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('focus', syncSilently);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [portal, fetchAndSyncContent]);

  const latestPosts = React.useRef(posts);
  useEffect(() => { latestPosts.current = posts; }, [posts]);

  // Sync URL navigation (/admin, #admin, #stories, #post/<slug>, /article/<slug>, /blog/<slug>)
  useEffect(() => {
    let active = true;
    let previous;
    const syncFromUrl = async () => {
      const url = window.location.href;
      if (url === previous) return;
      previous = url;
      // popstate and hashchange may both fire for one navigation.
      setTimeout(() => { if (previous === url) previous = null; }, 0);
      if (isAdminLocation()) {
        setPortal('admin');
        return;
      }

      setPortal('user');
      const hash = window.location.hash;
      const path = window.location.pathname;
      const cleanPath = path.toLowerCase().replace(/\/+$/, '');
      setPrivacyView(cleanPath === '/privacy-policy' || cleanPath === '/privacy');
      if (cleanPath === '/request-source') {
        setStaticPage('request-source');
      } else {
        const m = cleanPath.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
        setStaticPage(m ? m[1] : null);
      }
      setArchiveView(hash === '#stories');

      let slug = null;
      if (hash.startsWith('#post/')) {
        slug = decodeURIComponent(hash.slice('#post/'.length));
      } else if (path.startsWith('/article/')) {
        slug = decodeURIComponent(path.slice('/article/'.length).replace(/\/+$/, ''));
      } else if (path.startsWith('/blog/')) {
        slug = decodeURIComponent(path.slice('/blog/'.length).replace(/\/+$/, ''));
      }

      if (slug) {
        try {
          const singlePost = await api.getPostBySlug(slug);
          if (active && window.location.href === url) setSelectedPost(singlePost);
        } catch {
          if (!active || window.location.href !== url) return;
          const localMatch = latestPosts.current.find((p) => p.slug === slug);
          setSelectedPost(localMatch || null);
        }
      } else {
        setSelectedPost(null);
      }
    };

    syncFromUrl();
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      active = false;
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, []);

  useEffect(() => {
    api.getReaderSession().then(setReader).catch(() => {});
  }, []);

  const handleReaderLogin = useCallback((user) => {
    setReader(user);
    setReaderLoginOpen(false);
  }, []);

  const handleReaderLogout = useCallback(async () => {
    await api.logoutReader();
    setReader(null);
  }, []);

  const exitToUserPortal = () => {
    setPortal('user');
    setSelectedPost(null);
    const targetPath = window.location.pathname.toLowerCase().includes('/admin')
      ? '/'
      : window.location.pathname;
    window.history.pushState('', document.title, targetPath);
    loadContent();
  };

  const handleSelectArticleFromAdmin = async (article) => {
    try {
      if (article.status === 'published' && article.slug) {
        const fullPost = await api.getPostBySlug(article.slug);
        setSelectedPost(fullPost);
      } else {
        const detail = await api.getArticleDetail(article.id);
        setSelectedPost({
          id: detail.id,
          article_id: detail.id,
          title: detail.title,
          slug: detail.slug,
          destination: detail.destination || 'Global',
          country: detail.country || 'World',
          category: detail.category || 'Travel Guide',
          summary: detail.summary,
          body_markdown: detail.body_markdown,
          word_count: detail.word_count,
          quality_score: detail.quality_score,
          featured_image: detail.images?.[0]
            ? {
                url: detail.images[0].image_url,
                alt_text: detail.images[0].alt_text,
                attribution: detail.images[0].attribution,
                license: detail.images[0].license_name,
              }
            : null,
          gallery_images:
            detail.images?.slice(1).map((img) => ({
              url: img.image_url,
              alt_text: img.alt_text,
              attribution: img.attribution,
              license: img.license_name,
            })) || [],
          citations:
            detail.sources?.map((s) => ({
              title: s.title,
              publisher: s.publisher,
              url: s.url,
            })) || [],
          seo: {
            title: detail.seo_title,
            description: detail.seo_description,
            main_keyword: detail.main_keyword,
          },
          website_url: `/blog/${detail.slug}`,
        });
      }
    } catch (err) {
      console.error('Failed to load article detail:', err);
    }
  };

  const toggleBookmark = useCallback((item) => {
    const post = item?.raw || item;
    if (!post?.slug) return;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.slug === post.slug);
      const next = exists ? prev.filter((b) => b.slug !== post.slug) : [post, ...prev];
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const isBookmarked = useCallback(
    (slug) => bookmarks.some((b) => b.slug === slug),
    [bookmarks]
  );

  const isArticleLiked = useCallback(
    (item) => {
      const post = item?.raw || item;
      const artId = post?.article_id ?? post?.id ?? item?.articleId;
      return Boolean((artId && likedIds.has(artId)) || (post?.slug && likedIds.has(post.slug)));
    },
    [likedIds]
  );

  const handleLikeArticle = useCallback(
    async (item) => {
      const post = item?.raw || item;
      const artId = post?.article_id ?? post?.id ?? item?.articleId;
      const slug = post?.slug ?? item?.slug;
      const key = artId || slug;
      if (!key) return;

      const currentlyLiked = isArticleLiked(item);
      const action = currentlyLiked ? 'unlike' : 'like';
      const delta = currentlyLiked ? -1 : 1;

      setLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) {
          if (artId) next.delete(artId);
          if (slug) next.delete(slug);
        } else {
          if (artId) next.add(artId);
          if (slug) next.add(slug);
        }
        saveLikedIds(next);
        return next;
      });

      const applyDelta = (list) =>
        list.map((p) =>
          p.slug === slug
            ? { ...p, likes_count: Math.max(0, Number(p.likes_count || 0) + delta) }
            : p
        );
      setPosts(applyDelta);
      setArchivePosts(applyDelta);

      if (artId && Number.isFinite(Number(artId))) {
        try {
          const res = await api.likeArticle(Number(artId), action);
          if (typeof res?.likes_count === 'number') {
            const syncExact = (list) =>
              list.map((p) => (p.slug === slug ? { ...p, likes_count: res.likes_count } : p));
            setPosts(syncExact);
            setArchivePosts(syncExact);
          }
        } catch {
          // Keep optimistic state if network blips
        }
      }
    },
    [isArticleLiked]
  );

  const handleShareArticle = useCallback(async (item) => {
    const post = item?.raw || item;
    const artId = post?.article_id ?? post?.id ?? item?.articleId;
    if (artId && Number.isFinite(Number(artId))) {
      try {
        await api.shareArticle(Number(artId));
      } catch {
        // Non-fatal
      }
    }
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeRegion && post.region !== activeRegion) return false;
      if (activeCategory && post.category !== activeCategory) return false;
      if (selectedDate) {
        const raw = post.published_at || post.created_at;
        if (!raw) return false;
        const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(raw));
        if (ymd !== selectedDate) return false;
      }
      if (!q) return true;
      const haystack = [
        post.title,
        post.destination,
        post.country,
        post.region,
        post.category,
        post.summary,
        post.unique_angle,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [posts, activeRegion, activeCategory, selectedDate, searchQuery]);

  const handleOpenPost = (item) => {
    const post = item?.raw || item;
    if (!post?.slug) return;
    setPrivacyView(false);
    setStaticPage(null);
    const hash = '#post/' + encodeURIComponent(post.slug);
    if (window.location.hash !== hash) {
      setSelectedPost(post);
      window.history.pushState(null, '', '/' + hash);
      window.dispatchEvent(new Event('hashchange'));
    }
    window.scrollTo(0, 0);
  };

  const handleClosePost = () => {
    setSelectedPost(null);
    if (window.location.hash.startsWith('#post/')) {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    } else if (window.location.pathname.startsWith('/article/') || window.location.pathname.startsWith('/blog/')) {
      window.history.pushState('', document.title, '/');
    }
  };

  // Track public site & article visits
  useEffect(() => {
    if (portal !== 'user') return undefined;
    const slug = selectedPost?.slug || null;
    const qs = window.location.search || '';
    const path = `${slug ? `/blog/${slug}` : window.location.pathname || '/'}${qs}`;
    api.trackVisit({
      path,
      referrer: document.referrer || '',
      article_slug: slug,
    }).catch(() => {});

    const sendDurationPing = () => {
      api.trackVisit({
        path,
        article_slug: slug,
        is_heartbeat: true,
      }).catch(() => {});
    };

    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') sendDurationPing();
    }, 30000);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') sendDurationPing();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', sendDurationPing);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', sendDurationPing);
    };
  }, [portal, selectedPost?.slug]);

  const goHome = useCallback(() => {
    setSelectedPost(null);
    setArchiveView(false);
    setPrivacyView(false);
    setStaticPage(null);
    setStoriesPage(1);
    setActiveRegion('');
    setActiveCategory('');
    setSelectedDate('');
    setSearchQuery('');
    if (window.location.hash || window.location.pathname !== '/') {
      window.history.pushState('', document.title, '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goToStories = useCallback(() => {
    setSelectedPost(null);
    setPrivacyView(false);
    setStaticPage(null);
    setStoriesPage(1);
    setArchiveView(true);
    if (window.location.pathname !== '/') window.history.pushState(null, '', '/');
    window.location.hash = 'stories';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const headlines = useMemo(
    () =>
      posts.slice(0, 8).map((p) => ({
        title: p.title,
        onClick: () => handleOpenPost(p),
      })),
    [posts]
  );

  const normalizedArchive = useMemo(
    () => (archivePosts.length ? archivePosts : filteredPosts).map(normalizeArticle),
    [archivePosts, filteredPosts]
  );

  const { language, selector } = useGuideLanguage(portal !== 'admin');
  const returnToFeed = () => {
    if (archiveView || staticPage || privacyView || selectedPost) {
      setSelectedPost(null);
      setArchiveView(false);
      setStaticPage(null);
      setPrivacyView(false);
      window.history.pushState('', document.title, '/');
    }
    window.scrollTo(0, 0);
  };

  // Admin Portal
  if (portal === 'admin') {
    return (
      <>
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><BrandLoader label="Loading Admin Console…" /></div>}>
          <AdminPortal
            onSelectArticle={handleSelectArticleFromAdmin}
            onExitToUserPortal={exitToUserPortal}
          />
        </Suspense>
        {selectedPost && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-[var(--wt-page)]">
            <Suspense fallback={<BrandLoader label="Loading article…" />}>
              <ArticleDetailPage
                post={selectedPost}
                relatedPosts={posts.filter((p) => p.slug !== selectedPost.slug).slice(0, 3)}
                isBookmarked={isBookmarked(selectedPost.slug)}
                onToggleBookmark={() => toggleBookmark(selectedPost)}
                onBack={() => setSelectedPost(null)}
                onOpenPost={handleOpenPost}
              />
            </Suspense>
          </div>
        )}
      </>
    );
  }

  // Public World Tourist View
  return (
    <Language.Provider value={language}>
    <div className="min-h-screen flex flex-col" lang={language} dir={['ar','ur'].includes(language) ? 'rtl' : 'ltr'}>
      <Header
        languageSelector={selector}
        archive={archiveView}
        home={!archiveView && !selectedPost && !staticPage && !privacyView}
        onArchive={() => { setActiveRegion(''); setSearchQuery(''); setSelectedDate(''); goToStories(); }}
        onExplore={() => {
          goHome();
          requestAnimationFrame(() => document.getElementById('states-heading')?.scrollIntoView());
        }}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          returnToFeed();
        }}
        regions={metadata.regions}
        categories={metadata.categories}
        selectedRegion={activeRegion}
        onRegionChange={(val) => {
          setActiveRegion(val);
          returnToFeed();
        }}
        selectedCategory={activeCategory}
        onCategoryChange={(val) => {
          setActiveCategory(val);
          returnToFeed();
        }}
        selectedDate={selectedDate}
        onDateChange={(val) => {
          setSelectedDate(val);
          returnToFeed();
        }}
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => setBookmarksOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onHome={goHome}
        headlines={headlines}
        reader={reader}
        onOpenLogin={() => setReaderLoginOpen(true)}
        onLogoutReader={handleReaderLogout}
      />

      <AdBanner slot="header" />

      <main className="flex-1">
        {privacyView && !selectedPost ? (
          <PrivacyPolicyPage onBack={goHome} />
        ) : staticPage === 'request-source' && !selectedPost ? (
          <RequestSourcePage onBack={goHome} />
        ) : staticPage && !selectedPost ? (
          <TrustPage pageKey={staticPage} onBack={goHome} />
        ) : selectedPost ? (
          <Suspense fallback={<BrandLoader label="Loading article…" />}>
            <ArticleDetailPage language={language}
              post={selectedPost}
              relatedPosts={posts.filter((p) => p.slug !== selectedPost.slug).slice(0, 3)}
              isBookmarked={isBookmarked(selectedPost.slug)}
              onToggleBookmark={() => toggleBookmark(selectedPost)}
              onBack={handleClosePost}
              onOpenPost={handleOpenPost}
            />
            <AdBanner slot="inArticle" className="mt-6" />
          </Suspense>
        ) : error ? (
          <div className="wt-container py-10">
            <ErrorBanner message={error} onRetry={loadContent} />
          </div>
        ) : loading ? (
          <BrandLoader label="Loading World Tourism…" className="py-24" />
        ) : archiveView ? (
          archiveLoading && archivePosts.length === 0 ? (
            <BrandLoader label="Loading articles…" className="py-24" />
          ) : (
            <StoriesArchive
              articles={normalizedArchive}
              total={archiveTotal || normalizedArchive.length}
              page={storiesPage}
              pageSize={ARCHIVE_PAGE_SIZE}
              onPageChange={setStoriesPage}
              onBack={goHome}
              isBookmarked={isBookmarked}
              isLiked={isArticleLiked}
              onOpen={handleOpenPost}
              onToggleBookmark={toggleBookmark}
              onLike={handleLikeArticle}
              onShare={handleShareArticle}
            />
          )
        ) : (
          <HomeView language={language}
            articles={filteredPosts}
            visibleCount={12}
            onViewMore={activeRegion || selectedDate || searchQuery ? undefined : goToStories}
            onQuickSearch={(term) => {
              setSearchQuery(term);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onQuickRegion={(reg) => {
              setActiveRegion(reg);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            isBookmarked={isBookmarked}
            isLiked={isArticleLiked}
            onOpen={handleOpenPost}
            onToggleBookmark={toggleBookmark}
            onLike={handleLikeArticle}
            onShare={handleShareArticle}
          />
        )}
      </main>

      <AdBanner slot="footer" />

      <Footer
        categories={metadata.categories}
        onCategoryClick={(c) => {
          setActiveCategory(c);
          setArchiveView(false);
          setSelectedPost(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAllStories={goToStories}
        onHome={goHome}
        onOpenPrivacy={() => {
          setSelectedPost(null);
          setArchiveView(false);
          setStaticPage(null);
          setPrivacyView(true);
          window.history.pushState('', document.title, '/privacy-policy');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onNavigatePage={(p) => {
          setSelectedPost(null);
          setArchiveView(false);
          setPrivacyView(false);
          const clean = p.toLowerCase().replace(/\/+$/, '');
          if (clean === '/request-source') {
            setStaticPage('request-source');
          } else {
            const m = clean.match(/^\/(editorial-policy|corrections|terms|disclaimer|grievance|credits)$/);
            setStaticPage(m ? m[1] : null);
          }
          window.history.pushState('', document.title, p);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenCookieSettings={() => setCookieBannerOpen(true)}
        onSendMail={(email, msg) => api.sendFooterContactMail(email, msg)}
        social={{
          youtube: import.meta.env.VITE_YOUTUBE_URL || 'https://www.youtube.com',
          instagram: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com',
          facebook: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com',
          x: import.meta.env.VITE_X_URL || 'https://x.com',
        }}
      />

      <ScrollToTop />

      <BookmarksDrawer
        open={bookmarksOpen}
        bookmarks={bookmarks}
        onClose={() => setBookmarksOpen(false)}
        onOpenPost={(p) => {
          setBookmarksOpen(false);
          handleOpenPost(p);
        }}
        onRemoveBookmark={(p) => toggleBookmark(p)}
      />

      <CookieConsentBanner
        open={cookieBannerOpen}
        onAcceptAll={() => {
          try { localStorage.setItem('wt_cookie_consent', 'all'); } catch {}
          setCookieBannerOpen(false);
        }}
        onNecessaryOnly={() => {
          try { localStorage.setItem('wt_cookie_consent', 'necessary'); } catch {}
          setCookieBannerOpen(false);
        }}
      />

      <ReaderLoginModal
        open={readerLoginOpen}
        onClose={() => setReaderLoginOpen(false)}
        onSuccess={handleReaderLogin}
      />
    </div>
    </Language.Provider>
  );
}
