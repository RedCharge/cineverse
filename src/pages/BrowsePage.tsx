import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Plus,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addToWatchlist,
  removeFromWatchlist,
  removeHistoryItem,
} from '../services/cineverseDb';
import {
  ALL_GENRE_MAP,
  computeRealMatchPercentage,
  getMediaTitle,
  getMediaYear,
  getTmdbImageUrl,
  hasTmdbCredentials,
  resolveMediaType,
  TmdbApiError,
  tmdbService,
} from '../services/tmdb';
import {
  DEMO_CONTINUE_WATCHING,
  DEMO_FRIEND_AVATARS,
  DEMO_PARTY_CARDS,
} from '../services/demoCatalog';
import type {
  MediaType,
  TmdbMediaItem,
  TmdbPaginatedResponse,
  TmdbVideo,
  WatchHistoryItem,
  WatchPartyItem,
} from '../types/cineverse';
import { HorizontalCarousel } from '../components/HorizontalCarousel';
import { MediaImage } from '../components/MediaImage';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { TrailerModal } from '../components/TrailerModal';
import { IconDiscover } from '../components/CineIcons';

interface BrowsePageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onWatchNow: (
    id: number,
    mediaType: MediaType,
    seasonNumber?: number,
    episodeNumber?: number,
  ) => void;
  onOpenPartyRoom: (party: WatchPartyItem) => void;
  onOpenCreateParty: (preset?: { name: string; description: string; item?: TmdbMediaItem }) => void;
  onRequireAuth: () => void;
}

interface BrowseRowState {
  key: string;
  title: string;
  subtitle?: string;
  forcedMediaType?: MediaType;
  items: TmdbMediaItem[];
  page: number;
  totalPages: number;
  loading: boolean;
  loadingMore: boolean;
  fetcher: (page: number) => Promise<TmdbPaginatedResponse<TmdbMediaItem>>;
}

