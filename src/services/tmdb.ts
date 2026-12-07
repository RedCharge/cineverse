import type {
  MediaType,
  TmdbCredits,
  TmdbMediaItem,
  TmdbPaginatedResponse,
  TmdbPersonDetail,
  TmdbSeasonDetail,
  TmdbVideo,
  TmdbWatchProviderCountry,
} from '../types/cineverse';
import { demoCatalogService } from './demoCatalog';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export const MOVIE_GENRES = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 35, name: 'Comedy' },
  { id: 27, name: 'Horror' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Science Fiction' },
  { id: 53, name: 'Thriller' },
  { id: 16, name: 'Animation' },
  { id: 99, name: 'Documentaries' },
  { id: 18, name: 'Drama' },
] as const;

export const TV_GENRES = [
  { id: 10759, name: 'Action & Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 99, name: 'Documentary' },
  { id: 18, name: 'Drama' },
  { id: 9648, name: 'Mystery' },
  { id: 10765, name: 'Sci-Fi & Fantasy' },
] as const;

export const ALL_GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10762: 'Kids',
  10763: 'News',
  10764: 'Reality',
  10765: 'Sci-Fi & Fantasy',
  10766: 'Soap',
  10767: 'Talk',
  10768: 'War & Politics',
};

export class TmdbApiError extends Error {
  status: number;
  isMissingCredentials: boolean;

  constructor(message: string, status = 500, isMissingCredentials = false) {
    super(message);
    this.name = 'TmdbApiError';
    this.status = status;
    this.isMissingCredentials = isMissingCredentials;
  }
}

function getCredentials(): { accessToken: string; apiKey: string } {
  const accessToken = (import.meta.env.VITE_TMDB_ACCESS_TOKEN as string | undefined)?.trim() || '';
  const apiKey = (import.meta.env.VITE_TMDB_API_KEY as string | undefined)?.trim() || '';
  return { accessToken, apiKey };
}

export function hasTmdbCredentials(): boolean {
  const { accessToken, apiKey } = getCredentials();
  return Boolean(accessToken || apiKey);
}

export function isUsingDemoCatalog(): boolean {
  return !hasTmdbCredentials();
}

// In-memory cache & request deduplication
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}
const responseCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();
const DEFAULT_TTL_MS = 5 * 60 * 1000;

async function tmdbFetch<T>(
  endpoint: string,
  params: Record<string, string | number | boolean | undefined> = {},
  ttlMs = DEFAULT_TTL_MS,
): Promise<T> {
  const { accessToken, apiKey } = getCredentials();

  if (!accessToken && !apiKey) {
    throw new TmdbApiError(
      'TMDB API credentials are not configured. Set VITE_TMDB_ACCESS_TOKEN in your environment secrets.',
      401,
      true,
    );
  }

  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  });
  if (!accessToken && apiKey) {
    searchParams.set('api_key', apiKey);
  }

  const queryString = searchParams.toString();
  const url = `${TMDB_BASE_URL}${endpoint}${queryString ? `?${queryString}` : ''}`;

  const cached = responseCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data as T;
  }

  const existingInflight = inflightRequests.get(url);
  if (existingInflight) {
    return existingInflight as Promise<T>;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const requestPromise = (async () => {
    try {
      const response = await fetch(url, { headers });
      if (!response.ok) {
        let errMessage = `TMDB request failed (${response.status})`;
        try {
          const payload = (await response.json()) as { status_message?: string };
          if (payload.status_message) {
            errMessage = payload.status_message;
          }
        } catch {
          // ignore JSON parse failure
        }
        throw new TmdbApiError(errMessage, response.status, response.status === 401);
      }

      const data = (await response.json()) as T;
      responseCache.set(url, { data, expiresAt: Date.now() + ttlMs });
      return data;
    } finally {
      inflightRequests.delete(url);
    }
  })();

  inflightRequests.set(url, requestPromise);
  return requestPromise;
}

