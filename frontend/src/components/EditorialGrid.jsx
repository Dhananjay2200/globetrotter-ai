import React, { useEffect, useState } from 'react';
import { Bookmark, MapPin, Calendar } from 'lucide-react';
import {
  formatLocation,
  formatPublishedDate,
  getExcerpt,
  getFallbackImageUrl,
} from '../utils/editorial';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';
import PostEngagementBar from './PostEngagementBar';

function CardImage({ post, className }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [post?.slug, post?.featured_image?.url]);

  const src =
    !failed && post.featured_image?.url
      ? post.featured_image.url
      : getFallbackImageUrl();

  return (
    <img
      src={src}
      alt={post.featured_image?.alt_text || post.title}
      onError={() => setFailed(true)}
      loading="lazy"
      className={className}
    />
  );
}

function LargeEditorialCard({ post, isBookmarked, onToggleBookmark, onOpenPost, onOpenComments }) {
  const dateStr = formatPublishedDate(post.published_at);
  const location = formatLocation(post);
  const excerpt = getExcerpt(post, 150);

  return (
    <article
      onClick={() => onOpenPost(post)}
      className={`group spatial-card rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer h-full ${getCategoryStyle(post.category).card}`}
    >
      <div>
        <div className="relative h-60 sm:h-72 m-2.5 rounded-2xl overflow-hidden bg-slate-100">
          <CardImage
            post={post}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        </div>

        <div className="p-6">
          {post.category && (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold mb-3 ${getCategoryStyle(post.category).badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${getCategoryStyle(post.category).dot}`} />
              {getShortCategoryLabel(post.category)}
            </span>
          )}
          <h3 className="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug mb-2.5 group-hover:text-[var(--accent)] transition-colors">
            {post.title}
          </h3>
          {excerpt && (
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-3">
              {excerpt}
            </p>
          )}
        </div>
      </div>

      <div className="px-6 pb-4 pt-2 flex flex-col border-t border-[var(--divider)]">
        <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#F2B84B]" />
              {location}
            </span>
          )}
          {dateStr && (
            <span className="inline-flex items-center gap-1 ml-auto">
              <Calendar className="w-3.5 h-3.5" />
              {dateStr}
            </span>
          )}
        </div>
        <PostEngagementBar
          post={post}
          isBookmarked={isBookmarked}
          onToggleBookmark={onToggleBookmark}
          onOpenComments={onOpenComments}
        />
      </div>
    </article>
  );
}

function CompactHorizontalCard({ post, isBookmarked, onToggleBookmark, onOpenPost, onOpenComments }) {
  const dateStr = formatPublishedDate(post.published_at);
  const location = formatLocation(post);

  return (
    <article
      onClick={() => onOpenPost(post)}
      className={`group spatial-card rounded-3xl p-3.5 sm:p-4 flex items-stretch gap-4 cursor-pointer ${getCategoryStyle(post.category).card}`}
    >
      <div className="w-28 sm:w-32 h-24 sm:h-28 rounded-xl overflow-hidden bg-[#FAF9F6] shrink-0">
        <CardImage
          post={post}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            {post.category ? (
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold truncate ${getCategoryStyle(post.category).badge}`}>
                <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getCategoryStyle(post.category).dot}`} />
                <span className="truncate">{getShortCategoryLabel(post.category)}</span>
              </span>
            ) : (
              <span />
            )}
          </div>

          <h3 className="font-editorial text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug line-clamp-2 group-hover:text-[var(--accent)] transition-colors">
            {post.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)] mt-2">
          {location && (
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-[#F2B84B] shrink-0" />
              <span className="truncate">{location}</span>
            </span>
          )}
          {dateStr && (
            <span className="inline-flex items-center gap-1 shrink-0">
              <Calendar className="w-3 h-3" />
              {dateStr}
            </span>
          )}
        </div>
        <PostEngagementBar
          post={post}
          isBookmarked={isBookmarked}
          onToggleBookmark={onToggleBookmark}
          onOpenComments={onOpenComments}
        />
      </div>
    </article>
  );
}

export default function EditorialGrid({
  posts,
  isBookmarked,
  onToggleBookmark,
  onOpenPost,
  onOpenComments,
}) {
  if (!posts || posts.length === 0) return null;

  // Group into balanced bento sections: 1 lead card + up to 3 compact horizontal cards,
  // then alternating standard / asymmetric rows so the grid stays varied.
  const leadFeatured = posts[0];
  const sideStack = posts.slice(1, 4);
  const remaining = posts.slice(4);

  return (
    <section aria-label="Editorial Stories" className="space-y-8">
      {/* Top Asymmetric Bento Block */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className={`${sideStack.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} min-w-0`}>
          <LargeEditorialCard
            post={leadFeatured}
            isBookmarked={isBookmarked(leadFeatured.slug)}
            onToggleBookmark={onToggleBookmark}
            onOpenPost={onOpenPost}
            onOpenComments={onOpenComments}
          />
        </div>

        {sideStack.length > 0 && (
          <div className="lg:col-span-5 flex flex-col justify-between gap-4 min-w-0">
            {sideStack.map((item) => (
              <CompactHorizontalCard
                key={item.slug}
                post={item}
                isBookmarked={isBookmarked(item.slug)}
                onToggleBookmark={onToggleBookmark}
                onOpenPost={onOpenPost}
                onOpenComments={onOpenComments}
              />
            ))}
          </div>
        )}
      </div>

      {/* Remaining Editorial Mix */}
      {remaining.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {remaining.map((post, idx) =>
            idx % 5 === 0 ? (
              <div key={post.slug} className="md:col-span-2 lg:col-span-2 min-w-0">
                <LargeEditorialCard
                  post={post}
                  isBookmarked={isBookmarked(post.slug)}
                  onToggleBookmark={onToggleBookmark}
                  onOpenPost={onOpenPost}
                  onOpenComments={onOpenComments}
                />
              </div>
            ) : (
              <div key={post.slug} className="md:col-span-1 min-w-0">
                <LargeEditorialCard
                  post={post}
                  isBookmarked={isBookmarked(post.slug)}
                  onToggleBookmark={onToggleBookmark}
                  onOpenPost={onOpenPost}
                  onOpenComments={onOpenComments}
                />
              </div>
            )
          )}
        </div>
      )}
    </section>
  );
}