export function BrowsePage({
  onSelectMedia,
  onWatchNow,
  onOpenPartyRoom,
  onOpenCreateParty,
  onRequireAuth,
}: BrowsePageProps) {
  const {
    user,
    settings,
    watchlist,
    history,
    publicParties,
    myParties,
    friendProfiles,
    userGenreWeights,
  } = useAuth();

  const lang = settings?.language || 'en-US';
  const region = settings?.country || 'US';

  const [heroItems, setHeroItems] = useState<TmdbMediaItem[]>([]);
  const [heroDetailsMap, setHeroDetailsMap] = useState<Record<string, TmdbMediaItem>>({});
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [trendingRow, setTrendingRow] = useState<TmdbMediaItem[]>([]);
  const [categoryRows, setCategoryRows] = useState<BrowseRowState[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const [trailerState, setTrailerState] = useState<{
    isOpen: boolean;
    title: string;
    tmdbId: number;
    mediaType: MediaType;
    backdropPath: string;
    posterPath: string;
    videos: TmdbVideo[];
    progress: number;
    durationMinutes: number;
    genreIds: number[];
  } | null>(null);

  const partiesScrollerRef = useRef<HTMLDivElement>(null);
  const continueScrollerRef = useRef<HTMLDivElement>(null);
  const [partyScrollRatio, setPartyScrollRatio] = useState(0);

  const scrollContinueBy = (direction: 'left' | 'right') => {
    const el = continueScrollerRef.current;
    if (!el) return;
    const delta = Math.max(260, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    });
  };

  const buildBrowseRows = () => [
    {
      key: 'trending_day',
      title: 'Trending Today',
      subtitle: 'Top movies and series capturing attention right now',
      forcedMediaType: undefined as MediaType | undefined,
      fetcher: (p: number) => tmdbService.getTrendingAllDay(p, lang),
    },
    {
      key: 'popular_movies',
      title: 'Popular Movies',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.getPopularMovies(p, lang),
    },
    {
      key: 'top_rated_movies',
      title: 'Top Rated Movies',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.getTopRatedMovies(p, lang),
    },
    {
      key: 'now_playing',
      title: 'Now Playing in Theaters',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.getNowPlayingMovies(p, lang, region),
    },
    {
      key: 'action_movies',
      title: 'Action',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(28, p, lang),
    },
    {
      key: 'scifi_movies',
      title: 'Sci-Fi & Cyberpunk',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(878, p, lang),
    },
    {
      key: 'comedy_movies',
      title: 'Comedy',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(35, p, lang),
    },
    {
      key: 'thriller_movies',
      title: 'Thriller',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(53, p, lang),
    },
    {
      key: 'horror_movies',
      title: 'Horror',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(27, p, lang),
    },
    {
      key: 'animation_movies',
      title: 'Animation',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(16, p, lang),
    },
    {
      key: 'drama_movies',
      title: 'Drama',
      forcedMediaType: 'movie' as MediaType,
      fetcher: (p: number) => tmdbService.discoverMoviesByGenre(18, p, lang),
    },
    {
      key: 'popular_tv',
      title: 'Popular TV Shows',
      forcedMediaType: 'tv' as MediaType,
      fetcher: (p: number) => tmdbService.getPopularTv(p, lang),
    },
    {
      key: 'top_rated_tv',
      title: 'Top Rated TV Shows',
      forcedMediaType: 'tv' as MediaType,
      fetcher: (p: number) => tmdbService.getTopRatedTv(p, lang),
    },
  ];

  const loadBrowseData = async () => {
    setLoading(true);
    setError(null);
    const rowDefs = buildBrowseRows();
    setCategoryRows(
      rowDefs.map((d) => ({
        ...d,
        items: [],
        page: 1,
        totalPages: 1,
        loading: true,
        loadingMore: false,
      })),
    );

    try {
      const settled = await Promise.allSettled(rowDefs.map((d) => d.fetcher(1)));
      const firstRejected = settled.find((r) => r.status === 'rejected') as
        | PromiseRejectedResult
        | undefined;

      if (settled.every((r) => r.status === 'rejected') && firstRejected) {
        throw firstRejected.reason;
      }

      const trendingResult =
        settled[0]?.status === 'fulfilled' ? settled[0].value.results : [];
      const popularResult =
        settled[1]?.status === 'fulfilled' ? settled[1].value.results : [];

      const mediaPool = trendingResult.filter(
        (item) => (item.media_type === 'movie' || item.media_type === 'tv') && item.backdrop_path,
      );
      const featured = (mediaPool.length > 0 ? mediaPool : popularResult).slice(0, 4);
      setHeroItems(featured);
      setTrendingRow(
        mediaPool.slice(4, 16).length >= 6 ? mediaPool.slice(4, 16) : popularResult.slice(0, 12),
      );

      setCategoryRows(
        rowDefs.map((def, idx) => {
          const res = settled[idx];
          if (res?.status === 'fulfilled') {
            const raw = res.value.results.filter((m) => m.media_type !== 'person');
            const trimmed =
              def.key === 'trending_day' && raw.length > 8 ? raw.slice(4) : raw;
            return {
              ...def,
              items: trimmed.length > 0 ? trimmed : raw,
              page: 1,
              totalPages: res.value.total_pages,
              loading: false,
              loadingMore: false,
            };
          }
          return {
            ...def,
            items: [],
            page: 1,
            totalPages: 1,
            loading: false,
            loadingMore: false,
          };
        }),
      );

      // Fetch rich details (seasons count, runtime, genres) for the 4 hero items
      const detailsEntries = await Promise.all(
        featured.map(async (item) => {
          const mt = resolveMediaType(item);
          try {
            const detail =
              mt === 'tv'
                ? await tmdbService.getTvDetails(item.id, lang)
                : await tmdbService.getMovieDetails(item.id, lang);
            return [`${mt}_${item.id}`, detail] as const;
          } catch {
            return [`${mt}_${item.id}`, item] as const;
          }
        }),
      );
      setHeroDetailsMap(Object.fromEntries(detailsEntries));
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({
          message: err instanceof Error ? err.message : 'Unable to reach catalog service.',
          isMissing: false,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrowseData();
  }, [lang, region]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLoadMoreRow = async (rowKey: string) => {
    const target = categoryRows.find((r) => r.key === rowKey);
    if (!target || target.loadingMore || target.page >= target.totalPages) return;

    setCategoryRows((prev) =>
      prev.map((r) => (r.key === rowKey ? { ...r, loadingMore: true } : r)),
    );
    try {
      const nextPage = target.page + 1;
      const res = await target.fetcher(nextPage);
      const filtered = res.results.filter((m) => m.media_type !== 'person');
      setCategoryRows((prev) =>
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
      setCategoryRows((prev) =>
        prev.map((r) => (r.key === rowKey ? { ...r, loadingMore: false } : r)),
      );
    }
  };

  // Preload hero backdrops so slide transitions never flicker while decoding
  useEffect(() => {
    heroItems.forEach((item) => {
      const url = getTmdbImageUrl(item.backdrop_path, 'w1280');
      if (url) {
        const img = new Image();
        img.src = url;
      }
    });
  }, [heroItems]);

  // Auto-rotate featured hero every 8 seconds unless paused
  useEffect(() => {
    if (heroItems.length <= 1 || heroPaused) return;
    const interval = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % heroItems.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [heroItems.length, heroPaused]);

  const activeHeroRaw = heroItems[heroIndex] || heroItems[0];
  const activeHeroType: MediaType = activeHeroRaw ? resolveMediaType(activeHeroRaw) : 'movie';
  const activeHero = activeHeroRaw
    ? heroDetailsMap[`${activeHeroType}_${activeHeroRaw.id}`] || activeHeroRaw
    : null;

  const activeHeroDocId = activeHero ? `${activeHeroType}_${activeHero.id}` : '';
  const isHeroSaved = activeHero ? watchlist.some((w) => w.id === activeHeroDocId) : false;

  const activeHeroGenres = useMemo(() => {
    if (!activeHero) return [];
    if (activeHero.genres?.length) return activeHero.genres.map((g) => g.name).slice(0, 3);
    return (activeHero.genre_ids || [])
      .map((id) => ALL_GENRE_MAP[id])
      .filter(Boolean)
      .slice(0, 3);
  }, [activeHero]);

  const activeHeroMatch = useMemo(() => {
    if (!activeHero) return null;
    const ids = activeHero.genres?.map((g) => g.id) || activeHero.genre_ids || [];
    return computeRealMatchPercentage(ids, userGenreWeights, activeHero.vote_average || 0);
  }, [activeHero, userGenreWeights]);

  // Combine unique active parties
  const allParties = useMemo(() => {
    const map = new Map<string, WatchPartyItem>();
    myParties.forEach((p) => map.set(p.id, p));
    publicParties.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [myParties, publicParties]);

  // Friend avatars for hero social indicator
  const activeFriendList = useMemo(() => {
    return Object.values(friendProfiles).slice(0, 4);
  }, [friendProfiles]);

  const openTrailerForMedia = async (
    item: {
      tmdbId: number;
      mediaType: MediaType;
      title: string;
      backdropPath: string;
      posterPath: string;
      durationMinutes?: number;
      progress?: number;
      genreIds?: number[];
    },
  ) => {
    try {
      const vids =
        item.mediaType === 'tv'
          ? await tmdbService.getTvVideos(item.tmdbId, lang)
          : await tmdbService.getMovieVideos(item.tmdbId, lang);
      setTrailerState({
        isOpen: true,
        title: item.title,
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        backdropPath: item.backdropPath,
        posterPath: item.posterPath,
        videos: vids.results,
        progress: item.progress ?? 20,
        durationMinutes: item.durationMinutes ?? (item.mediaType === 'tv' ? 48 : 118),
        genreIds: item.genreIds || [],
      });
    } catch {
      setTrailerState({
        isOpen: true,
        title: item.title,
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        backdropPath: item.backdropPath,
        posterPath: item.posterPath,
        videos: [],
        progress: item.progress ?? 20,
        durationMinutes: item.durationMinutes ?? 115,
        genreIds: item.genreIds || [],
      });
    }
  };

  const handleToggleHeroWatchlist = async () => {
    if (!activeHero) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isHeroSaved) {
      await removeFromWatchlist(user.uid, activeHeroDocId);
    } else {
      await addToWatchlist(user.uid, {
        tmdbId: activeHero.id,
        mediaType: activeHeroType,
        title: getMediaTitle(activeHero),
        posterPath: activeHero.poster_path || '',
        backdropPath: activeHero.backdrop_path || '',
        releaseDate: activeHero.release_date || activeHero.first_air_date || '',
        voteAverage: activeHero.vote_average || 0,
        genreIds: activeHero.genres?.map((g) => g.id) || activeHero.genre_ids || [],
      });
    }
  };

  const handlePartyScroll = () => {
    const el = partiesScrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setPartyScrollRatio(0);
    } else {
      setPartyScrollRatio(Math.round((el.scrollLeft / max) * 100));
    }
  };

  const handlePartySliderChange = (pct: number) => {
    setPartyScrollRatio(pct);
    const el = partiesScrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    el.scrollTo({ left: (pct / 100) * max, behavior: 'smooth' });
  };

  const partyTemplates = [
    {
      name: 'Horror Marathon!',
      description: 'Spine-tingling double feature tonight',
      item: trendingRow[0] || activeHero || undefined,
    },
    {
      name: 'Sci-Fi Binge',
      description: 'Cyberpunk & deep-space classics',
      item: trendingRow[1] || heroItems[1] || undefined,
    },
    {
      name: "Don't Make Me Grow Up",
      description: 'Feel-good animation & nostalgic favorites',
      item: trendingRow[2] || heroItems[2] || undefined,
    },
    {
      name: 'Friends Night',
      description: 'Comedy specials and live reactions',
      item: trendingRow[3] || heroItems[3] || undefined,
    },
  ];

  const previewThumbnails = heroItems.slice(0, 4);
  const visibleCategoryRows =
    selectedCategory === 'all'
      ? categoryRows
      : categoryRows.filter((r) => r.key === selectedCategory);

  return (
    <div className="space-y-9">
      {error && (
        <TmdbStatusBanner
          error={error.message}
          isMissingCredentials={error.isMissing}
          onRetry={loadBrowseData}
        />
      )}

      {/* 1. CINEMATIC HERO SECTION */}
      {loading ? (
        <div className="w-full h-[400px] sm:h-[430px] rounded-[26px] frosted-veil" />
      ) : (
        activeHero && (
          <section
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="gpu-card relative w-full h-[450px] sm:h-[435px] rounded-[26px] overflow-hidden shadow-xl ring-1 ring-white/40 dark:ring-white/10 bg-[#141519]"
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={activeHero.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 will-change-[opacity]"
              >
                <MediaImage
                  src={getTmdbImageUrl(activeHero.backdrop_path, 'w1280')}
                  alt={getMediaTitle(activeHero)}
                  eager
                  noScaleOnLoad
                  className="w-full h-full object-cover object-center"
                />
              </motion.div>
            </AnimatePresence>

            {/* Measured contrast scrims */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-black/15" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/88 via-transparent to-black/25" />

            <div className="relative z-10 h-full p-6 sm:p-9 flex flex-col justify-between">
              {/* Top Row */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-[11px] font-mono tabular-nums font-semibold text-white border border-white/20">
                    {activeHeroType === 'tv' ? '10XP / episode' : '40XP'}
                  </span>

                  {activeFriendList.length > 0 ? (
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-2">
                        {activeFriendList.slice(0, 3).map((fr) => (
                          <MediaImage
                            key={fr.uid}
                            src={fr.avatarUrl}
                            alt={fr.username}
                            fallbackType="avatar"
                            className="w-6 h-6 rounded-full object-cover ring-2 ring-black/60"
                          />
                        ))}
                      </div>
                      <span className="text-xs font-medium text-white/90">
                        {activeFriendList.filter((f) => f.isOnline).length || activeFriendList.length}{' '}
                        {activeFriendList.length === 1 ? 'friend' : 'friends'} active
                      </span>
                    </div>
                  ) : (
                    !hasTmdbCredentials() && (
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {DEMO_FRIEND_AVATARS.slice(0, 3).map((avatarUrl, idx) => (
                            <MediaImage
                              key={idx}
                              src={avatarUrl}
                              alt="Friend preview"
                              fallbackType="avatar"
                              className="w-6 h-6 rounded-full object-cover ring-2 ring-black/60"
                            />
                          ))}
                        </div>
                        <span className="text-xs font-medium text-white/90">
                          +5 friends are watching
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Bottom Row: Title, metadata, CTAs + Preview Thumbnails */}
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pt-4">
                <div className="max-w-xl min-w-0">
                  <h1 className="font-display text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-white tracking-tight leading-[1.1] line-clamp-2 text-balance">
                    {getMediaTitle(activeHero)}
                  </h1>

                  {/* Unboxed metadata row */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-white/85 font-medium">
                    {activeHeroMatch !== null && (
                      <>
                        <span className="text-emerald-400 font-semibold font-mono tabular-nums">
                          {activeHeroMatch}% Match
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    {getMediaYear(activeHero) && (
                      <>
                        <span className="font-mono tabular-nums">{getMediaYear(activeHero)}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    {activeHeroType === 'tv' && activeHero.number_of_seasons && (
                      <>
                        <span>
                          {activeHero.number_of_seasons}{' '}
                          {activeHero.number_of_seasons === 1 ? 'season' : 'seasons'}
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    {activeHero.vote_average > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        {activeHero.vote_average.toFixed(1)}
                      </span>
                    )}
                    {activeHeroGenres.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeHeroGenres.join(' / ')}</span>
                      </>
                    )}
                  </div>

                  {activeHero.overview && (
                    <p className="mt-2.5 text-xs sm:text-sm text-white/75 line-clamp-2 max-w-lg leading-relaxed">
                      {activeHero.overview}
                    </p>
                  )}

                  {/* Hero CTAs */}
                  <div className="mt-5 flex flex-wrap items-center gap-2.5">
                    <button
                      onClick={() =>
                        onWatchNow(
                          activeHero.id,
                          activeHeroType,
                          activeHeroType === 'tv' ? 1 : undefined,
                          activeHeroType === 'tv' ? 1 : undefined,
                        )
                      }
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#E50914]/30 transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      Watch Now
                    </button>

                    <button
                      onClick={() =>
                        openTrailerForMedia({
                          tmdbId: activeHero.id,
                          mediaType: activeHeroType,
                          title: getMediaTitle(activeHero),
                          backdropPath: activeHero.backdrop_path || '',
                          posterPath: activeHero.poster_path || '',
                          durationMinutes: activeHero.runtime || (activeHeroType === 'tv' ? 48 : 118),
                          genreIds: activeHero.genres?.map((g) => g.id) || activeHero.genre_ids || [],
                        })
                      }
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Trailer
                    </button>

                    <button
                      onClick={handleToggleHeroWatchlist}
                      title={isHeroSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      aria-label={isHeroSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                      className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl backdrop-blur-md border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isHeroSaved
                          ? 'bg-white text-[#151924] border-white'
                          : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                      }`}
                    >
                      {isHeroSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span className="hidden sm:inline">
                        {isHeroSaved ? 'In Watchlist' : 'Add to Watchlist'}
                      </span>
                    </button>

                    <button
                      onClick={() => onSelectMedia(activeHero.id, activeHeroType)}
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Info className="w-4 h-4" />
                      <span>More Information</span>
                    </button>
                  </div>
                </div>

                {/* Bottom-Right: Interactive Preview Thumbnails */}
                {previewThumbnails.length > 0 && (
                  <div className="flex items-center gap-2 shrink-0">
                    {previewThumbnails.map((thumb, idx) => {
                      const isCurrent = idx === heroIndex;
                      return (
                        <button
                          key={thumb.id}
                          onClick={() => setHeroIndex(idx)}
                          aria-label={`Preview ${getMediaTitle(thumb)}`}
                          className={`relative w-16 sm:w-24 aspect-[16/10] rounded-xl overflow-hidden frosted-veil transition-[opacity,box-shadow] duration-200 cursor-pointer ${
                            isCurrent
                              ? 'ring-2 ring-white shadow-xl opacity-100'
                              : 'opacity-65 hover:opacity-100 ring-1 ring-white/25'
                          }`}
                        >
                          <MediaImage
                            src={getTmdbImageUrl(thumb.backdrop_path || thumb.poster_path, 'w342')}
                            alt={getMediaTitle(thumb)}
                            eager
                            noScaleOnLoad
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </section>
        )
      )}

      {/* 2. PARTIES SECTION */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
              Parties
            </h2>
            <input
              type="range"
              min={0}
              max={100}
              value={partyScrollRatio}
              onChange={(e) => handlePartySliderChange(Number(e.target.value))}
              aria-label="Scroll parties"
              className="hidden sm:block w-28 h-1.5 accent-[#73849C] dark:accent-slate-400 cursor-pointer"
            />
          </div>

          <button
            onClick={() => (user ? onOpenCreateParty() : onRequireAuth())}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl glass-card hover:border-[#E50914] text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#E50914]" />
            Create Party
          </button>
        </div>

        <div
          ref={partiesScrollerRef}
          onScroll={handlePartyScroll}
          className="flex items-stretch gap-4 overflow-x-auto no-scrollbar carousel-track pb-2 pt-1 -mt-1"
        >
          {allParties.length > 0 ? (
            allParties.map((party) => (
              <div
                key={party.id}
                onClick={() => onOpenPartyRoom(party)}
                className="w-[240px] sm:w-[252px] shrink-0 rounded-2xl glass-card p-4 hover:border-[#E50914]/45 gpu-card transition-[transform,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <MediaImage
                    src={getTmdbImageUrl(party.posterPath || party.backdropPath, 'w185')}
                    alt={party.movieTitle}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm"
                  />
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <Users className="w-3.5 h-3.5 text-[#E50914]" />
                    <span className="font-mono tabular-nums font-semibold">
                      {party.memberCount || 1}
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white truncate">
                    {party.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {party.description || party.movieTitle}
                  </p>
                </div>
              </div>
            ))
          ) : !hasTmdbCredentials() ? (
            DEMO_PARTY_CARDS.map((card) => (
              <div
                key={card.movieTitle}
                onClick={() =>
                  user
                    ? onOpenCreateParty({
                        name: card.name,
                        description: card.description,
                        item: card.item,
                      })
                    : onRequireAuth()
                }
                className="w-[240px] sm:w-[252px] shrink-0 rounded-2xl glass-card p-4 hover:border-[#E50914]/45 gpu-card transition-[transform,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <MediaImage
                    src={getTmdbImageUrl(card.item.poster_path || card.item.backdrop_path, 'w185')}
                    alt={card.movieTitle}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm"
                  />
                  <div className="flex items-center gap-1.5">
                    <div className="flex -space-x-1.5">
                      {DEMO_FRIEND_AVATARS.slice(0, 3).map((avatarUrl, idx) => (
                        <MediaImage
                          key={idx}
                          src={avatarUrl}
                          alt="Party viewer"
                          fallbackType="avatar"
                          className="w-6 h-6 rounded-full object-cover ring-2 ring-white dark:ring-[#1B1D24]"
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-500 dark:text-slate-400">
                      +{card.memberCount}
                    </span>
                  </div>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white truncate">
                    {card.movieTitle}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {card.description}
                  </p>
                </div>
              </div>
            ))
          ) : (
            partyTemplates.map((tpl) => (
              <div
                key={tpl.name}
                onClick={() => (user ? onOpenCreateParty(tpl) : onRequireAuth())}
                className="w-[240px] sm:w-[252px] shrink-0 rounded-2xl glass-card p-4 hover:border-[#E50914]/45 gpu-card transition-[transform,border-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <MediaImage
                    src={getTmdbImageUrl(tpl.item?.poster_path || tpl.item?.backdrop_path, 'w185')}
                    alt={tpl.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E50914]">
                    <Plus className="w-3.5 h-3.5" />
                    Host
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white truncate">
                    {tpl.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {tpl.description}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 3. CONTINUE WATCHING SLIDESHOW */}
      <section>
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
              Continue watching
            </h2>
            {!user && (
              <button
                onClick={onRequireAuth}
                className="text-xs font-semibold text-[#E50914] hover:underline cursor-pointer"
              >
                Sign in to sync
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => scrollContinueBy('left')}
              aria-label="Previous continue watching titles"
              className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scrollContinueBy('right')}
              aria-label="Next continue watching titles"
              className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={continueScrollerRef}
          className="flex items-start gap-4 overflow-x-auto no-scrollbar carousel-track pb-2 pt-1 -mt-1"
        >
          {history.length > 0 ? (
            history.map((entry: WatchHistoryItem) => (
              <div
                key={entry.id}
                className="w-[240px] sm:w-[260px] shrink-0 group cursor-pointer gpu-card transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1"
                onClick={() =>
                  onWatchNow(
                    entry.tmdbId,
                    entry.mediaType,
                    entry.mediaType === 'tv' ? entry.seasonNumber || 1 : undefined,
                    entry.mediaType === 'tv' ? entry.episodeNumber || 1 : undefined,
                  )
                }
              >
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden frosted-veil shadow-md ring-1 ring-white/40 dark:ring-white/10">
                  <MediaImage
                    src={getTmdbImageUrl(entry.backdropPath || entry.posterPath, 'w500')}
                    alt={entry.title}
                    className="w-full h-full object-cover group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/68 text-[10px] font-mono font-semibold text-white">
                    {entry.mediaType === 'tv' ? '10XP' : '40XP'}
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (user) removeHistoryItem(user.uid, entry.id);
                    }}
                    title="Remove from Continue Watching"
                    aria-label={`Remove ${entry.title}`}
                    className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/68 text-white/80 hover:text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white/90 font-mono tabular-nums">
                    <span>
                      {entry.mediaType === 'tv' && entry.seasonNumber > 0
                        ? `S${entry.seasonNumber} E${entry.episodeNumber || 1}`
                        : entry.completed
                        ? 'Completed'
                        : 'In progress'}
                    </span>
                    <span>{Math.round(entry.progressPercent)}%</span>
                  </div>

                  {/* Viewing Progress Bar */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/25">
                    <div
                      className="h-full bg-[#E50914]"
                      style={{ width: `${Math.min(100, Math.max(4, entry.progressPercent))}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[13.5px] font-semibold text-[#151924] dark:text-white truncate group-hover:text-[#E50914] transition-colors">
                      {entry.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {entry.episodeTitle || 'Resume watching'}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#E50914]">
                    Resume
                  </span>
                </div>
              </div>
            ))
          ) : !hasTmdbCredentials() ? (
            DEMO_CONTINUE_WATCHING.map((entry) => (
              <div
                key={entry.id}
                onClick={() =>
                  onWatchNow(
                    entry.tmdbId,
                    entry.mediaType,
                    entry.mediaType === 'tv' ? entry.seasonNumber || 1 : undefined,
                    entry.mediaType === 'tv' ? entry.episodeNumber || 1 : undefined,
                  )
                }
                className="w-[240px] sm:w-[260px] shrink-0 group cursor-pointer gpu-card transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1"
              >
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden frosted-veil shadow-md ring-1 ring-white/40 dark:ring-white/10">
                  <MediaImage
                    src={getTmdbImageUrl(entry.backdropPath || entry.posterPath, 'w500')}
                    alt={entry.title}
                    className="w-full h-full object-cover group-hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/68 text-[10px] font-mono font-semibold text-white">
                    {entry.xpLabel}
                  </span>

                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white/90 font-mono tabular-nums">
                    <span>
                      {entry.mediaType === 'tv' && entry.seasonNumber > 0
                        ? `S${entry.seasonNumber} E${entry.episodeNumber}`
                        : entry.episodeTitle}
                    </span>
                    <span>{entry.progressPercent}%</span>
                  </div>

                  {/* Viewing Progress Bar */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/25">
                    <div
                      className="h-full bg-[#E50914]"
                      style={{ width: `${entry.progressPercent}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-[13.5px] font-semibold text-[#151924] dark:text-white truncate group-hover:text-[#E50914] transition-colors">
                      {entry.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {entry.episodeTitle}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#E50914]">
                    Resume
                  </span>
                </div>
              </div>
            ))
          ) : (
            trendingRow.slice(0, 10).map((item) => {
              const mt = resolveMediaType(item);
              const title = getMediaTitle(item);
              return (
                <div
                  key={`start_${item.id}`}
                  onClick={() =>
                    onWatchNow(
                      item.id,
                      mt,
                      mt === 'tv' ? 1 : undefined,
                      mt === 'tv' ? 1 : undefined,
                    )
                  }
                  className="w-[240px] sm:w-[260px] shrink-0 group cursor-pointer gpu-card transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1"
                >
                  <div className="relative aspect-[16/10] rounded-2xl overflow-hidden frosted-veil shadow-md ring-1 ring-white/40 dark:ring-white/10">
                    <MediaImage
                      src={getTmdbImageUrl(item.backdrop_path || item.poster_path, 'w500')}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/68 text-[10px] font-mono font-semibold text-white">
                      {mt === 'tv' ? '10XP' : '40XP'}
                    </span>
                    <div className="absolute bottom-2.5 left-3 flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Start Watching</span>
                    </div>
                  </div>
                  <h3 className="mt-2 text-[13.5px] font-semibold text-[#151924] dark:text-white truncate group-hover:text-[#E50914] transition-colors">
                    {title}
                  </h3>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 4. FULL MOVIE & TV CATEGORIES CATALOG */}
      <section className="space-y-6">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
              <IconDiscover className="w-4 h-4" active />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
                Explore All Categories
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Trending releases, top rated cinema, genres, and television
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar carousel-track pb-1">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
                  : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
              }`}
            >
              All Categories
            </button>
            {categoryRows.map((row) => (
              <button
                key={row.key}
                onClick={() => setSelectedCategory(row.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === row.key
                    ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
                    : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
                }`}
              >
                {row.title}
              </button>
            ))}
          </div>
        </div>

        <div>
          {visibleCategoryRows.map((row) => (
            <HorizontalCarousel
              key={row.key}
              title={row.title}
              subtitle={row.subtitle}
              items={row.items}
              forcedMediaType={row.forcedMediaType}
              loading={row.loading}
              hasMore={row.page < row.totalPages}
              loadingMore={row.loadingMore}
              onLoadMore={() => handleLoadMoreRow(row.key)}
              onSelectMedia={onSelectMedia}
              onRequireAuth={onRequireAuth}
            />
          ))}
        </div>
      </section>

      {trailerState && (
        <TrailerModal
          isOpen={trailerState.isOpen}
          onClose={() => setTrailerState(null)}
          title={trailerState.title}
          tmdbId={trailerState.tmdbId}
          mediaType={trailerState.mediaType}
          backdropPath={trailerState.backdropPath}
          posterPath={trailerState.posterPath}
          videos={trailerState.videos}
          initialProgress={trailerState.progress}
          durationMinutes={trailerState.durationMinutes}
          genreIds={trailerState.genreIds}
        />
      )}
    </div>
  );
}
