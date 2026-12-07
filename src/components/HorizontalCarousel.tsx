import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { MediaType, TmdbMediaItem } from '../types/cineverse';
import { MediaCard } from './MediaCard';

interface HorizontalCarouselProps {
  title: string;
  subtitle?: string;
  items: TmdbMediaItem[];
  forcedMediaType?: MediaType;
  loading?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

export function HorizontalCarousel({
  title,
  subtitle,
  items,
  forcedMediaType,
  loading = false,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onSelectMedia,
  onRequireAuth,
}: HorizontalCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.max(320, el.clientWidth * 0.75);
    el.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    });
  };

  return (
    <section className="mb-8">
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => scrollBy('left')}
            aria-label={`Scroll ${title} left`}
            className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scrollBy('right')}
            aria-label={`Scroll ${title} right`}
            className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="space-y-2 animate-pulse">
              <div className="aspect-[2/3] rounded-2xl bg-slate-200/70 dark:bg-white/10" />
              <div className="h-3.5 w-3/4 rounded bg-slate-200/70 dark:bg-white/10" />
              <div className="h-3 w-1/2 rounded bg-slate-200/70 dark:bg-white/10" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl glass-card p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No titles available in this category right now.
        </div>
      ) : (
        <div
          ref={scrollerRef}
          className="flex items-start gap-4 overflow-x-auto no-scrollbar pb-2 scroll-smooth"
        >
          {items.map((item) => (
            <div key={`${forcedMediaType || item.media_type || 'm'}_${item.id}`} className="w-[148px] sm:w-[166px] shrink-0">
              <MediaCard
                item={item}
                forcedMediaType={forcedMediaType}
                onSelect={onSelectMedia}
                onRequireAuth={onRequireAuth}
              />
            </div>
          ))}
          {hasMore && onLoadMore && (
            <button
              onClick={onLoadMore}
              disabled={loadingMore}
              className="w-[148px] sm:w-[166px] aspect-[2/3] rounded-2xl shrink-0 glass-card border-dashed border-slate-300/80 dark:border-white/15 hover:border-[#E50914] flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 hover:text-[#E50914] transition-colors cursor-pointer"
            >
              <Plus className="w-6 h-6" />
              <span className="text-xs font-semibold">
                {loadingMore ? 'Loading...' : 'Load More'}
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
