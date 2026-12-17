import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Info,
  ListVideo,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  Star,
  Tv,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { upsertWatchProgress } from '../services/cineverseDb';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbImageUrl,
  TmdbApiError,
  tmdbService,
} from '../services/tmdb';
import {
  buildServerEmbedUrl,
  getServerLabel,
  parseVidFastMessage,
  STREAM_SERVERS,
  type StreamServerId,
  validatePlaybackParams,
  VIDFAST_IFRAME_ALLOW,
} from '../services/videoProviders';
import type {
  MediaType,
  TmdbEpisode,
  TmdbMediaItem,
  TmdbSeasonDetail,
  TmdbVideo,
} from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { TrailerModal } from '../components/TrailerModal';
import { applySeoMetadata, buildMediaStructuredData } from '../utils/seo';

interface WatchPageProps {
  tmdbId: number;
  mediaType: MediaType;
  seasonNumber?: number;
  episodeNumber?: number;
  onChangeEpisode: (season: number, episode: number) => void;
  onBackToDetails: (id: number, mediaType: MediaType) => void;
  onBackToBrowse: () => void;
  onRequireAuth: () => void;
}

type PlayerStatus = 'loading' | 'loaded' | 'timeout' | 'error';

const PLAYER_LOAD_TIMEOUT_MS = 8500;

