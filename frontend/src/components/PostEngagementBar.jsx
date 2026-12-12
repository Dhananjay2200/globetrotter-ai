import React, { useEffect, useRef, useState } from 'react';
import { Heart, MessageSquare, Share2, Bookmark, Check, Copy } from 'lucide-react';
import { api } from '../services/api';

let _siteSharePromise = null;
function fetchShareConfig() {
  if (!_siteSharePromise) {
    _siteSharePromise = fetch('/api/v1/admin-ops/public/site-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.share || null)
      .catch(() => null);
  }
  return _siteSharePromise;
}

function resolveShareLink(template, fallback, vars) {
  const raw = (template || '').trim() || fallback;
  return raw
    .replaceAll('{url}', encodeURIComponent(vars.url))
    .replaceAll('{title}', encodeURIComponent(vars.title))
    .replaceAll('{text}', encodeURIComponent(vars.text));
}

export const LIKED_POSTS_KEY = 'world_tourist_liked_articles';

export function loadLikedIds() {
  try {
    const raw = localStorage.getItem(LIKED_POSTS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function saveLikedIds(setObj) {
  try {
    localStorage.setItem(LIKED_POSTS_KEY, JSON.stringify(Array.from(setObj)));
  } catch {
    // Ignore storage errors
  }
}

export function resolveArticleId(post) {
  if (!post) return null;
  if (post.article_id) return post.article_id;
  if (post.id) return post.id;
  const tail = Number(String(post.post_id || '').split('_').pop());
  return Number.isFinite(tail) && tail > 0 ? tail : null;
}

export default function PostEngagementBar({
  post,
  isBookmarked,
  onToggleBookmark,
  onOpenComments,
  variant = 'light', // 'light' | 'dark'
}) {
  const articleId = resolveArticleId(post);
  const likeKey = articleId || post?.slug;

  const [isLiked, setIsLiked] = useState(() => Boolean(likeKey && loadLikedIds().has(likeKey)));
  const [likesCount, setLikesCount] = useState(() => {
    const base = Number(post?.likes_count || 0);
    const liked = Boolean(likeKey && loadLikedIds().has(likeKey));
    return liked && base === 0 ? 1 : base;
  });
  const [liking, setLiking] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareCfg, setShareCfg] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchShareConfig().then((s) => { if (active && s) setShareCfg(s); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const liked = Boolean(likeKey && loadLikedIds().has(likeKey));
    const base = Number(post?.likes_count || 0);
    setIsLiked(liked);
    setLikesCount(liked && base === 0 ? 1 : base);
  }, [likeKey, post?.likes_count]);

  useEffect(() => {
    if (!shareOpen) return;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShareOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [shareOpen]);

  if (!post) return null;

  const shareUrl = `${window.location.origin}/#post/${encodeURIComponent(post.slug)}`;
  const isDark = variant === 'dark';

  const handleToggleLike = async (e) => {
    e.stopPropagation();
    if (liking) return;
    const nextAction = isLiked ? 'unlike' : 'like';
    const nextCount = nextAction === 'like' ? likesCount + 1 : Math.max(0, likesCount - 1);

    setIsLiked(nextAction === 'like');
    setLikesCount(nextCount);
    const liked = loadLikedIds();
    if (nextAction === 'like' && likeKey) liked.add(likeKey);
    else if (likeKey) liked.delete(likeKey);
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
      await api.shareArticle(articleId);
    } catch {
      // Silent share tracking
    }
  };

  const handleSocialShare = async (e, url) => {
    e.stopPropagation();
    window.open(url, '_blank', 'noopener,noreferrer');
    setShareOpen(false);
    await trackShare();
  };

  const handleInstagram = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('instagram');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
    window.open(resolveShareLink(shareCfg?.instagram, 'https://www.instagram.com/', {
      url: shareUrl,
      title: post.title || '',
      text: `${post.title || ''} ${shareUrl}`,
    }), '_blank', 'noopener,noreferrer');
    setShareOpen(false);
    await trackShare();
  };

  const handleCopy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink('link');
      setTimeout(() => setCopiedLink(false), 2000);
      await trackShare();
    } catch {}
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`flex items-center justify-between gap-2 pt-2.5 mt-2 border-t ${
        isDark ? 'border-white/20 text-white' : 'border-[var(--divider)] text-[var(--text-secondary)]'
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Like Button + Count (high-visibility pill) */}
        <button
          type="button"
          onClick={handleToggleLike}
          disabled={liking}
          aria-label={isLiked ? 'Unlike story' : 'Like story'}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            isLiked
              ? 'bg-rose-500/20 text-rose-500 border border-rose-500/40'
              : isDark
              ? 'bg-white/10 text-white hover:bg-rose-500/20 hover:text-rose-300 border border-white/20'
              : 'bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 border border-rose-500/25'
          }`}
        >
          <Heart
            strokeWidth={2.2}
            className={`w-4 h-4 shrink-0 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`}
          />
          <span>{likesCount}</span>
        </button>

        {/* Comment Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenComments?.(post);
          }}
          aria-label="Comment on story"
          className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
            isDark ? 'text-white/90 hover:text-[#F2B84B]' : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span className="hidden sm:inline">Comment</span>
        </button>

        {/* Share Button (Icons Dropdown, NO share counter shown) */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShareOpen((v) => !v);
            }}
            aria-label="Share story"
            className={`inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
              isDark ? 'text-white/90 hover:text-[#F2B84B]' : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {shareOpen && (
            <div className="absolute left-0 bottom-8 w-48 rounded-2xl spatial-glass py-2 z-50 text-[var(--text-primary)]">
              <button
                type="button"
                onClick={(e) => handleSocialShare(e, resolveShareLink(shareCfg?.whatsapp, 'https://wa.me/?text={text}', { url: shareUrl, title: post.title || '', text: `${post.title} ${shareUrl}` }))}
                className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#25D366] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.2-4.96-4.4-.14-.2-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.15.12.32.02.52-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.3 2.33 1.44.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.65-.15.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.7-.17 1.38z" />
                </svg>
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleSocialShare(e, resolveShareLink(shareCfg?.facebook, 'https://www.facebook.com/sharer/sharer.php?u={url}', { url: shareUrl, title: post.title || '', text: `${post.title} ${shareUrl}` }))}
                className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#1877F2] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.13 8.44 9.88v-6.99H7.9v-2.89h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.77l-.44 2.89h-2.33v6.99C18.34 21.13 22 16.99 22 12z" />
                </svg>
                <span>Facebook</span>
              </button>
              <button
                type="button"
                onClick={handleInstagram}
                className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#E4405F] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
                </svg>
                <span>{copiedLink === 'instagram' ? 'Copied for IG!' : 'Instagram'}</span>
              </button>
              <button
                type="button"
                onClick={(e) => handleSocialShare(e, resolveShareLink(shareCfg?.x, 'https://twitter.com/intent/tweet?text={title}&url={url}', { url: shareUrl, title: post.title || '', text: `${post.title} ${shareUrl}` }))}
                className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 text-[#1C1917] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M18.244 2H21.5l-7.11 8.13L22.75 22h-6.54l-5.12-6.7L5.23 22H1.97l7.6-8.69L1.5 2h6.7l4.63 6.12L18.244 2zm-1.14 18h1.8L7.23 3.9H5.3L17.104 20z" />
                </svg>
                <span>Twitter (X)</span>
              </button>
              <div className="my-1 border-t border-[#E5E7EB]/70" />
              <button
                type="button"
                onClick={handleCopy}
                className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-[#FAF9F6] flex items-center gap-2.5 cursor-pointer"
              >
                {copiedLink === 'link' ? <Check className="w-4 h-4 text-[#0D9488]" /> : <Copy className="w-4 h-4 text-[#57534E]" />}
                <span>{copiedLink === 'link' ? 'Link Copied!' : 'Copy Link'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Save / Bookmark */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleBookmark?.(post);
        }}
        aria-label={isBookmarked ? 'Remove bookmark' : 'Save story'}
        className={`p-1 rounded-full transition-colors cursor-pointer ${
          isDark ? 'text-white/90 hover:text-[#F2B84B]' : 'text-[var(--text-secondary)] hover:text-[var(--accent)]'
        }`}
      >
        <Bookmark
          className={`w-4 h-4 ${
            isBookmarked ? 'fill-[#F2B84B] text-[#F2B84B]' : ''
          }`}
        />
      </button>
    </div>
  );
}
