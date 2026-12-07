import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { TmdbApiError, tmdbService } from '../services/tmdb';
import type { MediaType, TmdbMediaItem } from '../types/cineverse';
import { MediaCard } from '../components/MediaCard';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { IconComingSoon } from '../components/CineIcons';

interface ComingSoonPageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

export function ComingSoonPage({ onSelectMedia, onRequireAuth }: ComingSoonPageProps) {
  const { settings } = useAuth();
  const lang = settings?.language || 'en-US';
  const region = settings?.country || 'US';

  const [upcomingMovies, setUpcomingMovies] = useState<TmdbMediaItem[]>([]);
  const [upcomingTv, setUpcomingTv] = useState<TmdbMediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const loadUpcoming = async () => {
    setLoading(true);
    setError(null);
    try {
      const [movRes, tvRes] = await Promise.all([
        tmdbService.getUpcomingMovies(1, lang, region),
        tmdbService.getOnTheAirTv(1, lang),
      ]);
      setUpcomingMovies(movRes.results);
      setUpcomingTv(tvRes.results);
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({ message: 'Unable to fetch upcoming releases.', isMissing: false });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpcoming();
  }, [lang, region]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
          <IconComingSoon active className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
            Coming Soon
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upcoming theatrical releases and returning series in {region}
          </p>
        </div>
      </div>

      {error && (
        <TmdbStatusBanner
          error={error.message}
          isMissingCredentials={error.isMissing}
          onRetry={loadUpcoming}
        />
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <section>
            <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
              Upcoming Movies
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {upcomingMovies.map((item) => (
                <MediaCard
                  key={`up_m_${item.id}`}
                  item={item}
                  forcedMediaType="movie"
                  onSelect={onSelectMedia}
                  onRequireAuth={onRequireAuth}
                />
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
              New Episodes &amp; On The Air
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {upcomingTv.map((item) => (
                <MediaCard
                  key={`up_t_${item.id}`}
                  item={item}
                  forcedMediaType="tv"
                  onSelect={onSelectMedia}
                  onRequireAuth={onRequireAuth}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