export function getTmdbImageUrl(
  path: string | null | undefined,
  size: 'w185' | 'w342' | 'w500' | 'w780' | 'w1280' | 'original' = 'w500',
): string | null {
  if (!path) return null;
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('/src/') ||
    path.startsWith('/assets/') ||
    path.startsWith('data:')
  ) {
    return path;
  }
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

export function getMediaTitle(item: Pick<TmdbMediaItem, 'title' | 'name' | 'original_title' | 'original_name'>): string {
  return item.title || item.name || item.original_title || item.original_name || 'Untitled';
}

export function getMediaYear(item: Pick<TmdbMediaItem, 'release_date' | 'first_air_date'>): string {
  const dateStr = item.release_date || item.first_air_date;
  if (!dateStr) return '';
  return dateStr.slice(0, 4);
}

export function resolveMediaType(item: TmdbMediaItem, fallback: MediaType = 'movie'): MediaType {
  if (item.media_type === 'tv' || item.media_type === 'movie') {
    return item.media_type;
  }
  if (item.first_air_date && !item.release_date) return 'tv';
  if (item.name && !item.title) return 'tv';
  return fallback;
}

/**
 * Computes an authentic match percentage strictly when the user has real
 * genre preferences derived from their profile, watchlist, or history.
 * Returns null if insufficient preference data exists (never fabricated).
 */
export function computeRealMatchPercentage(
  itemGenreIds: number[],
  userGenreWeights: Map<number, number>,
  voteAverage: number,
): number | null {
  if (userGenreWeights.size === 0 || itemGenreIds.length === 0) {
    return null;
  }

  let totalWeight = 0;
  let matchedWeight = 0;
  userGenreWeights.forEach((weight, genreId) => {
    totalWeight += weight;
    if (itemGenreIds.includes(genreId)) {
      matchedWeight += weight;
    }
  });

  if (totalWeight === 0 || matchedWeight === 0) {
    return null;
  }

  const genreOverlapRatio = matchedWeight / totalWeight;
  const ratingComponent = Math.min(Math.max(voteAverage / 10, 0.4), 1);
  const rawScore = 68 + genreOverlapRatio * 22 + ratingComponent * 9;
  return Math.min(99, Math.max(60, Math.round(rawScore)));
}

export function pickOfficialTrailer(videos: TmdbVideo[]): TmdbVideo | null {
  const youtubeVideos = videos.filter((v) => v.site === 'YouTube' && v.key);
  if (youtubeVideos.length > 0) {
    const officialTrailer = youtubeVideos.find(
      (v) => v.type === 'Trailer' && v.official,
    );
    if (officialTrailer) return officialTrailer;

    const anyTrailer = youtubeVideos.find((v) => v.type === 'Trailer');
    if (anyTrailer) return anyTrailer;

    const teaser = youtubeVideos.find((v) => v.type === 'Teaser');
    return teaser || youtubeVideos[0];
  }

  const demoVideos = videos.filter((v) => v.site === 'CineVerseDemo' && v.key);
  if (demoVideos.length > 0) {
    return (
      demoVideos.find((v) => v.type === 'Trailer' && v.official) ||
      demoVideos.find((v) => v.type === 'Trailer') ||
      demoVideos[0]
    );
  }

  return null;
}

// --- TMDB Endpoints (with automatic Demo Catalog fallback when credentials are unset) ---