export function WatchPage({
  tmdbId,
  mediaType,
  seasonNumber = 1,
  episodeNumber = 1,
  onChangeEpisode,
  onBackToDetails,
  onBackToBrowse,
  onRequireAuth,
}: WatchPageProps) {
  const { user, settings, history } = useAuth();
  const lang = settings?.language || 'en-US';

  const [details, setDetails] = useState<TmdbMediaItem | null>(null);
  const [videos, setVideos] = useState<TmdbVideo[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [detailsError, setDetailsError] = useState<{
    message: string;
    isMissing: boolean;
  } | null>(null);

  const [selectedSeason, setSelectedSeason] = useState<number>(
    mediaType === 'tv' ? Math.max(1, seasonNumber || 1) : 0,
  );
  const [selectedEpisode, setSelectedEpisode] = useState<number>(
    mediaType === 'tv' ? Math.max(1, episodeNumber || 1) : 0,
  );
  const [seasonDetail, setSeasonDetail] = useState<TmdbSeasonDetail | null>(null);
  const [loadingSeason, setLoadingSeason] = useState(false);

  const [activeServer, setActiveServer] = useState<StreamServerId>('vidfast');
  const [playerStatus, setPlayerStatus] = useState<PlayerStatus>('loading');
  const [playerErrorText, setPlayerErrorText] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const episodePanelRef = useRef<HTMLElement>(null);
  const recordedHistoryKeyRef = useRef<string>('');
  const lastTelemetrySyncRef = useRef<number>(0);

  useEffect(() => {
    setActiveServer('videasy');
    setPlayerStatus('loading');
    setPlayerErrorText(null);
    if (mediaType === 'tv') {
      setSelectedSeason(seasonNumber >= 1 ? seasonNumber : 1);
      setSelectedEpisode(episodeNumber >= 1 ? episodeNumber : 1);
    } else {
      setSelectedSeason(0);
      setSelectedEpisode(0);
    }
  }, [tmdbId, mediaType, seasonNumber, episodeNumber]);

  const paramCheck = useMemo(
    () =>
      validatePlaybackParams({
        mediaType,
        tmdbId,
        seasonNumber: mediaType === 'tv' ? selectedSeason : undefined,
        episodeNumber: mediaType === 'tv' ? selectedEpisode : undefined,
      }),
    [mediaType, tmdbId, selectedSeason, selectedEpisode],
  );

  const embedResolution = useMemo(() => {
    if (!paramCheck.ok) {
      return { ok: false as const, error: paramCheck.error };
    }
    return buildServerEmbedUrl(activeServer, paramCheck.data);
  }, [paramCheck, activeServer]);

  const loadMetadata = async () => {
    if (!paramCheck.ok) {
      setLoadingDetails(false);
      return;
    }
    setLoadingDetails(true);
    setDetailsError(null);
    try {
      const [detRes, vidRes] = await Promise.all([
        mediaType === 'tv'
          ? tmdbService.getTvDetails(tmdbId, lang)
          : tmdbService.getMovieDetails(tmdbId, lang),
        mediaType === 'tv'
          ? tmdbService.getTvVideos(tmdbId, lang)
          : tmdbService.getMovieVideos(tmdbId, lang),
      ]);
      setDetails(detRes);
      setVideos(vidRes.results);
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setDetailsError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setDetailsError({
          message: 'Unable to load title metadata from TMDB.',
          isMissing: false,
        });
      }
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    loadMetadata();
  }, [tmdbId, mediaType, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!details) return;
    const mediaTitle = getMediaTitle(details);
    const epTag = mediaType === 'tv' ? ` S${selectedSeason} E${selectedEpisode}` : '';
    const pageTitle = `Watch ${mediaTitle}${epTag} Online | RedCharger`;
    const posterOrBackdrop =
      (details.backdrop_path
        ? getTmdbImageUrl(details.backdrop_path, 'w1280')
        : details.poster_path
        ? getTmdbImageUrl(details.poster_path, 'w500')
        : null) || undefined;

    applySeoMetadata({
      title: pageTitle,
      description:
        details.overview ||
        `Stream ${mediaTitle}${epTag} in a responsive player on RedCharger.`,
      ogType: mediaType === 'tv' ? 'video.tv_show' : 'video.movie',
      imageUrl: posterOrBackdrop,
      structuredData: buildMediaStructuredData({
        tmdbId,
        mediaType,
        title: mediaTitle,
        overview: details.overview || '',
        releaseDate: details.release_date || details.first_air_date,
        genres: details.genres?.map((g) => g.name),
        posterUrl: posterOrBackdrop,
        rating: details.vote_average,
        voteCount: details.vote_count,
        isWatchPage: true,
      }),
    });
  }, [details, tmdbId, mediaType, selectedSeason, selectedEpisode]);

  useEffect(() => {
    if (mediaType !== 'tv' || !paramCheck.ok || selectedSeason < 1) return;
    let active = true;
    setLoadingSeason(true);
    tmdbService
      .getTvSeasonDetails(tmdbId, selectedSeason, lang)
      .then((res) => {
        if (active) setSeasonDetail(res);
      })
      .catch(() => {
        if (active) setSeasonDetail(null);
      })
      .finally(() => {
        if (active) setLoadingSeason(false);
      });
    return () => {
      active = false;
    };
  }, [tmdbId, mediaType, selectedSeason, lang, paramCheck.ok]);

  useEffect(() => {
    if (!embedResolution.ok) {
      setPlayerStatus('error');
      setPlayerErrorText(embedResolution.error);
      return;
    }

    setPlayerStatus('loading');
    setPlayerErrorText(null);

    const timer = window.setTimeout(() => {
      setPlayerStatus((prev) => (prev === 'loading' ? 'timeout' : prev));
    }, PLAYER_LOAD_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [embedResolution, retryNonce]);

  useEffect(() => {
    if (playerStatus === 'timeout' && activeServer === 'vidfast') {
      setActiveServer('videasy');
      setPlayerStatus('loading');
      setRetryNonce((n) => n + 1);
    }
  }, [playerStatus, activeServer]);

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  const currentEpisodeObj: TmdbEpisode | undefined = useMemo(() => {
    if (mediaType !== 'tv' || !seasonDetail?.episodes) return undefined;
    return seasonDetail.episodes.find((ep) => ep.episode_number === selectedEpisode);
  }, [mediaType, seasonDetail, selectedEpisode]);

  // Record watch history in Firebase when signed in
  useEffect(() => {
    if (!user || !details || !embedResolution.ok) return;
    if (mediaType === 'tv' && loadingSeason) return;

    const recordKey = `${user.uid}_${mediaType}_${tmdbId}_S${selectedSeason}_E${selectedEpisode}`;
    if (recordedHistoryKeyRef.current === recordKey) return;
    recordedHistoryKeyRef.current = recordKey;

    const docId = `${mediaType}_${tmdbId}`;
    const existing = history.find((h) => h.id === docId);

    const isSameEpisode =
      existing &&
      existing.mediaType === 'tv' &&
      existing.seasonNumber === selectedSeason &&
      existing.episodeNumber === selectedEpisode;

    const preservedProgress =
      mediaType === 'movie'
        ? existing?.completed
          ? 100
          : Math.max(15, existing?.progressPercent || 15)
        : isSameEpisode
        ? existing?.completed
          ? 100
          : Math.max(15, existing?.progressPercent || 15)
        : 15;

    const preservedCompleted =
      mediaType === 'movie'
        ? Boolean(existing?.completed)
        : Boolean(isSameEpisode && existing?.completed);

    const runtimeMinutes =
      mediaType === 'tv'
        ? currentEpisodeObj?.runtime || 45
        : details.runtime || 115;

    upsertWatchProgress(user.uid, {
      tmdbId,
      mediaType,
      title: getMediaTitle(details),
      backdropPath: details.backdrop_path || '',
      posterPath: details.poster_path || '',
      seasonNumber: mediaType === 'tv' ? selectedSeason : 0,
      episodeNumber: mediaType === 'tv' ? selectedEpisode : 0,
      episodeTitle:
        mediaType === 'tv'
          ? currentEpisodeObj?.name || `Episode ${selectedEpisode}`
          : existing?.episodeTitle || '',
      progressPercent: preservedProgress,
      durationMinutes: runtimeMinutes,
      completed: preservedCompleted,
      trailerKey: activeServer,
      genreIds: details.genres?.map((g) => g.id) || details.genre_ids || [],
    }).catch(() => {
      // Non-blocking history sync
    });
  }, [
    user,
    details,
    embedResolution,
    mediaType,
    tmdbId,
    selectedSeason,
    selectedEpisode,
    loadingSeason,
    currentEpisodeObj,
    history,
  ]);

  // Listen to trusted postMessage updates from https://vidfast.vc
  useEffect(() => {
    if (!embedResolution.ok || !user || !details) return;

    const onMessage = (event: MessageEvent) => {
      const telemetry = parseVidFastMessage(event);
      if (!telemetry || telemetry.progressPercent === undefined) return;

      const now = Date.now();
      if (now - lastTelemetrySyncRef.current < 20000 && telemetry.progressPercent < 95) {
        return;
      }
      lastTelemetrySyncRef.current = now;

      upsertWatchProgress(user.uid, {
        tmdbId,
        mediaType,
        title: getMediaTitle(details),
        backdropPath: details.backdrop_path || '',
        posterPath: details.poster_path || '',
        seasonNumber: mediaType === 'tv' ? selectedSeason : 0,
        episodeNumber: mediaType === 'tv' ? selectedEpisode : 0,
        episodeTitle:
          mediaType === 'tv'
            ? currentEpisodeObj?.name || `Episode ${selectedEpisode}`
            : '',
        progressPercent: telemetry.progressPercent,
        durationMinutes:
          mediaType === 'tv'
            ? currentEpisodeObj?.runtime || 45
            : details.runtime || 115,
        completed: telemetry.progressPercent >= 95,
        trailerKey: activeServer,
        genreIds: details.genres?.map((g) => g.id) || details.genre_ids || [],
      }).catch(() => {
        // Non-blocking sync
      });
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [
    embedResolution,
    user,
    details,
    tmdbId,
    mediaType,
    selectedSeason,
    selectedEpisode,
    currentEpisodeObj,
  ]);

  const playableSeasons = useMemo(() => {
    if (mediaType !== 'tv' || !details?.seasons) return [];
    return details.seasons.filter((s) => s.season_number >= 1);
  }, [mediaType, details]);

  const { prevTarget, nextTarget } = useMemo(() => {
    if (mediaType !== 'tv') {
      return { prevTarget: null, nextTarget: null };
    }

    const episodes = seasonDetail?.episodes || [];
    const currentIdx = episodes.findIndex((e) => e.episode_number === selectedEpisode);

    let prev: { season: number; episode: number } | null = null;
    let next: { season: number; episode: number } | null = null;

    if (episodes.length > 0 && currentIdx !== -1) {
      if (currentIdx > 0) {
        prev = {
          season: selectedSeason,
          episode: episodes[currentIdx - 1].episode_number,
        };
      } else {
        const seasonIdx = playableSeasons.findIndex(
          (s) => s.season_number === selectedSeason,
        );
        if (seasonIdx > 0) {
          const prevSeason = playableSeasons[seasonIdx - 1];
          prev = {
            season: prevSeason.season_number,
            episode: Math.max(1, prevSeason.episode_count || 1),
          };
        }
      }

      if (currentIdx < episodes.length - 1) {
        next = {
          season: selectedSeason,
          episode: episodes[currentIdx + 1].episode_number,
        };
      } else {
        const seasonIdx = playableSeasons.findIndex(
          (s) => s.season_number === selectedSeason,
        );
        if (seasonIdx !== -1 && seasonIdx < playableSeasons.length - 1) {
          const nextSeason = playableSeasons[seasonIdx + 1];
          next = {
            season: nextSeason.season_number,
            episode: 1,
          };
        }
      }
    } else {
      if (selectedEpisode > 1) {
        prev = { season: selectedSeason, episode: selectedEpisode - 1 };
      } else if (selectedSeason > 1) {
        prev = { season: selectedSeason - 1, episode: 1 };
      }
      next = { season: selectedSeason, episode: selectedEpisode + 1 };
    }

    return { prevTarget: prev, nextTarget: next };
  }, [mediaType, seasonDetail, selectedEpisode, selectedSeason, playableSeasons]);

  const handleToggleFullscreen = async () => {
    const container = playerContainerRef.current as
      | (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    const frame = iframeRef.current as
      | (HTMLIFrameElement & { webkitRequestFullscreen?: () => Promise<void> | void })
      | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else if (container?.requestFullscreen) {
        await container.requestFullscreen();
      } else if (container?.webkitRequestFullscreen) {
        await container.webkitRequestFullscreen();
      } else if (frame?.requestFullscreen) {
        await frame.requestFullscreen();
      } else if (frame?.webkitRequestFullscreen) {
        await frame.webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen denied or unsupported on iOS standalone frames
    }
  };

  const handleRetryPlayer = () => {
    setPlayerStatus('loading');
    setPlayerErrorText(null);
    setRetryNonce((n) => n + 1);
  };

  const handleSelectEpisode = (season: number, episode: number) => {
    setSelectedSeason(season);
    setSelectedEpisode(episode);
    onChangeEpisode(season, episode);
    playerContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  if (!paramCheck.ok) {
    return (
      <div className="rounded-3xl bg-white dark:bg-[#1B1D24] border border-slate-200 dark:border-white/10 p-8 text-center max-w-2xl mx-auto my-8">
        <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          Invalid Playback Request
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6">
          {paramCheck.error}
        </p>
        <button
          onClick={onBackToBrowse}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Browse
        </button>
      </div>
    );
  }

  const title = details ? getMediaTitle(details) : `TMDB #${tmdbId}`;
  const year = details ? getMediaYear(details) : '';

  return (
    <div className="space-y-6 pb-8">
      {/* Top Navigation & Episode Shortcut */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => onBackToDetails(tmdbId, mediaType)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-card hover:border-[#E50914] text-xs sm:text-sm font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {mediaType === 'tv' ? 'Series' : 'Movie'} Details</span>
          </button>

          {mediaType === 'tv' && (
            <button
              onClick={() =>
                episodePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-card hover:border-[#E50914]/50 text-xs font-semibold text-[#151924] dark:text-slate-200 transition-colors cursor-pointer shrink-0"
            >
              <ListVideo className="w-4 h-4 text-[#E50914]" />
              <span>Season &amp; Episodes</span>
            </button>
          )}
        </div>

        {!user && (
          <button
            onClick={onRequireAuth}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
          >
            Sign in to save progress
          </button>
        )}
      </div>

      {/* Responsive 16:9 Cinema Video Player */}
      <section className="rounded-[24px] bg-[#0B0C10] border border-slate-200/80 dark:border-white/[0.08] shadow-2xl overflow-hidden">
        <div
          ref={playerContainerRef}
          className="relative w-full aspect-video max-h-[78vh] bg-black overflow-hidden"
        >
          {embedResolution.ok ? (
            <iframe
              ref={iframeRef}
              id={activeServer === 'vidbolt' ? 'vidbolt-player' : undefined}
              key={`${embedResolution.embedUrl}_${retryNonce}`}
              src={embedResolution.embedUrl}
              title={
                mediaType === 'tv'
                  ? `${title} Season ${selectedSeason} Episode ${selectedEpisode}`
                  : title
              }
              className="w-full h-full border-0 block"
              allow={
                activeServer === 'vidbolt'
                  ? 'autoplay; encrypted-media; picture-in-picture; fullscreen'
                  : VIDFAST_IFRAME_ALLOW
              }
              referrerPolicy={
                activeServer === 'videasy'
                  ? 'no-referrer'
                  : activeServer === 'vidbolt'
                  ? undefined
                  : 'origin'
              }
              allowFullScreen
              onLoad={() => setPlayerStatus('loaded')}
              onError={() => {
                if (activeServer === 'videasy') {
                  setActiveServer('vidsrc');
                  setPlayerStatus('loading');
                  setRetryNonce((n) => n + 1);
                } else if (activeServer === 'vidsrc') {
                  setActiveServer('vidfast');
                  setPlayerStatus('loading');
                  setRetryNonce((n) => n + 1);
                } else {
                  setPlayerStatus('error');
                  setPlayerErrorText(
                    'The video stream host could not be reached inside this browser frame.',
                  );
                }
              }}
            />
          ) : null}

          {playerStatus === 'loading' && (
            <div className="absolute inset-0 bg-[#0B0C10]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center pointer-events-none">
              <Loader2 className="w-9 h-9 text-[#E50914] animate-spin mb-3" />
              <p className="text-sm font-semibold text-white">
                Connecting to {getServerLabel(activeServer)} Stream...
              </p>
              <p className="text-xs text-slate-400 mt-1">
                TMDB #{tmdbId}
                {mediaType === 'tv' ? ` · S${selectedSeason} E${selectedEpisode}` : ''}
              </p>
            </div>
          )}

          {(playerStatus === 'timeout' || playerStatus === 'error') && (
            <div className="absolute inset-0 bg-[#0B0C10]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-10">
              <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-[#E50914] flex items-center justify-center mb-3">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-white mb-1.5">
                {playerStatus === 'error'
                  ? 'Playback Stream Unavailable'
                  : 'Player Is Taking Longer Than Expected'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mb-5">
                {playerErrorText ||
                  'Not playing? Switch to another server below, or retry the player.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {STREAM_SERVERS.filter((srv) => srv.id !== activeServer).map((srv) => (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => {
                      setActiveServer(srv.id);
                      setPlayerStatus('loading');
                      setPlayerErrorText(null);
                      setRetryNonce((n) => n + 1);
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold cursor-pointer"
                  >
                    Switch to {srv.label}
                  </button>
                ))}
                <button
                  onClick={handleRetryPlayer}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry Player
                </button>
                {embedResolution.ok && activeServer !== 'vidbolt' && (
                  <a
                    href={embedResolution.embedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open in New Tab
                  </a>
                )}
                {videos.length > 0 && (
                  <button
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Film className="w-4 h-4" />
                    Official Trailer
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Real Player Utility Bar */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#141519] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-300 truncate">
              {mediaType === 'tv' ? (
                <Tv className="w-4 h-4 text-[#E50914] shrink-0" />
              ) : (
                <Film className="w-4 h-4 text-[#E50914] shrink-0" />
              )}
              <span className="truncate font-sans font-semibold text-white">
                {title}
              </span>
              {mediaType === 'tv' && (
                <span className="text-slate-400 shrink-0">
                  · S{selectedSeason} E{selectedEpisode}
                  {currentEpisodeObj?.name ? ` — ${currentEpisodeObj.name}` : ''}
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-400/25 text-[11px] font-medium text-amber-300">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>Not playing? Switch server</span>
            </span>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-white/10">
              {STREAM_SERVERS.map((srv) => (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => {
                    setActiveServer(srv.id);
                    setPlayerStatus('loading');
                    setPlayerErrorText(null);
                    setRetryNonce((n) => n + 1);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    activeServer === srv.id
                      ? 'bg-[#E50914] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {srv.label}
                </button>
              ))}
            </div>

            {mediaType === 'tv' && (
              <>
                <button
                  onClick={() =>
                    prevTarget && handleSelectEpisode(prevTarget.season, prevTarget.episode)
                  }
                  disabled={!prevTarget}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 disabled:pointer-events-none text-xs font-semibold transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous Episode</span>
                </button>

                <button
                  onClick={() =>
                    nextTarget && handleSelectEpisode(nextTarget.season, nextTarget.episode)
                  }
                  disabled={!nextTarget}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] disabled:opacity-35 disabled:pointer-events-none text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Next Episode</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              onClick={handleRetryPlayer}
              title="Reload video player"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retry</span>
            </button>

            {embedResolution.ok && activeServer !== 'vidbolt' && (
              <a
                href={embedResolution.embedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
                title="Open direct player URL in a new tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Tab</span>
              </a>
            )}

            <button
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Title Metadata Overview */}
      {detailsError ? (
        <TmdbStatusBanner
          error={detailsError.message}
          isMissingCredentials={detailsError.isMissing}
          onRetry={loadMetadata}
        />
      ) : loadingDetails ? (
        <div className="rounded-3xl glass-panel p-6 animate-pulse space-y-3">
          <div className="h-7 w-1/3 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-4 w-1/4 rounded bg-slate-200 dark:bg-white/10" />
          <div className="h-16 w-3/4 rounded bg-slate-200 dark:bg-white/10" />
        </div>
      ) : (
        details && (
          <section className="rounded-3xl glass-panel p-5 sm:p-7 flex flex-col sm:flex-row gap-5 sm:gap-7 items-start">
            <MediaImage
              src={getTmdbImageUrl(details.poster_path, 'w342')}
              alt={title}
              className="w-24 sm:w-32 aspect-[2/3] rounded-2xl object-cover shadow-md shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#151924] dark:text-white tracking-tight">
                    {title}
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {year && <span className="font-mono tabular-nums">{year}</span>}
                    {details.vote_average > 0 && (
                      <>
                        {year && <span aria-hidden="true">·</span>}
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#151924] dark:text-white font-semibold">
                          <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                          {details.vote_average.toFixed(1)}
                        </span>
                      </>
                    )}
                    {details.genres && details.genres.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{details.genres.map((g) => g.name).join(' · ')}</span>
                      </>
                    )}
                    {mediaType === 'tv' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums font-semibold text-[#E50914]">
                          Season {selectedSeason}, Episode {selectedEpisode}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {videos.length > 0 && (
                    <button
                      onClick={() => setTrailerOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
                    >
                      <Film className="w-3.5 h-3.5 text-[#E50914]" />
                      <span>Trailer</span>
                    </button>
                  )}
                  <button
                    onClick={() => onBackToDetails(tmdbId, mediaType)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Full Details</span>
                  </button>
                </div>
              </div>

              {mediaType === 'tv' && currentEpisodeObj && (
                <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                  <p className="text-xs font-mono tabular-nums font-bold text-[#E50914]">
                    Now Playing · S{selectedSeason} E{selectedEpisode}
                  </p>
                  <p className="text-sm font-semibold text-[#151924] dark:text-white mt-0.5">
                    {currentEpisodeObj.name}
                  </p>
                  {currentEpisodeObj.overview && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {currentEpisodeObj.overview}
                    </p>
                  )}
                </div>
              )}

              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                {details.overview || 'No synopsis available for this title.'}
              </p>
            </div>
          </section>
        )
      )}

      {/* TV Season & Episode Selector */}
      {mediaType === 'tv' && (
        <section
          ref={episodePanelRef}
          className="rounded-3xl glass-panel p-5 sm:p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <Tv className="w-5 h-5 text-[#E50914]" />
              <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
                Seasons &amp; Episodes
              </h2>
            </div>

            {playableSeasons.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {playableSeasons.map((season) => (
                  <button
                    key={season.id}
                    onClick={() => handleSelectEpisode(season.season_number, 1)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedSeason === season.season_number
                        ? 'bg-[#E50914] text-white'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {season.name} ({season.episode_count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {loadingSeason ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-2xl bg-slate-100 dark:bg-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : seasonDetail?.episodes?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[500px] overflow-y-auto cine-scroll pr-1">
              {seasonDetail.episodes.map((ep) => {
                const isCurrent = ep.episode_number === selectedEpisode;
                return (
                  <button
                    key={ep.id}
                    onClick={() =>
                      handleSelectEpisode(selectedSeason, ep.episode_number)
                    }
                    className={`text-left flex items-start gap-3.5 p-3 rounded-2xl border transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#E50914]/10 border-[#E50914]/60 shadow-sm'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200/70 dark:border-white/[0.06] hover:border-[#E50914]/40'
                    }`}
                  >
                    <div className="relative w-28 sm:w-32 aspect-video rounded-xl overflow-hidden shrink-0 bg-slate-900">
                      <MediaImage
                        src={getTmdbImageUrl(ep.still_path || details?.backdrop_path, 'w342')}
                        alt={ep.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center ${
                            isCurrent
                              ? 'bg-[#E50914] text-white'
                              : 'bg-black/60 text-white'
                          }`}
                        >
                          <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono tabular-nums font-bold text-[#E50914]">
                          S{selectedSeason} E{ep.episode_number}
                        </span>
                        {ep.runtime && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">
                            {ep.runtime}m
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[#151924] dark:text-white truncate mt-0.5">
                        {ep.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                        {ep.overview || 'Episode synopsis unavailable.'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Episode listings were not returned by TMDB for Season {selectedSeason}. Use the episode selector below to jump directly:
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((epNum) => (
                  <button
                    key={epNum}
                    onClick={() => handleSelectEpisode(selectedSeason, epNum)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      selectedEpisode === epNum
                        ? 'bg-[#E50914] text-white'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    E{epNum}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {details && (
        <TrailerModal
          isOpen={trailerOpen}
          onClose={() => setTrailerOpen(false)}
          title={title}
          tmdbId={tmdbId}
          mediaType={mediaType}
          backdropPath={details.backdrop_path || ''}
          posterPath={details.poster_path || ''}
          videos={videos}
          durationMinutes={details.runtime || (mediaType === 'tv' ? 48 : 115)}
          genreIds={details.genres?.map((g) => g.id) || []}
        />
      )}
    </div>
  );
}
