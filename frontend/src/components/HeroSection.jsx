import React, { useEffect, useState } from 'react';
import { Bookmark, MapPin, Calendar, Clock, ArrowUpRight } from 'lucide-react';
import {
  computeReadTime,
  formatLocation,
  formatPublishedDate,
  getExcerpt,
  getFallbackImageUrl,
} from '../utils/editorial';
import { getShortCategoryLabel, getCategoryStyle } from '../utils/categories';
import PostEngagementBar from './PostEngagementBar';

export default function HeroSection({ post, isBookmarked, onToggleBookmark, onOpenPost, onOpenComments }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [post?.slug, post?.featured_image?.url]);

  if (!post) return null;

  const fallbackImg = getFallbackImageUrl();
  const coverSrc = !imgError && post.featured_image?.url ? post.featured_image.url : fallbackImg;
  const location = formatLocation(post);
  const dateStr = formatPublishedDate(post.published_at);
  const readTime = computeReadTime(post);
  const excerpt = getExcerpt(post, 190);

  return (
    <section aria-label="Featured Story" className="mb-10">
      <article className="group relative w-full min-h-[400px] sm:min-h-[490px] rounded-[28px] overflow-hidden border border-white/80 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.28)] bg-slate-900">
        {/* Background Cover Image */}
        <img
          src={coverSrc}
          alt={post.featured_image?.alt_text || post.title}
          onError={() => setImgError(true)}
          onClick={() => onOpenPost(post)}
          className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-700 cursor-pointer"
        />

        {/* Subtle Bottom Dark Gradient Overlay */}
        <div
          onClick={() => onOpenPost(post)}
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/35 to-transparent cursor-pointer"
        />

        {/* Bottom Floating Spatial Glass Content Dock */}
        <div className="relative z-10 flex flex-col justify-end min-h-[400px] sm:min-h-[490px] p-4 sm:p-7">
          <div
            onClick={() => onOpenPost(post)}
            className="spatial-glass-dark rounded-3xl p-5 sm:p-7 max-w-3xl cursor-pointer"
          >
          <div className="flex flex-wrap items-center gap-2.5 mb-3">
            {post.category && (
              <span className={`px-3 py-1 rounded-full text-xs font-semibold tracking-wide ${getCategoryStyle(post.category).solid}`}>
                {getShortCategoryLabel(post.category)}
              </span>
            )}
            {post.region && (
              <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-medium">
                {post.region}
              </span>
            )}
          </div>

          <h1 className="font-editorial text-2xl sm:text-4xl lg:text-[42px] font-bold text-[#FFF8F1] leading-[1.15] mb-3 group-hover:text-[#F2B84B] transition-colors">
            {post.title}
          </h1>

          {excerpt && (
            <p className="text-white/85 text-sm sm:text-base leading-relaxed max-w-2xl mb-4 line-clamp-2">
              {excerpt}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-white/80">
            {location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#F2B84B]" />
                {location}
              </span>
            )}
            {dateStr && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F2B84B]" />
                {dateStr}
              </span>
            )}
            {readTime && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#F2B84B]" />
                {readTime}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-[#F2B84B] font-semibold ml-auto">
              Read Story
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <PostEngagementBar
            post={post}
            isBookmarked={isBookmarked}
            onToggleBookmark={onToggleBookmark}
            onOpenComments={onOpenComments}
            variant="dark"
          />
          </div>
        </div>
      </article>
    </section>
  );
}