export const tmdbService = {
  getTrendingAllDay: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTrendingAllDay(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/trending/all/day', { page, language }),

  getTrendingMoviesWeek: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTrendingMoviesWeek(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/trending/movie/week', { page, language }),

  getTrendingTvDay: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTrendingTvDay(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/trending/tv/day', { page, language }),

  getPopularMovies: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getPopularMovies(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/movie/popular', { page, language }),

  getTopRatedMovies: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTopRatedMovies(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/movie/top_rated', { page, language }),

  getUpcomingMovies: (page = 1, language = 'en-US', region = 'US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getUpcomingMovies(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/movie/upcoming', { page, language, region }),

  getNowPlayingMovies: (page = 1, language = 'en-US', region = 'US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getNowPlayingMovies(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/movie/now_playing', { page, language, region }),

  discoverMoviesByGenre: (genreId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.discoverMoviesByGenre(genreId, page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/discover/movie', {
          with_genres: genreId,
          sort_by: 'popularity.desc',
          page,
          language,
        }),

  getPopularTv: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getPopularTv(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/tv/popular', { page, language }),

  getTopRatedTv: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTopRatedTv(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/tv/top_rated', { page, language }),

  getOnTheAirTv: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getOnTheAirTv(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/tv/on_the_air', { page, language }),

  getAiringTodayTv: (page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getAiringTodayTv(page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/tv/airing_today', { page, language }),

  discoverTvByGenre: (genreId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.discoverTvByGenre(genreId, page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/discover/tv', {
          with_genres: genreId,
          sort_by: 'popularity.desc',
          page,
          language,
        }),

  searchMulti: (query: string, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.searchMulti(query, page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/search/multi', {
          query,
          page,
          language,
          include_adult: false,
        }),

  searchMovies: (query: string, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.searchMovies(query, page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/search/movie', {
          query,
          page,
          language,
          include_adult: false,
        }),

  searchTv: (query: string, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.searchTv(query, page))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>('/search/tv', {
          query,
          page,
          language,
          include_adult: false,
        }),

  getMovieDetails: (movieId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getMovieDetails(movieId))
      : tmdbFetch<TmdbMediaItem>(`/movie/${movieId}`, { language }),

  getMovieCredits: (movieId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getCredits(movieId))
      : tmdbFetch<TmdbCredits>(`/movie/${movieId}/credits`, { language }),

  getMovieVideos: (movieId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getVideos(movieId, 'movie'))
      : tmdbFetch<{ id: number; results: TmdbVideo[] }>(`/movie/${movieId}/videos`, { language }),

  getMovieSimilar: (movieId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getSimilar(movieId, 'movie'))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>(`/movie/${movieId}/similar`, { page, language }),

  getMovieRecommendations: (movieId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getSimilar(movieId, 'movie'))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>(`/movie/${movieId}/recommendations`, { page, language }),

  getMovieWatchProviders: (movieId: number) =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getWatchProviders(movieId))
      : tmdbFetch<{ id: number; results: Record<string, TmdbWatchProviderCountry> }>(
          `/movie/${movieId}/watch/providers`,
        ),

  getTvDetails: (tvId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTvDetails(tvId))
      : tmdbFetch<TmdbMediaItem>(`/tv/${tvId}`, { language }),

  getTvSeasonDetails: (tvId: number, seasonNumber: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getTvSeasonDetails(tvId, seasonNumber))
      : tmdbFetch<TmdbSeasonDetail>(`/tv/${tvId}/season/${seasonNumber}`, { language }),

  getTvCredits: (tvId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getCredits(tvId))
      : tmdbFetch<TmdbCredits>(`/tv/${tvId}/credits`, { language }),

  getTvVideos: (tvId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getVideos(tvId, 'tv'))
      : tmdbFetch<{ id: number; results: TmdbVideo[] }>(`/tv/${tvId}/videos`, { language }),

  getTvSimilar: (tvId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getSimilar(tvId, 'tv'))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>(`/tv/${tvId}/similar`, { page, language }),

  getTvRecommendations: (tvId: number, page = 1, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getSimilar(tvId, 'tv'))
      : tmdbFetch<TmdbPaginatedResponse<TmdbMediaItem>>(`/tv/${tvId}/recommendations`, { page, language }),

  getTvWatchProviders: (tvId: number) =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getWatchProviders(tvId))
      : tmdbFetch<{ id: number; results: Record<string, TmdbWatchProviderCountry> }>(
          `/tv/${tvId}/watch/providers`,
        ),

  getPersonDetails: (personId: number, language = 'en-US') =>
    !hasTmdbCredentials()
      ? Promise.resolve(demoCatalogService.getPersonDetails(personId))
      : tmdbFetch<TmdbPersonDetail>(`/person/${personId}`, {
          language,
          append_to_response: 'combined_credits',
        }),
};
