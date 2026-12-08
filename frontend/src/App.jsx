import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, ArrowUp } from 'lucide-react';
import { api } from './services/api';
import AdminPortal from './views/AdminPortal';
import Header from './components/Header';
import HeroSection from './components/HeroSection';
import EditorialGrid from './components/EditorialGrid';
import ArticleDetailPage from './components/ArticleDetailPage';
import BookmarksDrawer from './components/BookmarksDrawer';
import Footer from './components/Footer';
import PrivacyPolicyModal from './components/PrivacyPolicyModal';
import {
  EmptyState,
  ErrorBanner,
  GridSkeleton,
  HeroSkeleton,
} from './components/States';

const BOOKMARKS_KEY = 'world_tourist_bookmarks';
const THEME_KEY = 'world_tourist_theme';

function loadInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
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

export default function App() {
  const [portal, setPortal] = useState(() => (isAdminLocation() ? 'admin' : 'user'));
  const [theme, setTheme] = useState(loadInitialTheme);
  const [posts, setPosts] = useState([]);
  const [metadata, setMetadata] = useState({ regions: [], categories: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter & Search States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState('regions'); // 'regions' | 'categories'
  const [activeRegion, setActiveRegion] = useState('All');
  const [activeCategory, setActiveCategory] = useState('All');
  const [archiveView, setArchiveView] = useState(() => window.location.hash === '#stories');
  const [storiesPage, setStoriesPage] = useState(1);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop((window.scrollY || 0) > 360);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Detail View, Privacy Modal & Bookmarks States
  const [selectedPost, setSelectedPost] = useState(null);
  const [bookmarks, setBookmarks] = useState(loadSavedBookmarks);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(
    () => window.location.pathname.toLowerCase().includes('/privacy')
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const fetchAndSyncContent = useCallback(async () => {
    const [feedData, metaData] = await Promise.all([
      api.getFeed({ limit: 1000, offset: 0 }),
      api.getMetadata().catch(() => null),
    ]);

    const fetchedPosts = Array.isArray(feedData?.posts) ? feedData.posts : [];
    const apiRegions = Array.isArray(metaData?.global_regions) ? metaData.global_regions : [];
    const apiCategories = Array.isArray(metaData?.tourism_categories)
      ? metaData.tourism_categories
      : [];

    const postRegions = Array.from(
      new Set(fetchedPosts.map((p) => p.region).filter(Boolean))
    );
    const postCategories = Array.from(
      new Set(fetchedPosts.map((p) => p.category).filter(Boolean))
    );

    return {
      fetchedPosts,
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

  // Silent live feed sync: automatically detects new Autopilot articles every 15s & on tab focus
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
        setMetadata({ regions: data.regions, categories: data.categories });
        setError(null);
      } catch {
        // Silent background refresh keeps existing view intact on transient network blips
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

  // Sync URL navigation (/admin, #admin, #post/<slug>)
  useEffect(() => {
    const syncFromUrl = async () => {
      if (isAdminLocation()) {
        setPortal('admin');
        return;
      }

      setPortal('user');
      const hash = window.location.hash;
      setArchiveView(hash === '#stories');
      if (hash.startsWith('#post/')) {
        const slug = decodeURIComponent(hash.slice('#post/'.length));
        const localMatch = posts.find((p) => p.slug === slug);
        if (localMatch) {
          setSelectedPost(localMatch);
          return;
        }
        try {
          const singlePost = await api.getPostBySlug(slug);
          setSelectedPost(singlePost);
        } catch {
          setSelectedPost(null);
        }
      } else {
        setSelectedPost(null);
      }
    };

    syncFromUrl();
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, [posts]);

  // Exit from Admin back to World Tourist public portal (clears admin session so re-entry prompts login)
  const exitToUserPortal = () => {
    api.logout();
    setPortal('user');
    setSelectedPost(null);
    const targetPath = window.location.pathname.toLowerCase().includes('/admin')
      ? '/'
      : window.location.pathname;
    window.history.pushState('', document.title, targetPath);
    loadContent();
  };

  // Preview or open article triggered from AdminPortal
  const handleSelectArticleFromAdmin = async (article) => {
    try {
      if (article.status === 'published' && article.slug) {
        const fullPost = await api.getPostBySlug(article.slug);
        setSelectedPost(fullPost);
      } else {
        const detail = await api.getArticleDetail(article.id);
        setSelectedPost({
          id: detail.id,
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

  // Client-side bookmark persistence in localStorage
  const toggleBookmark = useCallback((post) => {
    if (!post?.slug) return;
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.slug === post.slug);
      const next = exists
        ? prev.filter((b) => b.slug !== post.slug)
        : [post, ...prev];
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

  // Filter stories by region, category, and search query
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeRegion !== 'All' && post.region !== activeRegion) {
        return false;
      }
      if (activeCategory !== 'All' && post.category !== activeCategory) {
        return false;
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
  }, [posts, activeRegion, activeCategory, searchQuery]);

  const handleOpenPost = async (post) => {
    if (!post?.slug) return;
    setSelectedPost(post);
    window.location.hash = `post/${encodeURIComponent(post.slug)}`;

    try {
      const fresh = await api.getPostBySlug(post.slug);
      if (fresh?.slug === post.slug) {
        setSelectedPost(fresh);
      }
    } catch {
      // Already displaying feed post cleanly
    }
  };

  const handleClosePost = () => {
    setSelectedPost(null);
    if (window.location.hash.startsWith('#post/')) {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    }
  };

  // Track public site & article visits (ChatGPT, Google, Perplexity, Direct, etc.)
  useEffect(() => {
    if (portal !== 'user') return;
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

  const handleOpenArchive = () => {
    setStoriesPage(1);
    setArchiveView(true);
    window.location.hash = 'stories';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseArchive = () => {
    setArchiveView(false);
    if (window.location.hash === '#stories') {
      window.history.pushState('', document.title, window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setActiveRegion('All');
    setActiveCategory('All');
    setStoriesPage(1);
    if (archiveView) handleCloseArchive();
    handleClosePost();
  };

  const handleHeaderSearchChange = (q) => {
    setSearchQuery(q);
    if (selectedPost) handleClosePost();
  };

  const handleHeaderSelectRegion = (reg) => {
    setActiveRegion(reg);
    if (selectedPost) handleClosePost();
  };

  const handleHeaderSelectCategory = (cat) => {
    setActiveCategory(cat);
    if (selectedPost) handleClosePost();
  };

  const relatedPosts = useMemo(() => {
    if (!selectedPost) return [];
    return posts
      .filter((p) => p.slug !== selectedPost.slug)
      .sort((a, b) => {
        const aScore =
          (a.region === selectedPost.region ? 2 : 0) +
          (a.category === selectedPost.category ? 1 : 0);
        const bScore =
          (b.region === selectedPost.region ? 2 : 0) +
          (b.category === selectedPost.category ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 3);
  }, [posts, selectedPost]);

  // Article Detail View (accessible both from World Tourist feed and Admin preview)
  if (selectedPost) {
    return (
      <div className="min-h-screen text-[var(--text-primary)] flex flex-col">
        <Header
          searchQuery={searchQuery}
          onSearchChange={handleHeaderSearchChange}
          regions={metadata.regions}
          categories={metadata.categories}
          activeRegion={activeRegion}
          onSelectRegion={handleHeaderSelectRegion}
          activeCategory={activeCategory}
          onSelectCategory={handleHeaderSelectCategory}
          bookmarkCount={bookmarks.length}
          onOpenBookmarks={() => setBookmarksOpen(true)}
          onGoHome={handleResetFilters}
          filterMode={filterMode}
          onFilterModeChange={setFilterMode}
          theme={theme}
          onToggleTheme={toggleTheme}
        />
        <ArticleDetailPage
          post={selectedPost}
          relatedPosts={relatedPosts}
          isBookmarked={isBookmarked(selectedPost.slug)}
          onToggleBookmark={toggleBookmark}
          onBack={handleClosePost}
          onOpenPost={handleOpenPost}
        />
        <Footer
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onGoHome={() => {
            handleResetFilters();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <BookmarksDrawer
          isOpen={bookmarksOpen}
          bookmarks={bookmarks}
          onClose={() => setBookmarksOpen(false)}
          onSelectPost={handleOpenPost}
          onRemoveBookmark={toggleBookmark}
        />
        <PrivacyPolicyModal
          isOpen={privacyOpen}
          onClose={() => setPrivacyOpen(false)}
        />
      </div>
    );
  }

  // Hidden Admin View (reachable directly via /admin or #admin URL)
  if (portal === 'admin') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        <AdminPortal
          onSelectArticle={handleSelectArticleFromAdmin}
          onExitToUserPortal={exitToUserPortal}
        />
      </div>
    );
  }

  const isFilteredView =
    Boolean(searchQuery.trim()) ||
    activeRegion !== 'All' ||
    activeCategory !== 'All';
  const HOME_BLOG_LIMIT = 8;
  const STORIES_PER_PAGE = 100;
  const visiblePosts = !isFilteredView
    ? filteredPosts.slice(0, HOME_BLOG_LIMIT)
    : filteredPosts;

  const totalStoryPages = Math.max(1, Math.ceil(filteredPosts.length / STORIES_PER_PAGE));
  const safeStoryPage = Math.min(storiesPage, totalStoryPages);
  const storyStart = (safeStoryPage - 1) * STORIES_PER_PAGE;
  const archivePosts = filteredPosts.slice(storyStart, storyStart + STORIES_PER_PAGE);

  const changeStoryPage = (nextPage) => {
    const clamped = Math.max(1, Math.min(nextPage, totalStoryPages));
    setStoriesPage(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const heroPost = visiblePosts[0] || null;
  const gridPosts = visiblePosts.slice(1);

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        regions={metadata.regions}
        categories={metadata.categories}
        activeRegion={activeRegion}
        onSelectRegion={setActiveRegion}
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        bookmarkCount={bookmarks.length}
        onOpenBookmarks={() => setBookmarksOpen(true)}
        onGoHome={handleResetFilters}
        filterMode={filterMode}
        onFilterModeChange={setFilterMode}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {error && (
          <div className="mb-8">
            <ErrorBanner message={error} onRetry={loadContent} />
          </div>
        )}

        {loading ? (
          <div className="space-y-8">
            <HeroSkeleton />
            <GridSkeleton />
          </div>
        ) : filteredPosts.length === 0 ? (
          <EmptyState
            searchQuery={searchQuery}
            activeRegion={activeRegion}
            activeCategory={activeCategory}
            onReset={handleResetFilters}
          />
        ) : archiveView ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--divider)] pb-4">
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={handleCloseArchive}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2B84B] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Home</span>
                </button>
                <h1 className="font-editorial text-2xl sm:text-4xl font-bold text-[var(--text-primary)]">
                  All World Tourism Stories
                </h1>
              </div>

              <span className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Showing {filteredPosts.length === 0 ? 0 : storyStart + 1}–{Math.min(storyStart + STORIES_PER_PAGE, filteredPosts.length)} of {filteredPosts.length} stories · Page {safeStoryPage} of {totalStoryPages}
              </span>
            </div>

            <EditorialGrid
              posts={archivePosts}
              isBookmarked={isBookmarked}
              onToggleBookmark={toggleBookmark}
              onOpenPost={handleOpenPost}
              onOpenComments={async (p) => {
                await handleOpenPost(p);
                setTimeout(() => {
                  document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 150);
              }}
            />

            {totalStoryPages > 1 && (
              <nav aria-label="Stories Pagination" className="pt-6 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => changeStoryPage(safeStoryPage - 1)}
                  disabled={safeStoryPage <= 1}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalStoryPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => changeStoryPage(pageNum)}
                    className={`w-9 h-9 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      pageNum === safeStoryPage
                        ? 'bg-[#6A3483] text-white'
                        : 'spatial-pill text-[var(--text-primary)] hover:border-[#6A3483]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => changeStoryPage(safeStoryPage + 1)}
                  disabled={safeStoryPage >= totalStoryPages}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </nav>
            )}
          </div>
        ) : (
          <>
            <HeroSection
              post={heroPost}
              isBookmarked={isBookmarked(heroPost?.slug)}
              onToggleBookmark={toggleBookmark}
              onOpenPost={handleOpenPost}
              onOpenComments={async (p) => {
                await handleOpenPost(p);
                setTimeout(() => {
                  document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
                }, 150);
              }}
            />

            {gridPosts.length > 0 && (
              <>
                <div className="flex items-baseline justify-between mb-6 pb-3 border-b border-[var(--divider)]">
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                    Latest Dispatches
                  </h2>
                  <span className="text-xs sm:text-sm text-[var(--text-secondary)]">
                    Showing {visiblePosts.length} of {filteredPosts.length}{' '}
                    {filteredPosts.length === 1 ? 'story' : 'stories'}
                  </span>
                </div>

                <EditorialGrid
                  posts={gridPosts}
                  isBookmarked={isBookmarked}
                  onToggleBookmark={toggleBookmark}
                  onOpenPost={handleOpenPost}
                  onOpenComments={async (p) => {
                    await handleOpenPost(p);
                    setTimeout(() => {
                      document.getElementById('comments-section')?.scrollIntoView({ behavior: 'smooth' });
                    }, 150);
                  }}
                />

                {!isFilteredView && filteredPosts.length > HOME_BLOG_LIMIT && (
                  <div className="mt-10 flex justify-center">
                    <button
                      type="button"
                      onClick={handleOpenArchive}
                      className="px-7 py-3 rounded-full spatial-glass text-[var(--text-primary)] text-sm font-semibold hover:bg-[#6A3483] hover:text-white transition-all cursor-pointer"
                    >
                      View More ({filteredPosts.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>

      <Footer
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onGoHome={() => {
          handleResetFilters();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <BookmarksDrawer
        isOpen={bookmarksOpen}
        bookmarks={bookmarks}
        onClose={() => setBookmarksOpen(false)}
        onSelectPost={handleOpenPost}
        onRemoveBookmark={toggleBookmark}
      />

      <PrivacyPolicyModal
        isOpen={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          title="Back to top"
          className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-full spatial-glass-elevated border border-[#F2B84B]/50 text-[#F2B84B] flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
