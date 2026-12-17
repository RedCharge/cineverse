import React, { useEffect, useRef, useState } from 'react';
import { Film, Loader2, Search, X } from 'lucide-react';
import { tmdbService, getMediaTitle, getMediaYear, getTmdbImageUrl } from '../services/tmdb';
import type { MediaType, TmdbMediaItem } from '../types/cineverse';
import { MediaImage } from './MediaImage';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onNavigateDiscover: () => void;
}

export function SearchModal({
  isOpen,
  onClose,
  onSelectMedia,
  onNavigateDiscover,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbMediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await tmdbService.searchMulti(trimmed);
        if (active) {
          setResults(res.results.filter((r) => r.media_type !== 'person'));
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-24 px-4 pb-10 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#161821] border border-slate-200 dark:border-white/10 rounded-3xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Header Input */}
        <div className="flex items-center px-5 py-4 border-b border-slate-100 dark:border-white/[0.08]">
          <Search className="w-5 h-5 text-slate-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, TV shows, Nollywood..."
            className="w-full bg-transparent text-base sm:text-lg font-medium text-[#151924] dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {loading && <Loader2 className="w-5 h-5 text-[#E50914] animate-spin ml-2 shrink-0" />}
          <button
            onClick={onClose}
            className="ml-3 w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label="Close search"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results list */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2">
          {query.trim() && !loading && results.length === 0 && (
            <div className="py-12 text-center text-slate-500 dark:text-slate-400 text-sm">
              No matching titles found for &ldquo;{query}&rdquo;.
            </div>
          )}

          {!query.trim() && (
            <div className="py-10 text-center">
              <Film className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Type a movie or TV show title to search instantly
              </p>
              <button
                onClick={() => {
                  onClose();
                  onNavigateDiscover();
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                Browse Popular &amp; Discover Feed
              </button>
            </div>
          )}

          {results.map((item) => {
            const mTitle = getMediaTitle(item);
            const mYear = getMediaYear(item);
            const poster = item.poster_path ? getTmdbImageUrl(item.poster_path, 'w185') : null;
            const mt: MediaType = item.media_type === 'tv' ? 'tv' : 'movie';

            return (
              <div
                key={`${mt}_${item.id}`}
                onClick={() => {
                  onSelectMedia(item.id, mt);
                  onClose();
                }}
                className="flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-slate-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer group"
              >
                <div className="w-12 h-16 rounded-xl bg-slate-200 dark:bg-white/10 overflow-hidden shrink-0">
                  <MediaImage
                    src={poster}
                    alt={mTitle}
                    fallbackType="media"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs uppercase font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 font-bold">
                      {mt === 'tv' ? 'TV Show' : 'Movie'}
                    </span>
                    {mYear && (
                      <span className="text-xs text-slate-400 font-mono">{mYear}</span>
                    )}
                  </div>
                  <h4 className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                    {mTitle}
                  </h4>
                  {item.overview && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.overview}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
