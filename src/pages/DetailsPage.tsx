import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Loader2,
  MessageSquarePlus,
  Play,
  Send,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  addToWatchlist,
  awardUserXpAndStats,
  createReview,
  deleteReview,
  fetchReviewsForTitle,
  removeFromWatchlist,
  sendDirectMessage,
  toggleWatchlistWatched,
  upsertWatchProgress,
} from '../services/cineverseDb';
import {
  computeRealMatchPercentage,
  getMediaTitle,
  getMediaYear,
  getTmdbImageUrl,
  TmdbApiError,
  tmdbService,
} from '../services/tmdb';
import type {
  MediaType,
  ReviewItem,
  TmdbCredits,
  TmdbMediaItem,
  TmdbSeasonDetail,
  TmdbVideo,
  TmdbWatchProviderCountry,
} from '../types/cineverse';
import { HorizontalCarousel } from '../components/HorizontalCarousel';
import { MediaImage } from '../components/MediaImage';
import { TmdbStatusBanner } from '../components/TmdbStatusBanner';
import { TrailerModal } from '../components/TrailerModal';
import { IconParties, IconTvShows } from '../components/CineIcons';
import { applySeoMetadata, buildMediaStructuredData } from '../utils/seo';

interface DetailsPageProps {
  tmdbId: number;
  mediaType: MediaType;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onWatchNow: (
    id: number,
    mediaType: MediaType,
    seasonNumber?: number,
    episodeNumber?: number,
  ) => void;
  onSelectPerson: (personId: number) => void;
  onCreatePartyForItem: (item: TmdbMediaItem) => void;
  onRequireAuth: () => void;
}

