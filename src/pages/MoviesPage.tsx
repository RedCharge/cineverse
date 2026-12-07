import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { MOVIE_GENRES, TmdbApiError, tmdbService } from '../services/tmdb';
import type { MediaType, TmdbMediaItem, TmdbPaginatedResponse } from '../types/cineverse';
import { HorizontalCarousel } from '../components/HorizontalCarousel';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { IconMovies } from '../components/CineIcons';

interface MoviesPageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

interface RowState {
  key: string;
  title: string;
  items: TmdbMediaItem[];
  page: number;
  totalPages: number;
  loading: boolean;
  loadingMore: boolean;
  fetcher: (page: number) => Promise<TmdbPaginatedResponse<TmdbMediaItem>>;
}

export function MoviesPage({ onSelectMedia, onRequireAuth }: MoviesPageProps) {
  const { settings } = useAuth();
  const lang = settings?.language || 'en-US';
  const region = settings?.country || 'US';

  const [selectedGenre, setSelectedGenre] = useState<number | 'all'>('all');
  const [rows, setRows] = useState<RowState[]>([]);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const buildRows = (): Omit<RowState, 'items' | 'page' | 'totalPages' | 'loading' | 'loadingMore'>[] => {
    const core = [
      { key: 'trending_day', title: 'Trending Today', fetcher: (p: number) => tmdbService.getTrendingAllDay(p, lang) },
      { key: 'trending_week', title: 'Trending This Week', fetcher: (p: number) => tmdbService.getTrendingMoviesWeek(p, lang) },
      { key: 'popular', title: 'Popular Movies', fetcher: (p: number) => tmdbService.getPopularMovies(p, lang) },
      { key: 'top_rated', title: 'Top Rated', fetcher: (p: number) => tmdbService.getTopRatedMovies(p, lang) },
      { key: 'upcoming', title: 'Upcoming Movies', fetcher: (p: number) => tmdbService.getUpcomingMovies(p, lang, region) },
      { key: 'now_playing', title: 'Now Playing', fetcher: (p: number) => tmdbService.getNowPlayingMovies(p, lang, region) },
    ];
    const genres = MOVIE_GENRES.filter((g) => g.id !== 18).map((g) => ({
      key: `genre_${g.id}`,
      title: g.name,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(g.id, p, lang),
    }));
    return [...core, ...genres];
  };

  const loadAll = async () => {
    setError(null);
    const definitions = buildRows();
    setRows(
      definitions.map((d) => ({
        ...d,
        items: [],
        page: 1,
        totalPages: 1,
        loading: true,
        loadingMore: false,
      })),
    );

    try {
      const results = await Promise.allSettled(definitions.map((d) => d.fetcher(1)));
      const firstError = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (results.every((r) => r.status === 'rejected') && firstError) {
        throw firstError.reason;
      }

      setRows(
        definitions.map((d, idx) => {
          const res = results[idx];
          if (res.status === 'fulfilled') {
            const cleaned = res.value.results.filter((m) => m.media_type !== 'person');
            return {
              ...d,
              items: cleaned,
              page: 1,
              totalPages: res.value.total_pages,
              loading: false,
              loadingMore: false,
            };
          }
          return {
            ...d,
            items: [],
            page: 1,
            totalPages: 1,
            loading: false,
            loadingMore: false,
          };
        }),
      );
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({ message: 'Failed to load movies from TMDB.', isMissing: false });
      }
      setRows([]);
    }
  };

  useEffect(() => {
    loadAll();
  }, [lang, region]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLoadMore = async (rowKey: string) => {
    const target = rows.find((r) => r.key === rowKey);
    if (!target || target.loadingMore || target.page >= target.totalPages) return;

    setRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, loadingMore: true } : r)),
    );
    try {
      const nextPage = target.page + 1;
      const res = await target.fetcher(nextPage);
      const filtered = res.results.filter((m) => m.media_type !== 'person');
      setRows((prev) =>
        prev.map((r) =>
          r.key === rowKey
            ? {
                ...r,
                items: [
                  ...r.items,
                  ...filtered.filter((n) => !r.items.some((e) => e.id === n.id)),
                ],
                page: nextPage,
                totalPages: res.total_pages,
                loadingMore: false,
              }
            : r,
        ),
      );
    } catch {
      setRows((prev) =>
        prev.map((r) => (r.key === rowKey ? { ...r, loadingMore: false } : r)),
      );
    }
  };

  const visibleRows =
    selectedGenre === 'all'
      ? rows
      : rows.filter((r) => r.key === `genre_${selectedGenre}`);

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
            <IconMovies active className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
              Discover Movies
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Browse curated categories, releases, and genre collections
            </p>
          </div>
        </div>
      </div>

      {/* Genre Quick Filter Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-6">
        <button
          onClick={() => setSelectedGenre('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedGenre === 'all'
              ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
              : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
          }`}
        >
          All Categories
        </button>
        {MOVIE_GENRES.filter((g) => g.id !== 18).map((g) => (
          <button
            key={g.id}
            onClick={() => setSelectedGenre(g.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedGenre === g.id
                ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
                : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
            }`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {error && (
        <TmdbStatusBanner
          error={error.message}
          isMissingCredentials={error.isMissing}
          onRetry={loadAll}
        />
      )}

      {visibleRows.map((row) => (
        <HorizontalCarousel
          key={row.key}
          title={row.title}
          items={row.items}
          forcedMediaType={row.key === 'trending_day' ? undefined : 'movie'}
          loading={row.loading}
          hasMore={row.page < row.totalPages}
          loadingMore={row.loadingMore}
          onLoadMore={() => handleLoadMore(row.key)}
          onSelectMedia={onSelectMedia}
          onRequireAuth={onRequireAuth}
        />
      ))}
    </div>
  );
}
