import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MOVIE_GENRES, TmdbApiError, TV_GENRES, tmdbService } from '../services/tmdb';
import type { MediaType, TmdbMediaItem } from '../types/cineverse';
import { MediaCard } from '../components/MediaCard';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { IconDiscover } from '../components/CineIcons';

interface DiscoverPageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

export function DiscoverPage({ onSelectMedia, onRequireAuth }: DiscoverPageProps) {
  const { settings } = useAuth();
  const lang = settings?.language || 'en-US';

  const [mediaFilter, setMediaFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [selectedGenreId, setSelectedGenreId] = useState<number | null>(null);
  const [items, setItems] = useState<TmdbMediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const loadItems = async (nextPage: number, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);

    try {
      let res;
      if (mediaFilter === 'movie') {
        res = selectedGenreId
          ? await tmdbService.discoverMoviesByGenre(selectedGenreId, nextPage, lang)
          : await tmdbService.getPopularMovies(nextPage, lang);
      } else if (mediaFilter === 'tv') {
        res = selectedGenreId
          ? await tmdbService.discoverTvByGenre(selectedGenreId, nextPage, lang)
          : await tmdbService.getPopularTv(nextPage, lang);
      } else {
        res = await tmdbService.getTrendingAllDay(nextPage, lang);
      }

      const filtered = res.results.filter((r) => r.media_type !== 'person');
      setItems((prev) =>
        append
          ? [...prev, ...filtered.filter((n) => !prev.some((e) => e.id === n.id))]
          : filtered,
      );
      setPage(nextPage);
      setTotalPages(res.total_pages);
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({ message: 'Unable to load discovery catalog.', isMissing: false });
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadItems(1, false);
  }, [mediaFilter, selectedGenreId, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeGenres = mediaFilter === 'tv' ? TV_GENRES : MOVIE_GENRES;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
            <IconDiscover active className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
              Discover
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter trending cinema and television by genre and format
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-2xl glass-card self-start">
          {[
            { id: 'all', label: 'All Trending' },
            { id: 'movie', label: 'Movies' },
            { id: 'tv', label: 'TV Shows' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setMediaFilter(tab.id as 'all' | 'movie' | 'tv');
                setSelectedGenreId(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mediaFilter === tab.id
                  ? 'bg-[#E50914] text-white'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#151924] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mediaFilter !== 'all' && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5">
          <button
            onClick={() => setSelectedGenreId(null)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              selectedGenreId === null
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                : 'glass-card text-slate-600 dark:text-slate-300'
            }`}
          >
            All Genres
          </button>
          {activeGenres.map((g) => (
            <button
              key={g.id}
              onClick={() => setSelectedGenreId(g.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                selectedGenreId === g.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                  : 'glass-card text-slate-600 dark:text-slate-300'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      {error && (
        <TmdbStatusBanner
          error={error.message}
          isMissingCredentials={error.isMissing}
          onRetry={() => loadItems(1, false)}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-2 animate-pulse">
              <div className="aspect-[2/3] rounded-2xl bg-slate-200 dark:bg-white/10" />
              <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-white/10" />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {items.map((item) => (
              <MediaCard
                key={`${item.media_type || mediaFilter}_${item.id}`}
                item={item}
                forcedMediaType={mediaFilter === 'all' ? undefined : mediaFilter}
                onSelect={onSelectMedia}
                onRequireAuth={onRequireAuth}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="mt-8 flex justify-center">
              <button
                onClick={() => loadItems(page + 1, true)}
                disabled={loadingMore}
                className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {loadingMore ? 'Loading more...' : 'Load More Titles'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
