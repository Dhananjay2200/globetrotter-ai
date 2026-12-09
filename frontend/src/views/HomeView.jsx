import { useMemo } from "react";
import HeroSection from "../components/HeroSection";
import EditorialGrid from "../components/EditorialGrid";
import { normalizeArticle } from "../lib/article";

// Drop-in for the "/" view. Keep your existing data fetching, filters and handlers in App.jsx
// and pass them down. `articles` = your already filtered list of raw API articles.
export default function HomeView({ articles = [], visibleCount = 12, onViewMore, ...handlers }) {
  const list = useMemo(() => articles.map(normalizeArticle), [articles]);
  const [lead, ...rest] = list;
  const top = rest.slice(0, 4);
  const grid = rest.slice(4, 4 + visibleCount);
  const hasMore = rest.length - 4 > visibleCount;
  return (
    <>
      <HeroSection lead={lead} top={top} {...handlers} />
      <EditorialGrid articles={grid} hasMore={hasMore} onViewMore={onViewMore} {...handlers} />
    </>
  );
}

/* App.jsx wiring (keep your own routes, api calls and state; this only shows where the new parts go)

<Header ... />
<main>
  {view === "stories"
    ? <StoriesArchive articles={allNormalized} page={page} onPageChange={setPage} onBack={goHome}
        isBookmarked={isBookmarked} onOpen={openArticle} onToggleBookmark={toggleBookmark} onLike={likeArticle} />
    : <HomeView articles={filtered} onViewMore={goToStories}
        isBookmarked={isBookmarked} onOpen={openArticle} onToggleBookmark={toggleBookmark} onLike={likeArticle} />}
</main>
<Footer ... />
<ScrollToTop />
<BookmarksDrawer ... />
<PrivacyPolicyModal ... />
*/
