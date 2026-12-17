import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Film,
  Play,
  RefreshCw,
  Search,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import {
  buildOfficialYouTubeEmbedUrl,
  buildYouTubeChannelUrl,
  buildYouTubeWatchUrl,
  fetchNollywoodCatalog,
  formatNollywoodUploadDate,
  formatYouTubeViews,
  isValidYouTubeVideoId,
  NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK,
  verifyYouTubeVideoAvailability,
} from '../services/nollywood';
import type {
  NollywoodCatalogResponse,
  NollywoodCategory,
  NollywoodChannelInfo,
  NollywoodMovieItem,
} from '../types/cineverse';
import { IconNollywood } from '../components/CineIcons';

const CATEGORY_TABS: { id: NollywoodCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Sections' },
  { id: 'latest', label: 'Latest Nollywood Movies' },
  { id: 'popular', label: 'Popular Nollywood Movies' },
  { id: 'drama', label: 'Nollywood Drama' },
  { id: 'comedy', label: 'Nollywood Comedy' },
  { id: 'action', label: 'Nollywood Action' },
  { id: 'romance', label: 'Nollywood Romance' },
];

const SHELF_CONFIG: { id: NollywoodCategory; title: string; subtitle: string }[] = [
  {
    id: 'latest',
    title: 'Latest Nollywood Movies',
    subtitle: 'Fresh full-length premieres from authorized Nigerian YouTube channels',
  },
  {
    id: 'popular',
    title: 'Popular Nollywood Movies',
    subtitle: 'Most-watched Nigerian cinema releases across verified distributors',
  },
  {
    id: 'drama',
    title: 'Nollywood Drama',
    subtitle: 'Emotional stories, royal epics, and family sagas',
  },
  {
    id: 'comedy',
    title: 'Nollywood Comedy',
    subtitle: 'Lighthearted Nigerian comedies and crowd favorites',
  },
  {
    id: 'action',
    title: 'Nollywood Action',
    subtitle: 'High-stakes thrillers, crime sagas, and action cinema',
  },
  {
    id: 'romance',
    title: 'Nollywood Romance',
    subtitle: 'Heartfelt Nigerian love stories and romantic dramas',
  },
];

interface NollywoodCardProps {
  movie: NollywoodMovieItem;
  isSelected: boolean;
  onPlay: (movie: NollywoodMovieItem) => void;
}

function NollywoodMovieCard({ movie, isSelected, onPlay }: NollywoodCardProps) {
  const [thumbFailed, setThumbFailed] = useState(false);
  const uploadDate = formatNollywoodUploadDate(movie.publishedAt);
  const viewsText = formatYouTubeViews(movie.viewCount);

  return (
    <article
      onClick={() => onPlay(movie)}
      className={`group cursor-pointer rounded-2xl glass-card overflow-hidden transition-all duration-200 hover:-translate-y-1 flex flex-col h-full ${
        isSelected
          ? 'ring-2 ring-[#E50914] shadow-lg shadow-[#E50914]/15'
          : 'hover:border-[#E50914]/60'
      }`}
    >
      <div className="relative aspect-video w-full bg-slate-900 overflow-hidden shrink-0">
        {!thumbFailed && movie.thumbnailUrl ? (
          <img
            src={movie.thumbnailHighUrl || movie.thumbnailUrl}
            alt={movie.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setThumbFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-400 p-4 text-center">
            <Film className="w-8 h-8 mb-2 text-[#E50914]" />
            <span className="text-xs font-medium line-clamp-2">{movie.title}</span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-65 group-hover:opacity-85 transition-opacity" />

        <div className="absolute inset-0 flex items-center justify-center">
          <span className="w-11 h-11 rounded-full bg-[#E50914]/92 text-white flex items-center justify-center shadow-xl scale-95 opacity-90 group-hover:scale-105 group-hover:opacity-100 transition-all">
            <Play className="w-5 h-5 fill-white ml-0.5" />
          </span>
        </div>

        {movie.durationFormatted && (
          <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-mono tabular-nums font-semibold border border-white/10">
            {movie.durationFormatted}
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-2.5">
        <div>
          <h3 className="font-display text-[14.5px] font-bold text-[#151924] dark:text-white line-clamp-2 group-hover:text-[#E50914] transition-colors leading-snug">
            {movie.title}
          </h3>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-600 dark:text-slate-300 font-medium">
            <span className="inline-flex items-center gap-1 truncate max-w-[175px]">
              <Tv className="w-3 h-3 text-[#E50914] shrink-0" />
              <span className="truncate">{movie.channelTitle}</span>
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <Calendar className="w-3 h-3 shrink-0" />
              {uploadDate}
            </span>
            {viewsText && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  <Eye className="w-3 h-3 shrink-0" />
                  {viewsText}
                </span>
              </>
            )}
          </div>

          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {movie.description || `Authorized full-length release by ${movie.channelTitle}.`}
          </p>
        </div>

        <div className="pt-2 border-t border-slate-200/60 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="capitalize font-medium text-slate-600 dark:text-slate-300">
            {movie.categories.filter((c) => c !== 'latest' && c !== 'popular').slice(0, 2).join(' · ') || 'Nollywood'}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#E50914]">
            Watch Movie
          </span>
        </div>
      </div>
    </article>
  );
}

interface NollywoodShelfProps {
  title: string;
  subtitle: string;
  movies: NollywoodMovieItem[];
  selectedVideoId?: string;
  onPlay: (movie: NollywoodMovieItem) => void;
}

function NollywoodShelf({
  title,
  subtitle,
  movies,
  selectedVideoId,
  onPlay,
}: NollywoodShelfProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(true);

  const updateEdgeState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 8);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateEdgeState();
    window.addEventListener('resize', updateEdgeState);
    return () => window.removeEventListener('resize', updateEdgeState);
  }, [movies.length, updateEdgeState]);

  const scrollBy = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.max(320, el.clientWidth * 0.78);
    el.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    });
  };

  if (movies.length === 0) return null;

  return (
    <section className="mb-9">
      <div className="flex items-end justify-between gap-4 mb-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => scrollBy('left')}
            disabled={!canLeft}
            aria-label={`Scroll ${title} left`}
            className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scrollBy('right')}
            disabled={!canRight}
            aria-label={`Scroll ${title} right`}
            className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-[#E50914] hover:text-[#E50914] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onScroll={updateEdgeState}
        className="flex items-stretch gap-4 overflow-x-auto no-scrollbar carousel-track pb-2 pt-1 -mt-1"
      >
        {movies.map((movie) => (
          <div key={movie.videoId} className="w-[290px] sm:w-[320px] shrink-0">
            <NollywoodMovieCard
              movie={movie}
              isSelected={selectedVideoId === movie.videoId}
              onPlay={onPlay}
            />
          </div>
        ))}
      </div>
    </section>
  );
}

