import React from 'react';
import { Bookmark, MapPin, Trash2, X } from 'lucide-react';
import { formatLocation, formatPublishedDate, getFallbackImageUrl } from '../utils/editorial';

export default function BookmarksDrawer({
  isOpen,
  bookmarks = [],
  onClose,
  onSelectPost,
  onRemoveBookmark,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md spatial-glass h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[var(--divider)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bookmark className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="font-editorial text-xl font-bold text-[var(--text-primary)]">
              Saved Stories ({bookmarks.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved stories"
            className="p-1.5 rounded-full hover:bg-[var(--accent-soft)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {bookmarks.length === 0 ? (
            <div className="text-center py-14 px-4 spatial-card rounded-2xl">
              <Bookmark className="w-8 h-8 text-[var(--accent)]/50 mx-auto mb-3" />
              <p className="font-editorial text-lg font-semibold text-[var(--text-primary)] mb-1">
                No saved stories yet
              </p>
              <p className="text-sm text-[var(--text-secondary)]">
                Tap the bookmark icon on any dispatch to save it for later reading.
              </p>
            </div>
          ) : (
            bookmarks.map((item) => {
              const loc = formatLocation(item);
              const dateStr = formatPublishedDate(item.published_at);
              const imgUrl =
                item.featured_image?.url ||
                getFallbackImageUrl(item.destination || item.title);

              return (
                <div
                  key={item.slug}
                  className="spatial-card rounded-2xl p-3 flex gap-3.5 items-center"
                >
                  <img
                    src={imgUrl}
                    alt={item.title}
                    onClick={() => {
                      onSelectPost(item);
                      onClose();
                    }}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 cursor-pointer"
                  />

                  <div
                    onClick={() => {
                      onSelectPost(item);
                      onClose();
                    }}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    {item.category && (
                      <span className="text-[11px] font-semibold text-[#0D9488] block truncate">
                        {item.category}
                      </span>
                    )}
                    <h3 className="font-editorial text-sm font-bold text-[#1C1917] line-clamp-2 leading-snug mt-0.5">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 text-[11px] text-[#57534E] mt-1.5">
                      {loc && (
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#0D9488]" />
                          {loc}
                        </span>
                      )}
                      {dateStr && <span className="shrink-0">· {dateStr}</span>}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(item)}
                    aria-label="Remove bookmark"
                    className="p-2 rounded-full text-[#57534E] hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
