import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { TV_GENRES, TmdbApiError, tmdbService } from '../services/tmdb';
import type { MediaType, TmdbMediaItem, TmdbPaginatedResponse } from '../types/cineverse';
import { HorizontalCarousel } from '../components/HorizontalCarousel';
import { MediaCard } from '../components/MediaCard';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { IconTvShows } from '../components/CineIcons';

interface TvShowsPageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

export function TvShowsPage({ onSelectMedia, onRequireAuth }: TvShowsPageProps) {
  const { settings } = useAuth();
  const lang = settings?.language || 'en-US';

  const [popular, setPopular] = useState<TmdbMediaItem[]>([]);
  const [trending, setTrending] = useState<TmdbMediaItem[]>([]);
  const [topRated, setTopRated] = useState<TmdbMediaItem[]>([]);
  const [onAir, setOnAir] = useState<TmdbMediaItem[]>([]);
  const [airingToday, setAiringToday] = useState<TmdbMediaItem[]>([]);

  const [activeGenre, setActiveGenre] = useState<number>(TV_GENRES[0].id);
  const [genreShows, setGenreShows] = useState<TmdbMediaItem[]>([]);
  const [genrePage, setGenrePage] = useState(1);
  const [genreTotalPages, setGenreTotalPages] = useState(1);
  const [genreLoading, setGenreLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const loadTvLists = async () => {
    setLoading(true);
    setError(null);
    try {
      const [popRes, trendRes, topRes, onAirRes, todayRes] = await Promise.all([
        tmdbService.getPopularTv(1, lang),
        tmdbService.getTrendingTvDay(1, lang),
        tmdbService.getTopRatedTv(1, lang),
        tmdbService.getOnTheAirTv(1, lang),
        tmdbService.getAiringTodayTv(1, lang),
      ]);
      setPopular(popRes.results);
      setTrending(trendRes.results);
      setTopRated(topRes.results);
      setOnAir(onAirRes.results);
      setAiringToday(todayRes.results);
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({ message: 'Failed to load TV shows from TMDB.', isMissing: false });
      }
    } finally {
      setLoading(false);
    }
  };

  const loadGenreShows = async (genreId: number, page = 1, append = false) => {
    setGenreLoading(true);
    try {
      const res: TmdbPaginatedResponse<TmdbMediaItem> = await tmdbService.discoverTvByGenre(
        genreId,
        page,
        lang,
      );
      setGenreShows((prev) => (append ? [...prev, ...res.results] : res.results));
      setGenrePage(page);
      setGenreTotalPages(res.total_pages);
    } catch {
      if (!append) setGenreShows([]);
    } finally {
      setGenreLoading(false);
    }
  };

  useEffect(() => {
    loadTvLists();
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadGenreShows(activeGenre, 1, false);
  }, [activeGenre, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
          <IconTvShows active className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
            TV Shows
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Select any series to explore full season &amp; episode guides
          </p>
        </div>
      </div>

      {error && (
        <TmdbStatusBanner
          error={error.message}
          isMissingCredentials={error.isMissing}
          onRetry={loadTvLists}
        />
      )}

      <HorizontalCarousel
        title="Popular TV Shows"
        items={popular}
        forcedMediaType="tv"
        loading={loading}
        onSelectMedia={onSelectMedia}
        onRequireAuth={onRequireAuth}
      />
      <HorizontalCarousel
        title="Trending TV Shows"
        items={trending}
        forcedMediaType="tv"
        loading={loading}
        onSelectMedia={onSelectMedia}
        onRequireAuth={onRequireAuth}
      />
      <HorizontalCarousel
        title="Top-Rated TV Shows"
        items={topRated}
        forcedMediaType="tv"
        loading={loading}
        onSelectMedia={onSelectMedia}
        onRequireAuth={onRequireAuth}
      />
      <HorizontalCarousel
        title="Currently Airing"
        items={onAir}
        forcedMediaType="tv"
        loading={loading}
        onSelectMedia={onSelectMedia}
        onRequireAuth={onRequireAuth}
      />
      <HorizontalCarousel
        title="Airing Today & Upcoming Episodes"
        items={airingToday}
        forcedMediaType="tv"
        loading={loading}
        onSelectMedia={onSelectMedia}
        onRequireAuth={onRequireAuth}
      />

      {/* Genre Filtering Grid */}
      <section className="mt-8">
        <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white mb-3">
          Explore TV by Genre
        </h2>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-5">
          {TV_GENRES.map((g) => (
            <button
              key={g.id}
              onClick={() => setActiveGenre(g.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeGenre === g.id
                  ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
                  : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {genreShows.map((show) => (
            <MediaCard
              key={`tv_g_${show.id}`}
              item={show}
              forcedMediaType="tv"
              onSelect={onSelectMedia}
              onRequireAuth={onRequireAuth}
            />
          ))}
        </div>

        {genrePage < genreTotalPages && (
          <div className="mt-6 flex justify-center">
            <button
              onClick={() => loadGenreShows(activeGenre, genrePage + 1, true)}
              disabled={genreLoading}
              className="px-6 py-2.5 rounded-xl glass-card hover:border-[#E50914] text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
            >
              {genreLoading ? 'Loading more...' : 'Load More TV Shows'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