export function DetailsPage({
  tmdbId,
  mediaType,
  onSelectMedia,
  onWatchNow,
  onSelectPerson,
  onCreatePartyForItem,
  onRequireAuth,
}: DetailsPageProps) {
  const {
    user,
    profile,
    settings,
    watchlist,
    history,
    friendships,
    friendProfiles,
    userGenreWeights,
  } = useAuth();

  const lang = settings?.language || 'en-US';
  const country = settings?.country || 'US';

  const [details, setDetails] = useState<TmdbMediaItem | null>(null);
  const [credits, setCredits] = useState<TmdbCredits | null>(null);
  const [videos, setVideos] = useState<TmdbVideo[]>([]);
  const [similar, setSimilar] = useState<TmdbMediaItem[]>([]);
  const [recommendations, setRecommendations] = useState<TmdbMediaItem[]>([]);
  const [providers, setProviders] = useState<TmdbWatchProviderCountry | null>(null);
  const [providerRegion, setProviderRegion] = useState(country);

  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [seasonDetail, setSeasonDetail] = useState<TmdbSeasonDetail | null>(null);
  const [loadingSeason, setLoadingSeason] = useState(false);

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewRating, setReviewRating] = useState(8);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const [trailerOpen, setTrailerOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; isMissing: boolean } | null>(null);

  const docId = `${mediaType}_${tmdbId}`;
  const watchlistEntry = watchlist.find((w) => w.id === docId);
  const isSaved = Boolean(watchlistEntry);
  const isWatched = Boolean(watchlistEntry?.watched);

  const loadAllDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const [detRes, credRes, vidRes, simRes, recRes, provRes] = await Promise.all([
        mediaType === 'tv'
          ? tmdbService.getTvDetails(tmdbId, lang)
          : tmdbService.getMovieDetails(tmdbId, lang),
        mediaType === 'tv'
          ? tmdbService.getTvCredits(tmdbId, lang)
          : tmdbService.getMovieCredits(tmdbId, lang),
        mediaType === 'tv'
          ? tmdbService.getTvVideos(tmdbId, lang)
          : tmdbService.getMovieVideos(tmdbId, lang),
        mediaType === 'tv'
          ? tmdbService.getTvSimilar(tmdbId, 1, lang)
          : tmdbService.getMovieSimilar(tmdbId, 1, lang),
        mediaType === 'tv'
          ? tmdbService.getTvRecommendations(tmdbId, 1, lang)
          : tmdbService.getMovieRecommendations(tmdbId, 1, lang),
        mediaType === 'tv'
          ? tmdbService.getTvWatchProviders(tmdbId)
          : tmdbService.getMovieWatchProviders(tmdbId),
      ]);

      setDetails(detRes);
      setCredits(credRes);
      setVideos(vidRes.results);
      setSimilar(simRes.results);
      setRecommendations(recRes.results);

      const regionProviders =
        provRes.results?.[country] || provRes.results?.US || Object.values(provRes.results || {})[0] || null;
      const resolvedCountry = provRes.results?.[country]
        ? country
        : provRes.results?.US
        ? 'US'
        : Object.keys(provRes.results || {})[0] || country;
      setProviders(regionProviders);
      setProviderRegion(resolvedCountry);

      if (mediaType === 'tv' && detRes.seasons && detRes.seasons.length > 0) {
        const firstRealSeason = detRes.seasons.find((s) => s.season_number > 0) || detRes.seasons[0];
        setSelectedSeason(firstRealSeason.season_number);
      }

      if (user) {
        try {
          const revs = await fetchReviewsForTitle(tmdbId, mediaType);
          setReviews(revs);
        } catch {
          setReviews([]);
        }
      } else {
        setReviews([]);
      }
    } catch (err) {
      if (err instanceof TmdbApiError) {
        setError({ message: err.message, isMissing: err.isMissingCredentials });
      } else {
        setError({ message: 'Unable to load title details.', isMissing: false });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllDetails();
  }, [tmdbId, mediaType, lang, country, user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!details) return;
    const mediaTitle = getMediaTitle(details);
    const mediaYear = getMediaYear(details);
    const titleLabel = mediaYear
      ? `${mediaTitle} (${mediaYear}) — Watch & Reviews | RedCharger`
      : `${mediaTitle} — Watch & Reviews | RedCharger`;
    const posterOrBackdrop =
      (details.backdrop_path
        ? getTmdbImageUrl(details.backdrop_path, 'w1280')
        : details.poster_path
        ? getTmdbImageUrl(details.poster_path, 'w500')
        : null) || undefined;

    applySeoMetadata({
      title: titleLabel,
      description:
        details.overview ||
        `Watch ${mediaTitle}, explore cast, reviews, and episodes on RedCharger.`,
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
      }),
    });
  }, [details, tmdbId, mediaType]);

  useEffect(() => {
    if (mediaType !== 'tv' || !details) return;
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
  }, [tmdbId, mediaType, selectedSeason, lang, details]);

  const directors = useMemo(() => {
    if (!credits) return [];
    return credits.crew.filter((c) => c.job === 'Director' || c.job === 'Series Director');
  }, [credits]);

  const matchPct = useMemo(() => {
    if (!details) return null;
    const gIds = details.genres?.map((g) => g.id) || details.genre_ids || [];
    return computeRealMatchPercentage(gIds, userGenreWeights, details.vote_average || 0);
  }, [details, userGenreWeights]);

  const tvResumeTarget = useMemo(() => {
    if (mediaType !== 'tv') return { season: 0, episode: 0 };
    const existing = history.find((h) => h.id === docId);
    if (existing && existing.seasonNumber >= 1) {
      return {
        season: existing.seasonNumber,
        episode: Math.max(1, existing.episodeNumber || 1),
      };
    }
    const firstReal = details?.seasons?.find((s) => s.season_number >= 1);
    return {
      season: firstReal?.season_number || 1,
      episode: 1,
    };
  }, [mediaType, history, docId, details]);

  const handleToggleWatchlist = async () => {
    if (!details) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isSaved) {
      await removeFromWatchlist(user.uid, docId);
    } else {
      await addToWatchlist(user.uid, {
        tmdbId,
        mediaType,
        title: getMediaTitle(details),
        posterPath: details.poster_path || '',
        backdropPath: details.backdrop_path || '',
        releaseDate: details.release_date || details.first_air_date || '',
        voteAverage: details.vote_average || 0,
        genreIds: details.genres?.map((g) => g.id) || [],
      });
    }
  };

  const handleMarkWatched = async () => {
    if (!details) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    const genreIds = details.genres?.map((g) => g.id) || [];
    if (!isSaved) {
      await addToWatchlist(user.uid, {
        tmdbId,
        mediaType,
        title: getMediaTitle(details),
        posterPath: details.poster_path || '',
        backdropPath: details.backdrop_path || '',
        releaseDate: details.release_date || details.first_air_date || '',
        voteAverage: details.vote_average || 0,
        genreIds,
        watched: true,
      });
      await awardUserXpAndStats(user.uid, {
        xpDelta: 40,
        moviesCompletedDelta: 1,
        minutesDelta: details.runtime || 110,
        genreIds,
      });
    } else {
      await toggleWatchlistWatched(user.uid, docId, !isWatched, genreIds);
    }

    await upsertWatchProgress(user.uid, {
      tmdbId,
      mediaType,
      title: getMediaTitle(details),
      backdropPath: details.backdrop_path || '',
      posterPath: details.poster_path || '',
      progressPercent: !isWatched ? 100 : 50,
      durationMinutes: details.runtime || 110,
      completed: !isWatched,
      genreIds,
    });
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !details) {
      onRequireAuth();
      return;
    }
    if (!reviewText.trim()) {
      setReviewError('Write a few thoughts before posting your review.');
      return;
    }
    setReviewError('');
    setSubmittingReview(true);
    try {
      await createReview(profile, {
        tmdbId,
        mediaType,
        title: getMediaTitle(details),
        rating: reviewRating,
        comment: reviewText.trim(),
      });
      setReviewText('');
      const refreshed = await fetchReviewsForTitle(tmdbId, mediaType);
      setReviews(refreshed);
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Unable to post review right now.',
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => friendProfiles[f.users.find((u) => u !== user?.uid) || ''])
    .filter(Boolean);

  const handleCopyShareLink = async () => {
    if (!details) return;
    const shareText = `Watch ${getMediaTitle(details)} on RedCharger!`;
    try {
      await navigator.clipboard.writeText(`${shareText} (${window.location.href})`);
      setShareFeedback('Link copied to clipboard');
      setTimeout(() => setShareFeedback(''), 2500);
    } catch {
      setShareFeedback('Share via friend message below');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-[360px] rounded-[24px] bg-slate-200/70 dark:bg-[#1B1D24]" />
        <div className="h-8 w-1/3 rounded bg-slate-200/70 dark:bg-[#1B1D24]" />
        <div className="h-24 w-2/3 rounded bg-slate-200/70 dark:bg-[#1B1D24]" />
      </div>
    );
  }

  if (error || !details) {
    return (
      <TmdbStatusBanner
        error={error?.message || 'Title could not be loaded.'}
        isMissingCredentials={error?.isMissing}
        onRetry={loadAllDetails}
      />
    );
  }

  const title = getMediaTitle(details);
  const year = getMediaYear(details);
  const ambientBackdropUrl = getTmdbImageUrl(
    details.backdrop_path || details.poster_path,
    'w1280',
  );

  return (
    <div className="space-y-10">
      {/* Ambient Dark-Mode Frosted Movie Backdrop behind Glass UI */}
      {ambientBackdropUrl &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[1] overflow-hidden opacity-0 dark:opacity-100 transition-opacity duration-500"
          >
            <img
              src={ambientBackdropUrl}
              alt=""
              className="w-full h-full object-cover scale-110 blur-2xl opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#090A0F]/45 via-[#090A0F]/55 to-[#090A0F]/85" />
          </div>,
          document.body,
        )}

      {/* Cinematic Frosted Glass Backdrop + Poster Header */}
      <section className="relative rounded-[26px] overflow-hidden frosted-veil shadow-2xl ring-1 ring-white/35 dark:ring-white/15">
        <div className="absolute inset-0">
          <MediaImage
            src={ambientBackdropUrl}
            alt={title}
            className="w-full h-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D0F16]/92 via-[#10131C]/55 to-black/25" />
          <div className="hidden dark:block absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0D0F16]/85 via-[#0D0F16]/45 to-transparent" />
        </div>

        <div className="relative z-10 p-6 sm:p-9 flex flex-col md:flex-row gap-6 sm:gap-8 items-start md:items-end">
          <div className="w-36 sm:w-48 aspect-[2/3] rounded-2xl overflow-hidden frosted-veil shadow-2xl ring-1 ring-white/20 shrink-0">
            <MediaImage
              src={getTmdbImageUrl(details.poster_path, 'w500')}
              alt={title}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="flex-1 text-white min-w-0">
            {details.tagline && (
              <p className="text-xs sm:text-sm italic text-white/70 mb-1.5">
                {details.tagline}
              </p>
            )}
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
              {title}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-white/80">
              {matchPct !== null && (
                <>
                  <span className="text-emerald-400 font-mono tabular-nums font-semibold">
                    {matchPct}% Match
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {year && <span className="font-mono tabular-nums">{year}</span>}
              {details.runtime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {Math.floor(details.runtime / 60)}h {details.runtime % 60}m
                  </span>
                </>
              )}
              {mediaType === 'tv' && details.number_of_seasons && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {details.number_of_seasons} Seasons · {details.number_of_episodes} Episodes
                  </span>
                </>
              )}
              {details.vote_average > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {details.vote_average.toFixed(1)}
                  </span>
                </>
              )}
            </div>

            {details.genres && details.genres.length > 0 && (
              <p className="mt-2 text-xs text-white/70">
                {details.genres.map((g) => g.name).join(' · ')}
              </p>
            )}

            <p className="mt-4 text-sm text-white/85 leading-relaxed max-w-2xl">
              {details.overview || 'No synopsis available.'}
            </p>

            {/* Primary & Secondary Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                onClick={() =>
                  mediaType === 'tv'
                    ? onWatchNow(tmdbId, 'tv', tvResumeTarget.season, tvResumeTarget.episode)
                    : onWatchNow(tmdbId, 'movie')
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold shadow-lg shadow-[#E50914]/30 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                {mediaType === 'tv' && history.some((h) => h.id === docId && h.seasonNumber >= 1)
                  ? `Resume S${tvResumeTarget.season} E${tvResumeTarget.episode}`
                  : 'Watch Now'}
              </button>

              <button
                onClick={() => setTrailerOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Watch Trailer
              </button>

              <button
                onClick={handleToggleWatchlist}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isSaved
                    ? 'bg-white text-[#151924] border-white'
                    : 'bg-white/12 hover:bg-white/22 text-white border-white/25'
                }`}
              >
                {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                {isSaved ? 'In Watchlist' : 'Add to Watchlist'}
              </button>

              <button
                onClick={handleMarkWatched}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isWatched
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'bg-white/12 hover:bg-white/22 text-white border-white/25'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isWatched ? 'Watched' : 'Mark as Watched'}
              </button>

              <button
                onClick={() => (user ? onCreatePartyForItem(details) : onRequireAuth())}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/22 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <IconParties className="w-4 h-4" />
                Watch Party
              </button>

              <button
                onClick={() => setShareModalOpen((s) => !s)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/22 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>

              <a
                href="#where-to-watch"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/22 text-white border border-white/25 backdrop-blur-md text-xs sm:text-sm font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                Where to Watch
              </a>
            </div>

            {shareModalOpen && (
              <div className="mt-4 p-4 rounded-2xl bg-black/70 border border-white/15 backdrop-blur-xl max-w-md space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Share {title}</span>
                  <button
                    onClick={handleCopyShareLink}
                    className="text-xs font-semibold text-[#E50914] hover:underline cursor-pointer"
                  >
                    Copy Link
                  </button>
                </div>
                {shareFeedback && <p className="text-[11px] text-emerald-400">{shareFeedback}</p>}
                {user && acceptedFriends.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-white/60">Send directly to a friend:</p>
                    <div className="flex flex-wrap gap-2">
                      {acceptedFriends.map((fr) => (
                        <button
                          key={fr.uid}
                          onClick={async () => {
                            if (!profile) return;
                            await sendDirectMessage(
                              profile,
                              fr.uid,
                              `Check out ${title}!`,
                              {
                                tmdbId,
                                mediaType,
                                title,
                                posterPath: details.poster_path || '',
                              },
                            );
                            setShareFeedback(`Sent to ${fr.username}`);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          {fr.username}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Directors, Production Companies & Where to Watch */}
      <section id="where-to-watch" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-3xl glass-panel p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
              Where to Watch ({providerRegion})
            </h2>
            {providers?.link && (
              <a
                href={providers.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#E50914] hover:underline"
              >
                JustWatch Guide
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {providers &&
          (providers.flatrate?.length ||
            providers.rent?.length ||
            providers.buy?.length ||
            providers.free?.length) ? (
            <div className="space-y-4">
              {[
                { label: 'Stream', list: providers.flatrate },
                { label: 'Free / Ads', list: providers.free },
                { label: 'Rent', list: providers.rent },
                { label: 'Buy', list: providers.buy },
              ]
                .filter((grp) => grp.list && grp.list.length > 0)
                .map((grp) => (
                  <div key={grp.label}>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                      {grp.label}
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {grp.list!.map((prov) => (
                        <div
                          key={prov.provider_id}
                          className="flex items-center gap-2 pr-3 pl-1.5 py-1.5 rounded-xl glass-card"
                        >
                          <MediaImage
                            src={getTmdbImageUrl(prov.logo_path, 'w185')}
                            alt={prov.provider_name}
                            className="w-7 h-7 rounded-lg object-cover"
                          />
                          <span className="text-xs font-semibold text-[#151924] dark:text-white">
                            {prov.provider_name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No regional watch-provider listings reported for {providerRegion}.
            </p>
          )}
        </div>

        <div className="rounded-3xl glass-panel p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
            Credits &amp; Studio
          </h2>

          {directors.length > 0 && (
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">Director</p>
              <div className="flex flex-wrap gap-2">
                {directors.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => onSelectPerson(d.id)}
                    className="text-sm font-semibold text-[#151924] dark:text-white hover:text-[#E50914] transition-colors cursor-pointer"
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Production Companies
            </p>
            {details.production_companies && details.production_companies.length > 0 ? (
              <p className="text-sm font-medium text-[#151924] dark:text-slate-200">
                {details.production_companies.map((c) => c.name).join(', ')}
              </p>
            ) : (
              <p className="text-xs text-slate-400">Not listed</p>
            )}
          </div>
        </div>
      </section>

      {/* TV Seasons & Episodes Guide */}
      {mediaType === 'tv' && details.seasons && details.seasons.length > 0 && (
        <section className="rounded-3xl glass-panel p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2.5">
              <IconTvShows className="w-5 h-5 text-[#E50914]" active />
              <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
                Seasons &amp; Episodes
              </h2>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar carousel-track">
              {details.seasons
                .filter((s) => s.season_number >= 0)
                .map((season) => (
                  <button
                    key={season.id}
                    onClick={() => setSelectedSeason(season.season_number)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedSeason === season.season_number
                        ? 'bg-[#E50914] text-white'
                        : 'glass-card text-slate-600 dark:text-slate-300 hover:border-[#E50914]'
                    }`}
                  >
                    {season.name} ({season.episode_count})
                  </button>
                ))}
            </div>
          </div>

          {loadingSeason ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-20 rounded-2xl frosted-veil" />
              ))}
            </div>
          ) : seasonDetail?.episodes?.length ? (
            <div className="space-y-3 max-h-[440px] overflow-y-auto cine-scroll pr-1">
              {seasonDetail.episodes.map((ep) => (
                <div
                  key={ep.id}
                  className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-3 rounded-2xl glass-card"
                >
                  <div className="w-full sm:w-36 aspect-video rounded-xl overflow-hidden frosted-veil shrink-0">
                    <MediaImage
                      src={getTmdbImageUrl(ep.still_path, 'w342')}
                      alt={ep.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono tabular-nums font-bold text-[#E50914]">
                        E{ep.episode_number}
                      </span>
                      <h3 className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                        {ep.name}
                      </h3>
                      {ep.runtime && (
                        <span className="text-[11px] font-mono text-slate-400">
                          {ep.runtime}m
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      {ep.overview || 'Episode description unavailable.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedSeason >= 1 && (
                      <button
                        onClick={() =>
                          onWatchNow(tmdbId, 'tv', selectedSeason, ep.episode_number)
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        Watch
                      </button>
                    )}
                    <button
                      onClick={async () => {
                        if (!user) {
                          onRequireAuth();
                          return;
                        }
                        await upsertWatchProgress(user.uid, {
                          tmdbId,
                          mediaType: 'tv',
                          title,
                          backdropPath: details.backdrop_path || '',
                          posterPath: details.poster_path || '',
                          seasonNumber: selectedSeason,
                          episodeNumber: ep.episode_number,
                          episodeTitle: ep.name,
                          progressPercent: 100,
                          durationMinutes: ep.runtime || 45,
                          completed: true,
                          genreIds: details.genres?.map((g) => g.id) || [],
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/10 hover:border-[#E50914] text-xs font-semibold text-[#151924] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Log Episode
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">No episode details returned for this season.</p>
          )}
        </section>
      )}

      {/* Cast */}
      {credits && credits.cast.length > 0 && (
        <section>
          <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
            Top Cast
          </h2>
          <div className="flex items-start gap-4 overflow-x-auto no-scrollbar carousel-track pb-2">
            {credits.cast.slice(0, 14).map((member) => (
              <button
                key={member.id}
                onClick={() => onSelectPerson(member.id)}
                className="w-28 shrink-0 text-left group cursor-pointer"
              >
                <div className="w-28 h-28 rounded-2xl overflow-hidden frosted-veil mb-2 ring-1 ring-white/50 dark:ring-white/10 group-hover:ring-2 group-hover:ring-[#E50914] transition-all">
                  <MediaImage
                    src={getTmdbImageUrl(member.profile_path, 'w185')}
                    alt={member.name}
                    fallbackType="avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-xs font-semibold text-[#151924] dark:text-white truncate group-hover:text-[#E50914]">
                  {member.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {member.character}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Official Trailers */}
      {videos.filter((v) => v.site === 'YouTube' || v.site === 'CineVerseDemo').length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Film className="w-4 h-4 text-[#E50914]" />
            <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
              Official Trailers &amp; Videos
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos
              .filter((v) => v.site === 'YouTube' || v.site === 'CineVerseDemo')
              .slice(0, 3)
              .map((vid) => (
                <button
                  key={vid.id}
                  onClick={() => setTrailerOpen(true)}
                  className="gpu-card group relative aspect-video rounded-2xl overflow-hidden frosted-veil text-left cursor-pointer ring-1 ring-white/30 dark:ring-white/10"
                >
                  <MediaImage
                    src={
                      vid.site === 'YouTube'
                        ? `https://img.youtube.com/vi/${vid.key}/hqdefault.jpg`
                        : getTmdbImageUrl(details.backdrop_path || details.poster_path, 'w780')
                    }
                    alt={vid.name}
                    className="w-full h-full object-cover opacity-80 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      <Play className="w-5 h-5 fill-white ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3">
                    <p className="text-xs font-semibold text-white truncate">{vid.name}</p>
                    <p className="text-[11px] text-white/70">{vid.type}</p>
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}

      {/* Community Reviews — Spacious Glass Composer */}
      <section className="rounded-3xl glass-panel p-6 sm:p-7">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
                RedCharger Reviews
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Share an in-depth take with the community (+25 XP)
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmitReview} className="mb-7 rounded-2xl glass-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span className="text-xs font-semibold text-[#151924] dark:text-white">
                Your Score:
              </span>
              <span className="text-sm font-mono tabular-nums font-bold text-[#E50914]">
                {reviewRating}/10
              </span>
            </div>

            <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Select score 1 to 10">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setReviewRating(num)}
                  className={`w-7 h-7 rounded-lg text-xs font-mono tabular-nums font-semibold transition-all cursor-pointer ${
                    reviewRating === num
                      ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/30 scale-105'
                      : num <= reviewRating
                      ? 'bg-amber-400/20 text-amber-600 dark:text-amber-300'
                      : 'bg-white/60 dark:bg-white/[0.05] text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-white/10'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            maxLength={1000}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder={
              user
                ? `Write your review of ${title} — performances, pacing, cinematography, or standout moments...`
                : 'Sign in to write and publish your review...'
            }
            className="w-full min-h-[124px] p-4 rounded-2xl bg-white/75 dark:bg-white/[0.06] border border-slate-200/90 dark:border-white/12 text-sm text-[#151924] dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#E50914] leading-relaxed resize-y"
          />

          {reviewError && (
            <p className="text-xs font-medium text-[#E50914] dark:text-red-400">
              {reviewError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {reviewText.length} / 1000 characters
            </span>
            <button
              type="submit"
              disabled={submittingReview}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60 shadow-md shadow-[#E50914]/25"
            >
              {submittingReview && <Loader2 className="w-4 h-4 animate-spin" />}
              {submittingReview ? 'Posting Review...' : 'Post Review'}
            </button>
          </div>
        </form>

        {!user ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sign in to read and publish community reviews.
          </p>
        ) : reviews.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No reviews yet. Be the first to review {title}!
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-2xl glass-card flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <MediaImage
                    src={rev.authorAvatar}
                    alt={rev.authorName}
                    fallbackType="avatar"
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#151924] dark:text-white">
                        {rev.authorName}
                      </span>
                      <span className="text-xs font-mono tabular-nums font-bold text-amber-500">
                        {rev.rating}/10 ★
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 break-words leading-relaxed">
                      {rev.comment}
                    </p>
                  </div>
                </div>
                {rev.authorId === user.uid && (
                  <button
                    onClick={async () => {
                      await deleteReview(rev.id);
                      setReviews((prev) => prev.filter((r) => r.id !== rev.id));
                    }}
                    aria-label="Delete review"
                    className="text-slate-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Similar & Recommendations */}
      {recommendations.length > 0 && (
        <HorizontalCarousel
          title="Recommended For You"
          items={recommendations}
          forcedMediaType={mediaType}
          onSelectMedia={onSelectMedia}
          onRequireAuth={onRequireAuth}
        />
      )}

      {similar.length > 0 && (
        <HorizontalCarousel
          title={mediaType === 'tv' ? 'Similar TV Shows' : 'Similar Movies'}
          items={similar}
          forcedMediaType={mediaType}
          onSelectMedia={onSelectMedia}
          onRequireAuth={onRequireAuth}
        />
      )}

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
    </div>
  );
}