export function NollywoodPage() {
  const [catalog, setCatalog] = useState<NollywoodCatalogResponse>({
    configured: false,
    source: 'unconfigured',
    quotaLimited: false,
    lastSyncedAt: null,
    channels: NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK,
    movies: [],
  });
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<NollywoodCategory | 'all'>('all');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('all');

  // Active YouTube Player State
  const [activeMovie, setActiveMovie] = useState<NollywoodMovieItem | null>(null);
  const [playerReloadNonce, setPlayerReloadNonce] = useState(0);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [playerBlockedReason, setPlayerBlockedReason] = useState<string | null>(null);

  const playerAnchorRef = useRef<HTMLDivElement>(null);

  const loadCatalog = useCallback(async (queryText = '') => {
    if (queryText) {
      setSearching(true);
    } else {
      setLoading(true);
    }
    try {
      const response = await fetchNollywoodCatalog({
        searchQuery: queryText,
        category: 'all',
      });
      setCatalog(response);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog('');
  }, [loadCatalog]);

  // Listen for official YouTube IFrame API postMessage error callbacks (100/101/150)
  useEffect(() => {
    if (!activeMovie) return;
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== 'https://www.youtube.com' &&
        event.origin !== 'https://www.youtube-nocookie.com'
      ) {
        return;
      }
      if (typeof event.data !== 'string') return;
      try {
        const parsed = JSON.parse(event.data) as { event?: string; info?: number };
        if (parsed.event === 'onError') {
          if (parsed.info === 101 || parsed.info === 150) {
            setPlayerBlockedReason(
              'The channel owner disabled embedded playback for this video. You can watch it directly on YouTube.',
            );
          } else if (parsed.info === 100 || parsed.info === 2 || parsed.info === 5) {
            setPlayerBlockedReason(
              'This video is unavailable, private, or cannot be loaded right now.',
            );
          }
        }
      } catch {
        // Ignore non-JSON YouTube messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeMovie]);

  const handlePlayMovie = async (movie: NollywoodMovieItem) => {
    if (!isValidYouTubeVideoId(movie.videoId)) return;
    setActiveMovie(movie);
    setPlayerReloadNonce((n) => n + 1);
    setPlayerLoading(true);
    setPlayerBlockedReason(null);

    if (playerAnchorRef.current) {
      playerAnchorRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const verification = await verifyYouTubeVideoAvailability(movie.videoId);
    if (!verification.embeddable) {
      setPlayerBlockedReason(
        verification.reason || 'This video is unavailable or restricted from embedded playback.',
      );
      setPlayerLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setActiveSearchQuery(trimmed);
    loadCatalog(trimmed);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearchQuery('');
    loadCatalog('');
  };

  const channelFilteredMovies = useMemo(() => {
    if (selectedChannelId === 'all') return catalog.movies;
    return catalog.movies.filter((m) => m.channelId === selectedChannelId);
  }, [catalog.movies, selectedChannelId]);

  const categoryShelves = useMemo(() => {
    const base = channelFilteredMovies;
    const latest = [...base].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    const popular = [...base].sort((a, b) => b.viewCount - a.viewCount);
    const byGenre = (cat: NollywoodCategory) => base.filter((m) => m.categories.includes(cat));

    return {
      latest,
      popular,
      drama: byGenre('drama'),
      comedy: byGenre('comedy'),
      action: byGenre('action'),
      romance: byGenre('romance'),
    };
  }, [channelFilteredMovies]);

  const gridMovies = useMemo(() => {
    if (selectedCategory === 'all') return channelFilteredMovies;
    return categoryShelves[selectedCategory] || channelFilteredMovies;
  }, [selectedCategory, channelFilteredMovies, categoryShelves]);

  const embedUrl = activeMovie
    ? buildOfficialYouTubeEmbedUrl(activeMovie.videoId, true)
    : '';

  const channelsList: NollywoodChannelInfo[] =
    catalog.channels.length > 0 ? catalog.channels : NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK;

  return (
    <div className="space-y-7 pb-12" ref={playerAnchorRef}>
      {/* Page Header & Search Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="w-11 h-11 rounded-2xl bg-[#E50914]/15 text-[#E50914] flex items-center justify-center shrink-0">
            <IconNollywood className="w-5 h-5" active />
          </span>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#151924] dark:text-white tracking-tight">
              Nollywood
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Authorized Nigerian cinema streamed directly via official YouTube channels
            </p>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full lg:w-[400px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Nollywood movies..."
              aria-label="Search Nollywood Movies"
              className="w-full h-11 pl-10 pr-9 rounded-2xl glass-card text-sm text-[#151924] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E50914]"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear Nollywood search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="h-11 px-4 rounded-2xl bg-[#E50914] hover:bg-[#c80812] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {/* Category Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {CATEGORY_TABS.map((tab) => {
          const active = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSelectedCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30'
                  : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]/50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Authorized Nigerian Channels Filter Strip */}
      <div className="rounded-2xl glass-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span className="text-xs font-semibold text-[#151924] dark:text-white">
              Authorized Nigerian Production & Distribution Channels
            </span>
          </div>
          {catalog.lastSyncedAt && (
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Synced {formatNollywoodUploadDate(catalog.lastSyncedAt)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            onClick={() => setSelectedChannelId('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              selectedChannelId === 'all'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                : 'bg-slate-100/80 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            All Channels ({channelsList.length})
          </button>
          {channelsList.map((ch) => {
            const active = selectedChannelId === ch.channelId;
            return (
              <div key={ch.channelId} className="inline-flex items-center shrink-0">
                <button
                  onClick={() =>
                    setSelectedChannelId((prev) =>
                      prev === ch.channelId ? 'all' : ch.channelId,
                    )
                  }
                  className={`px-3 py-1.5 rounded-l-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E50914] text-white'
                      : 'bg-slate-100/80 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                  }`}
                >
                  {ch.name}
                </button>
                <a
                  href={buildYouTubeChannelUrl(ch.channelId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Open ${ch.name} on YouTube`}
                  className="px-2 py-1.5 rounded-r-lg bg-slate-200/70 dark:bg-white/[0.09] text-slate-500 dark:text-slate-400 hover:text-[#E50914] border-l border-white/20 dark:border-white/10"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            );
          })}
        </div>
      </div>

      {/* Official In-App YouTube Embedded Theater Player */}
      {activeMovie && (
        <section className="rounded-3xl glass-panel overflow-hidden shadow-2xl border border-slate-200/80 dark:border-white/10">
          <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Youtube className="w-4 h-4 text-[#E50914] shrink-0" />
                <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                  {activeMovie.channelTitle}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatNollywoodUploadDate(activeMovie.publishedAt)}
                </span>
                {activeMovie.durationFormatted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeMovie.durationFormatted}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#151924] dark:text-white truncate mt-0.5">
                {activeMovie.title}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setPlayerBlockedReason(null);
                  setPlayerLoading(true);
                  setPlayerReloadNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E50914] hover:text-[#E50914] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reload Player
              </button>
              <a
                href={buildYouTubeWatchUrl(activeMovie.videoId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-card text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#E50914] hover:text-[#E50914]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                YouTube
              </a>
              <button
                onClick={() => setActiveMovie(null)}
                aria-label="Close Nollywood player"
                className="w-8 h-8 rounded-full glass-card flex items-center justify-center text-slate-500 hover:text-[#E50914] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full bg-black">
            {playerBlockedReason ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-white">
                <AlertTriangle className="w-11 h-11 text-amber-400 mb-3" />
                <h3 className="font-display text-lg font-bold">
                  Embedded Playback Unavailable
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1.5 max-w-md">
                  {playerBlockedReason}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={buildYouTubeWatchUrl(activeMovie.videoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold transition-colors"
                  >
                    <Youtube className="w-4 h-4" />
                    Watch on YouTube
                  </a>
                  <button
                    onClick={() => {
                      setPlayerBlockedReason(null);
                      setPlayerLoading(true);
                      setPlayerReloadNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Retry Embed
                  </button>
                </div>
              </div>
            ) : (
              <>
                {playerLoading && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/75 text-white gap-2">
                    <div className="w-9 h-9 rounded-full border-2 border-white/25 border-t-[#E50914] animate-spin" />
                    <span className="text-xs font-medium text-slate-200">
                      Loading official YouTube player...
                    </span>
                  </div>
                )}
                <iframe
                  key={`${activeMovie.videoId}_${playerReloadNonce}`}
                  src={embedUrl}
                  title={`${activeMovie.title} — YouTube`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  onLoad={() => setPlayerLoading(false)}
                />
              </>
            )}
          </div>

          {activeMovie.description && (
            <div className="px-5 py-4 bg-white/40 dark:bg-white/[0.02] border-t border-slate-200/70 dark:border-white/10">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                {activeMovie.description}
              </p>
            </div>
          )}
        </section>
      )}

      {/* Quota or API Configuration Notice */}
      {(catalog.quotaLimited || catalog.message) && (
        <div className="rounded-2xl glass-card p-4 border-amber-500/35 bg-amber-500/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-[#151924] dark:text-white">
                {catalog.quotaLimited
                  ? 'YouTube API Quota Limit Reached'
                  : catalog.configured
                    ? 'Nollywood Catalog Notice'
                    : 'Server YouTube API Configuration Required'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {catalog.message}
              </p>
            </div>
          </div>
          <button
            onClick={() => loadCatalog(activeSearchQuery)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-[#151924] dark:text-white hover:border-[#E50914] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="rounded-2xl glass-card overflow-hidden p-4 space-y-3">
              <div className="aspect-video rounded-xl frosted-veil" />
              <div className="h-4 w-4/5 rounded frosted-veil" />
              <div className="h-3 w-3/5 rounded frosted-veil" />
              <div className="h-3 w-full rounded frosted-veil" />
            </div>
          ))}
        </div>
      ) : channelFilteredMovies.length === 0 ? (
        <div className="rounded-3xl glass-card p-8 text-center max-w-2xl mx-auto">
          <Youtube className="w-11 h-11 text-[#E50914] mx-auto mb-3 opacity-90" />
          <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
            {activeSearchQuery
              ? `No Nollywood movies matched "${activeSearchQuery}"`
              : catalog.configured
                ? 'No embeddable Nollywood movies available right now'
                : 'Connect YOUTUBE_API_KEY to Stream Nollywood Movies'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            {activeSearchQuery
              ? 'Try another actor, channel name, or Nollywood title keyword.'
              : catalog.configured
                ? 'No embeddable feature-length uploads matched your filter. Try selecting All Channels or refreshing.'
                : 'Once YOUTUBE_API_KEY is added in your Vercel project settings (and optional Firebase Service Account credentials for scheduled Firestore caching), RedCharger automatically fetches and plays official Nigerian films here.'}
          </p>
          {activeSearchQuery && (
            <button
              onClick={handleClearSearch}
              className="mt-4 px-4 py-2 rounded-xl bg-[#E50914] text-white text-xs font-semibold hover:bg-[#c80812] cursor-pointer"
            >
              Reset Search
            </button>
          )}
        </div>
      ) : activeSearchQuery || selectedCategory !== 'all' || selectedChannelId !== 'all' ? (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#151924] dark:text-white">
              {activeSearchQuery
                ? `Search Results for "${activeSearchQuery}"`
                : CATEGORY_TABS.find((t) => t.id === selectedCategory)?.label || 'Nollywood Movies'}
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {gridMovies.length} {gridMovies.length === 1 ? 'movie' : 'movies'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {gridMovies.map((movie) => (
              <NollywoodMovieCard
                key={movie.videoId}
                movie={movie}
                isSelected={activeMovie?.videoId === movie.videoId}
                onPlay={handlePlayMovie}
              />
            ))}
          </div>
        </section>
      ) : (
        <div>
          {SHELF_CONFIG.map((shelf) => (
            <NollywoodShelf
              key={shelf.id}
              title={shelf.title}
              subtitle={shelf.subtitle}
              movies={categoryShelves[shelf.id]}
              selectedVideoId={activeMovie?.videoId}
              onPlay={handlePlayMovie}
            />
          ))}
        </div>
      )}
    </div>
  );
}
