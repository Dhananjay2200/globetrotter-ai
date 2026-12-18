
import { API_BASE } from '../services/api';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  Globe2,
  List,
  MapPin,
  Tag,
  Heart,
  Share2,
  MessageSquare,
  Check,
  Copy,
  Send,
  Sparkles,
} from 'lucide-react';
import MarkdownArticle from './MarkdownArticle';
import { api } from '../services/api';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';
import {
  computeReadTime,
  formatLocation,
  formatPublishedDate,
  getFallbackImageUrl,
} from '../utils/editorial';

const LIKED_POSTS_KEY = 'world_tourist_liked_articles';

function loadLikedIds() {
  try {
    const raw = localStorage.getItem(LIKED_POSTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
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

export default function ArticleDetailPage({
  post: original,
  language = "en",
  relatedPosts = [],
  isBookmarked,
  onToggleBookmark,
  onBack,
  onOpenPost,
}) {

  const [localized, setLocalized] = useState(null);
  const [message, setMessage] = useState('');
  const id = original?.article_id ?? original?.id;
  const post = useMemo(() => localized?.id === id && localized?.language === language && localized?.data
    ? { ...original, ...localized.data, body_markdown: localized.data.content ?? original.body_markdown }
    : original, [id, original, localized, language]);

  useEffect(() => {
    setLocalized(null);
    setMessage('');
    if (!id || language === 'en') return;
    const ctrl = new AbortController();
    setMessage('Translating this guide...');
    fetch(API_BASE + '/travel/articles/' + id + '/translation/' + language, {method:'POST', signal:ctrl.signal})
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Translation unavailable.');
        if (!ctrl.signal.aborted) {setLocalized({id,language,data});setMessage('');}
      }).catch(err=>{if (!ctrl.signal.aborted) setMessage(err.message + ' Showing English.');});
    return () => ctrl.abort();
  }, [id, language]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [failedUrl, setFailedUrl] = useState(null);
  const [likesCount, setLikesCount] = useState(Number(post?.likes_count || 0));
  const [sharesCount, setSharesCount] = useState(Number(post?.shares_count || 0));
  const [isLiked, setIsLiked] = useState(() => loadLikedIds().has(post?.article_id));
  const [liking, setLiking] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Comments state
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [authorName, setAuthorName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentNotice, setCommentNotice] = useState(null);

  const resolvedArticleId =
    post?.article_id ??
    post?.id ??
    (Number(String(post?.post_id || '').split('_').pop()) || null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    const likedSet = loadLikedIds();
    const alreadyLiked = Boolean(
      (resolvedArticleId && likedSet.has(resolvedArticleId)) ||
      (post?.slug && likedSet.has(post.slug))
    );
    const baseLikes = Number(post?.likes_count || 0);
    setLikesCount(alreadyLiked && baseLikes === 0 ? 1 : baseLikes);
    setSharesCount(Number(post?.shares_count || 0));
    setIsLiked(alreadyLiked);
    setShareOpen(false);
    setCommentNotice(null);
  }, [post?.slug, resolvedArticleId, post?.likes_count, post?.shares_count]);

  // Fetch reader comments for this article
  useEffect(() => {
    if (!resolvedArticleId) return;
    let active = true;
    setCommentsLoading(true);
    api.getComments(resolvedArticleId)
      .then((rows) => {
        if (active && Array.isArray(rows)) setComments(rows);
      })
      .catch(() => {
        if (active) setComments([]);
      })
      .finally(() => {
        if (active) setCommentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [resolvedArticleId]);

  // Dynamic SEO + AEO JSON-LD & Meta Tags per article
  useEffect(() => {
    if (!post) return;
    const prevTitle = document.title;
    const seoTitle = post.seo?.title || post.title;
    const seoDesc = post.seo?.description || post.summary || '';
    const canonicalUrl = `https://worldtourism.in/blog/${post.slug}`;
    document.title = `${seoTitle} | World Tourism`;

    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc && seoDesc) metaDesc.setAttribute('content', seoDesc);

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    const prevCanonical = canonicalEl?.getAttribute('href') || '';
    if (canonicalEl) canonicalEl.setAttribute('href', canonicalUrl);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BlogPosting',
          headline: seoTitle,
          description: seoDesc,
          image: post.featured_image?.url || undefined,
          datePublished: post.published_at,
          dateModified: post.published_at,
          mainEntityOfPage: canonicalUrl,
          author: { '@type': 'Organization', name: 'World Tourism Desk' },
          publisher: {
            '@type': 'Organization',
            name: 'World Tourism',
            url: 'https://worldtourism.in',
          },
          about: [post.destination, post.country, post.category].filter(Boolean),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://worldtourism.in/' },
            { '@type': 'ListItem', position: 2, name: getShortCategoryLabel(post.category) || 'Stories', item: canonicalUrl },
            { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl },
          ],
        },
      ],
    };

    const scriptEl = document.createElement('script');
    scriptEl.type = 'application/ld+json';
    scriptEl.id = 'article-seo-jsonld';
    scriptEl.textContent = JSON.stringify(jsonLd);
    document.getElementById('article-seo-jsonld')?.remove();
    document.head.appendChild(scriptEl);

    return () => {
      document.title = prevTitle;
      if (metaDesc) metaDesc.setAttribute('content', prevDesc);
      if (canonicalEl) canonicalEl.setAttribute('href', prevCanonical);
      document.getElementById('article-seo-jsonld')?.remove();
    };
  }, [post]);

  useEffect(() => {
    const updateProgress = () => {
      const doc = document.documentElement;
      const totalScrollable = doc.scrollHeight - window.innerHeight;
      if (totalScrollable <= 0) {
        setScrollProgress(0);
        return;
      }
      const pct = Math.min(100, Math.max(0, (window.scrollY / totalScrollable) * 100));
      setScrollProgress(pct);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => window.removeEventListener('scroll', updateProgress);
  }, [post?.slug]);

  const [openFaq, setOpenFaq] = useState(0);

  const tocHeadings = useMemo(() => {
    const md = post?.body_markdown || '';
    const matches = md.match(/^##\s+(.+)$/gm) || [];
    return matches.map((line, i) => {
      const text = line.replace(/^##\s+/, '').trim();
      const id = `sec-${i}-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
      return { id, text };
    });
  }, [post?.body_markdown]);

  const keyTakeaways = useMemo(() => {
    if (Array.isArray(post?.key_takeaways) && post.key_takeaways.length) return post.key_takeaways;
    if (Array.isArray(post?.keyTakeaways) && post.keyTakeaways.length) return post.keyTakeaways;
    return tocHeadings.slice(0, 4).map((h) => h.text);
  }, [post?.key_takeaways, post?.keyTakeaways, tocHeadings]);

  const faqList = useMemo(() => {
    if (Array.isArray(post?.faq) && post.faq.length) return post.faq;
    return [];
  }, [post?.faq]);

  const articleCode = post?.article_code || post?.articleCode || null;
  const isAiImage = Boolean(post?.ai_image || post?.aiImage || post?.featured_image?.ai_generated);

  if (!post) return null;

  const location = formatLocation(post);
  const dateStr = formatPublishedDate(post.published_at);
  const readTime = computeReadTime(post);
  const coverFailed = Boolean(post.featured_image?.url && failedUrl === post.featured_image.url);
  const coverSrc =
    !coverFailed && post.featured_image?.url
      ? post.featured_image.url
      : getFallbackImageUrl(post.destination || post.title);

  // Quick Facts strip strictly built from non-empty backend fields
  const quickFacts = [
    location && { icon: MapPin, label: 'Destination', value: location },
    post.region && { icon: Globe2, label: 'Region', value: post.region },
    post.category && { icon: Tag, label: 'Category', value: getShortCategoryLabel(post.category) },
    readTime && { icon: Clock, label: 'Reading Time', value: readTime },
  ].filter(Boolean);

  const articleId =
    post?.article_id ??
    post?.id ??
    (Number(String(post?.post_id || '').split('_').pop()) || null);

  const shareUrl = `${window.location.origin}/#post/${encodeURIComponent(post.slug)}`;

  const handleToggleLike = async () => {
    if (liking) return;
    const nextAction = isLiked ? 'unlike' : 'like';
    const optimisticCount = nextAction === 'like' ? likesCount + 1 : Math.max(0, likesCount - 1);

    // Optimistic UI update so clicking Like responds immediately
    setLikesCount(optimisticCount);
    setIsLiked(nextAction === 'like');
    const liked = loadLikedIds();
    if (nextAction === 'like') liked.add(articleId || post.slug);
    else {
      liked.delete(articleId);
      liked.delete(post.slug);
    }
    saveLikedIds(liked);

    if (!articleId) return;
    setLiking(true);
    try {
      const res = await api.likeArticle(articleId, nextAction);
      if (typeof res?.likes_count === 'number') {
        setLikesCount(res.likes_count);
      }
    } catch {
      // Keep optimistic state if backend is restarting
    } finally {
      setLiking(false);
    }
  };

  const trackShare = async () => {
    if (!articleId) return;
    try {
      const res = await api.shareArticle(articleId);
      if (typeof res?.shares_count === 'number') {
        setSharesCount(res.shares_count);
      }
    } catch {
      // Silent share tracking
    }
  };

  const handleToggleShareMenu = () => {
    setShareOpen((v) => !v);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('link');
      await trackShare();
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleInstagramShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('instagram');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
    window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
    setShareOpen(false);
    await trackShare();
  };

  const handleSocialShare = async (platformUrl) => {
    window.open(platformUrl, '_blank', 'noopener,noreferrer');
    setShareOpen(false);
    await trackShare();
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!articleId || submittingComment) return;
    const name = authorName.trim();
    const body = commentText.trim();
    if (!name || !body) return;
    setSubmittingComment(true);
    setCommentNotice(null);
    try {
      const created = await api.postComment(articleId, name, body);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      setCommentNotice({ type: 'success', text: 'Your comment has been posted!' });
    } catch (err) {
      setCommentNotice({ type: 'error', text: err.message || 'Could not post comment.' });
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Reading Progress Bar pinned at the top of the viewport */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-[var(--wt-mist)] z-50">
        <div
          className="h-full bg-gradient-to-r from-[#7c3aed] to-[#a3e635] transition-[width] duration-75"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Article Sub-Bar */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] px-4 sm:px-5 min-h-12 py-2.5 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-2.5 shadow-[var(--wt-shadow)]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-semibold text-[var(--wt-ink)] hover:text-[var(--wt-teal)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Back to World Tourism</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={liking}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                isLiked
                  ? 'bg-rose-500/15 border-rose-400/50 text-rose-500'
                  : 'spatial-pill text-[var(--text-primary)] hover:border-rose-400'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-[var(--text-secondary)]'}`} />
              <span>{likesCount}</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={handleToggleShareMenu}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full spatial-pill text-xs font-semibold text-[var(--text-primary)] hover:border-[#6A3483] transition-colors cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Share</span>
              </button>

              {shareOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-2xl spatial-glass py-2 z-40 text-[var(--text-primary)]">
                  <button
                    type="button"
                    onClick={() => handleSocialShare(`https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`)}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--wt-ink)] hover:bg-[var(--wt-page)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-[#25D366] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
                    </svg>
                    <span>WhatsApp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSocialShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`)}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--wt-ink)] hover:bg-[var(--wt-page)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-[#1877F2] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12z" />
                    </svg>
                    <span>Facebook</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleInstagramShare}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--wt-ink)] hover:bg-[var(--wt-page)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-[#E4405F] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                    </svg>
                    <span>{copiedLink === 'instagram' ? 'Link Copied for IG!' : 'Instagram'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSocialShare(`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`)}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--wt-ink)] hover:bg-[var(--wt-page)] flex items-center gap-2.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-[var(--wt-ink)] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" />
                    </svg>
                    <span>Twitter (X)</span>
                  </button>
                  <div className="my-1 border-t border-[var(--wt-line)]/70" />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full px-4 py-2 text-left text-xs font-medium text-[var(--wt-ink)] hover:bg-[var(--wt-page)] flex items-center gap-2.5 cursor-pointer"
                  >
                    {copiedLink === 'link' ? <Check className="w-4 h-4 text-[var(--wt-teal)]" /> : <Copy className="w-4 h-4 text-[var(--wt-body)]" />}
                    <span>{copiedLink === 'link' ? 'Link Copied!' : 'Copy Link'}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onToggleBookmark(post)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--wt-surface)] border border-[var(--wt-line)] text-xs font-semibold text-[var(--wt-ink)] hover:border-[var(--wt-teal)] transition-colors cursor-pointer"
            >
              <Bookmark
                className={`w-3.5 h-3.5 ${
                  isBookmarked ? 'fill-[var(--wt-teal)] text-[var(--wt-teal)]' : 'text-[var(--wt-body)]'
                }`}
              />
              <span className="hidden sm:inline">{isBookmarked ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Editorial Reading Column + Desktop Sticky TOC */}
      <article className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="lg:grid lg:grid-cols-[1fr_240px] lg:items-start lg:gap-8">
          <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 sm:p-10 shadow-[var(--wt-shadow)] min-w-0">
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[var(--wt-muted)]">
              <button type="button" onClick={onBack} className="cursor-pointer hover:text-[var(--wt-teal)]">
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              {post.category && (
                <>
                  <span className="text-[var(--wt-teal)]">{getShortCategoryLabel(post.category)}</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
              <span className="truncate max-w-[240px] text-[var(--wt-ink)]">{post.title}</span>
            </nav>

            {/* Story Category & Headline */}
            <header className="mb-7">
              <div className="flex flex-wrap items-center gap-2.5 mb-3">
                {post.category && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--wt-mist)] text-[var(--wt-teal)]">
                    {getShortCategoryLabel(post.category)}
                  </span>
                )}
                <span className="text-xs font-semibold text-[var(--wt-ink)]">World Tourism Desk</span>
                {dateStr && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--wt-muted)] font-medium">
                    <Calendar className="w-3.5 h-3.5" />
                    {dateStr}
                  </span>
                )}
                {readTime && (
                  <span className="inline-flex items-center gap-1 text-xs text-[var(--wt-muted)] font-medium">
                    <Clock className="w-3.5 h-3.5" />
                    {readTime}
                  </span>
                )}
              </div>

              {message && <p role="status">{message}</p>}
              <h1 dir="auto" className="font-heading text-2xl sm:text-4xl font-bold text-[var(--wt-ink)] leading-[1.15] mb-4 break-words">
                {post.title}
              </h1>

              {(post.summary || post.seo?.description) && (
                <p className="text-base sm:text-lg text-[var(--wt-body)] leading-relaxed">
                  {post.summary || post.seo?.description}
                </p>
              )}
            </header>

        {/* Large Cover Photo (right after heading) */}
        <figure className="my-8">
          <div className="w-full aspect-video rounded-[14px] overflow-hidden border border-[var(--wt-line)] bg-[var(--wt-sand)]">
            <img
              src={coverSrc}
              alt={post.featured_image?.alt_text || post.title}
              onError={() => setFailedUrl(post.featured_image?.url || '__fallback__')}
              className="w-full h-full object-cover"
            />
          </div>
          {(isAiImage || post.featured_image?.alt_text) && (
            <figcaption className="text-xs text-[var(--wt-muted)] mt-2.5 flex flex-wrap justify-between gap-2">
              <span>{post.featured_image?.alt_text}</span>
              {isAiImage && <span className="font-semibold text-[var(--wt-teal)]">AI-generated illustration</span>}
            </figcaption>
          )}
        </figure>

        {/* Optional Quick Facts Strip */}
        {quickFacts.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 spatial-pill rounded-2xl p-4 mb-8">
            {quickFacts.map((fact) => {
              const Icon = fact.icon;
              return (
                <div key={fact.label} className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold mb-1">
                    <Icon className="w-3.5 h-3.5 text-[#F2B84B] shrink-0" />
                    <span className="truncate">{fact.label}</span>
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                    {fact.value}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Key Takeaways Box (Mist background) */}
        {keyTakeaways.length > 0 && (
          <div className="mb-8 rounded-[14px] border border-[var(--wt-teal)]/25 bg-[var(--wt-mist)]/50 p-5">
            <h2 className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-[var(--wt-ink)]">
              <Sparkles className="w-4 h-4 text-[var(--wt-teal)]" aria-hidden="true" />
              Key Takeaways
            </h2>
            <ul className="space-y-1.5 text-sm text-[var(--wt-ink)] list-disc pl-5">
              {keyTakeaways.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Body Prose */}
        <div className="leading-relaxed">
          <div dir={localized && ['ar','ur'].includes(language) ? 'rtl' : 'ltr'}><MarkdownArticle markdown={post.body_markdown} /></div>
        </div>

        {/* Optional Gallery */}
        {Array.isArray(post.gallery_images) && post.gallery_images.length > 0 && (
          <section className="mt-12 pt-8 border-t border-[var(--wt-line)]">
            <h2 className="font-editorial text-2xl font-bold text-[var(--wt-ink)] mb-4">
              Destination Gallery
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {post.gallery_images.map((img, i) => (
                <figure
                  key={`${img.url}-${i}`}
                  className="bg-[var(--wt-surface)] border border-[var(--wt-line)] rounded-2xl overflow-hidden"
                >
                  <img
                    src={img.url}
                    alt={img.alt_text || post.destination || 'Gallery view'}
                    loading="lazy"
                    className="w-full h-48 object-cover"
                  />
                  {(img.alt_text || img.attribution) && (
                    <figcaption className="p-3 text-xs text-[var(--wt-body)]">
                      {img.alt_text || img.attribution}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </section>
        )}
        {/* Bottom Like & Share Bar + Reader Comments Section */}
        <section className="mt-12 pt-8 border-t border-[var(--divider)]">
          <div className="flex flex-wrap items-center justify-between gap-4 spatial-pill rounded-2xl p-5 mb-8">
            <div>
              <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                Enjoyed this travel guide?
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Like or share this dispatch with fellow travelers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleLike}
                disabled={liking}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-semibold transition-colors cursor-pointer ${
                  isLiked
                    ? 'bg-rose-50 border-rose-300 text-rose-600'
                    : 'bg-[var(--wt-page)] border-[var(--wt-line)] text-[var(--wt-ink)] hover:border-rose-300'
                }`}
              >
                <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-[var(--wt-body)]'}`} />
                <span>{isLiked ? 'Liked' : 'Like'} ({likesCount})</span>
              </button>

              <button
                type="button"
                onClick={() => handleSocialShare(`https://wa.me/?text=${encodeURIComponent(`${post.title} ${shareUrl}`)}`)}
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
                className="w-9 h-9 rounded-full border border-[var(--wt-line)] bg-[var(--wt-page)] hover:border-[#25D366] text-[#25D366] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleSocialShare(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`)}
                title="Share on Facebook"
                aria-label="Share on Facebook"
                className="w-9 h-9 rounded-full border border-[var(--wt-line)] bg-[var(--wt-page)] hover:border-[#1877F2] text-[#1877F2] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleInstagramShare}
                title="Share on Instagram"
                aria-label="Share on Instagram"
                className="w-9 h-9 rounded-full border border-[var(--wt-line)] bg-[var(--wt-page)] hover:border-[#E4405F] text-[#E4405F] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleSocialShare(`https://twitter.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`)}
                title="Share on X (Twitter)"
                aria-label="Share on X (Twitter)"
                className="w-9 h-9 rounded-full border border-[var(--wt-line)] bg-[var(--wt-page)] hover:border-[var(--wt-ink)] text-[var(--wt-ink)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--wt-teal)] text-white text-sm font-semibold hover:bg-[#0F766E] transition-colors cursor-pointer"
              >
                {copiedLink === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedLink === 'link' ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          {/* Reader Comments */}
          <div id="comments-section" className="spatial-pill rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-5">
              <MessageSquare className="w-5 h-5 text-[var(--accent)]" />
              <h2 className="font-editorial text-2xl font-bold text-[var(--text-primary)]">
                Reader Comments ({comments.length})
              </h2>
            </div>

            <form onSubmit={handleCommentSubmit} className="space-y-3 mb-6">
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name"
                maxLength={120}
                required
                style={{ background: 'var(--input-bg)' }}
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--pill-border)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#6A3483]"
              />
              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share your thoughts, travel tips, or questions..."
                rows={3}
                maxLength={2000}
                required
                style={{ background: 'var(--input-bg)' }}
                className="w-full px-4 py-2.5 rounded-xl border border-[var(--pill-border)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[#6A3483]"
              />
              <div className="flex items-center justify-between gap-3">
                {commentNotice ? (
                  <span className={`text-xs font-medium ${commentNotice.type === 'error' ? 'text-rose-600' : 'text-[var(--wt-teal)]'}`}>
                    {commentNotice.text}
                  </span>
                ) : <span />}
                <button
                  type="submit"
                  disabled={submittingComment}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[var(--wt-ink)] text-white text-xs font-semibold hover:bg-[var(--wt-teal)] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submittingComment ? 'Posting...' : 'Post Comment'}
                </button>
              </div>
            </form>

            {commentsLoading ? (
              <p className="text-sm text-[var(--wt-body)]">Loading comments...</p>
            ) : comments.length === 0 ? (
              <p className="text-sm text-[var(--wt-body)]">No comments yet. Be the first to share your experience!</p>
            ) : (
              <div className="space-y-4">
                {comments.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl bg-[var(--wt-page)] border border-[var(--wt-line)]/80">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-semibold text-[var(--wt-ink)]">{c.author_name}</span>
                      <span className="text-xs text-[var(--wt-body)]">
                        {new Date(c.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-[#3F3A36] whitespace-pre-line">{c.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* FAQ Accordion (if present) */}
        {faqList.length > 0 && (
          <section className="mt-10 pt-8 border-t border-[var(--wt-line)]" aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="font-heading text-xl font-bold text-[var(--wt-ink)] mb-4">
              Frequently Asked Questions
            </h2>
            <div className="space-y-2.5">
              {faqList.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-sand)]/60 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left text-sm font-semibold text-[var(--wt-ink)]"
                    >
                      <span>{item.q || item.question}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 text-[var(--wt-teal)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-sm text-[var(--wt-body)] leading-relaxed">
                        {item.a || item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Tags & Article Code */}
        {(Array.isArray(post.tags) && post.tags.length > 0) || articleCode ? (
          <div className="mt-8 pt-6 border-t border-[var(--wt-line)] flex flex-wrap items-center justify-between gap-3">
            {Array.isArray(post.tags) && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {post.tags.map((t) => (
                  <span key={t} className="rounded-full bg-[var(--wt-mist)]/60 px-3 py-1 text-xs font-semibold text-[var(--wt-teal)]">
                    #{t}
                  </span>
                ))}
              </div>
            )}
            {articleCode && (
              <p className="text-xs font-mono text-[var(--wt-muted)]">Article code: {articleCode}</p>
            )}
          </div>
        ) : null}
        </div>

        {/* Desktop Sticky Table of Contents */}
        {tocHeadings.length > 0 && (
          <aside className="hidden lg:block lg:sticky lg:top-28 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 shadow-[var(--wt-shadow)]">
            <h2 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold uppercase tracking-wider text-[var(--wt-teal)]">
              <List className="w-4 h-4" aria-hidden="true" />
              On this page
            </h2>
            <ul className="space-y-2 text-sm">
              {tocHeadings.map((h) => (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const headings = document.querySelectorAll('article h2');
                      const target = Array.from(headings).find((el) => el.textContent?.trim() === h.text);
                      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="cursor-pointer text-left text-[var(--wt-body)] hover:text-[var(--wt-teal)] transition-colors line-clamp-2"
                  >
                    {h.text}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
        </div>
      </article>

      {/* Related Stories Section */}
      {relatedPosts.length > 0 && (
        <section className="py-12">
          <div className="max-w-5xl mx-auto px-4 sm:px-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-[var(--wt-ink)]">
                Related Stories
              </h2>
              <button
                type="button"
                onClick={onBack}
                className="text-sm font-semibold text-[var(--wt-teal)] hover:underline cursor-pointer"
              >
                Explore all stories
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {relatedPosts.map((item) => {
                const relImg =
                  item.featured_image?.url ||
                  getFallbackImageUrl(item.destination || item.title);
                const relDate = formatPublishedDate(item.published_at);

                return (
                  <article
                    key={item.slug}
                    onClick={() => onOpenPost(item)}
                    className={`group spatial-card rounded-3xl overflow-hidden cursor-pointer flex flex-col ${getCategoryStyle(item.category).card}`}
                  >
                    <div className="h-40 overflow-hidden bg-[var(--wt-line)]/40">
                      <img
                        src={relImg}
                        alt={item.featured_image?.alt_text || item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        {item.category && (
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold mb-1.5 ${getCategoryStyle(item.category).badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${getCategoryStyle(item.category).dot}`} />
                            {getShortCategoryLabel(item.category)}
                          </span>
                        )}
                        <h3 className="font-editorial text-base font-bold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
                          {item.title}
                        </h3>
                      </div>
                      {relDate && (
                        <span className="text-xs text-[var(--text-secondary)] mt-3 block">
                          {relDate}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
