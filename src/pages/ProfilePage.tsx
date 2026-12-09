import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Film, Flame, Star, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  ACHIEVEMENTS_CATALOG,
  fetchReviewsByUser,
  updateUserProfileFields,
  xpForNextLevel,
} from '../services/cineverseDb';
import { ALL_GENRE_MAP, getTmdbImageUrl, MOVIE_GENRES } from '../services/tmdb';
import type { MediaType, ReviewItem } from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';

interface ProfilePageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onOpenAuth: () => void;
}

export function ProfilePage({ onSelectMedia, onOpenAuth }: ProfilePageProps) {
  const { user, authReady, profile, history } = useAuth();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [savingGenres, setSavingGenres] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchReviewsByUser(user.uid)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [user]);

  if (!authReady || (user && !profile)) {
    return (
      <div className="space-y-6">
        <div className="h-44 rounded-3xl frosted-veil" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-2xl frosted-veil" />
          ))}
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <Trophy className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          Your Entertainment Profile
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to track your XP, level progression, viewing hours, reviews, and badges.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const nextLevelXp = xpForNextLevel(profile.level);
  const prevLevelXp = xpForNextLevel(profile.level - 1);
  const levelProgressPct = Math.min(
    100,
    Math.max(
      5,
      Math.round(((profile.xp - prevLevelXp) / Math.max(1, nextLevelXp - prevLevelXp)) * 100),
    ),
  );
  const totalHours = ((profile.totalMinutesWatched || 0) / 60).toFixed(1);

  const toggleFavoriteGenre = async (genreId: number) => {
    setSavingGenres(true);
    try {
      const current = profile.favoriteGenres || [];
      const next = current.includes(genreId)
        ? current.filter((g) => g !== genreId)
        : [...current, genreId].slice(0, 10);
      await updateUserProfileFields(user.uid, { favoriteGenres: next });
    } finally {
      setSavingGenres(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Card */}
      <section className="rounded-3xl glass-panel p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-full p-1 ring-2 ring-[#E50914] shrink-0 overflow-hidden">
              <MediaImage
                src={profile.avatarUrl}
                alt={profile.username}
                fallbackType="avatar"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
                {profile.username}
              </h1>
              <p className="text-sm font-semibold text-[#E50914]">
                Level {profile.level} · {profile.rankTitle}
              </p>
              <div className="mt-2.5 flex items-center gap-3">
                <div className="w-44 h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#E50914] rounded-full transition-all"
                    style={{ width: `${levelProgressPct}%` }}
                  />
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {profile.xp} / {nextLevelXp} XP
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6">
            <div>
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Film className="w-3.5 h-3.5 text-[#E50914]" />
                <span>Watched</span>
              </div>
              <p className="font-display text-xl font-bold font-mono tabular-nums text-[#151924] dark:text-white mt-0.5">
                {profile.moviesWatchedCount || 0}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Clock className="w-3.5 h-3.5 text-[#E50914]" />
                <span>Hours</span>
              </div>
              <p className="font-display text-xl font-bold font-mono tabular-nums text-[#151924] dark:text-white mt-0.5">
                {totalHours}h
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                <span>Streak</span>
              </div>
              <p className="font-display text-xl font-bold font-mono tabular-nums text-[#151924] dark:text-white mt-0.5">
                {profile.streakDays || 1}d
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Favorite Genres (Powers Real Match % Algorithm) */}
      <section className="rounded-3xl glass-panel p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white">
              Favorite Genres
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Used to compute personalized Match % scores across RedCharger
            </p>
          </div>
          {savingGenres && <span className="text-xs text-slate-400">Saving...</span>}
        </div>
        <div className="flex flex-wrap gap-2">
          {MOVIE_GENRES.map((g) => {
            const active = profile.favoriteGenres?.includes(g.id);
            return (
              <button
                key={g.id}
                onClick={() => toggleFavoriteGenre(g.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E50914] text-white'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {ALL_GENRE_MAP[g.id] || g.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Achievements & Badges */}
      <section>
        <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
          Achievements &amp; Badges
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(ACHIEVEMENTS_CATALOG).map(([key, badge]) => {
            const unlocked = profile.achievements?.includes(key);
            return (
              <div
                key={key}
                className={`p-4 rounded-2xl flex items-start gap-3 ${
                  unlocked
                    ? 'glass-card !border-emerald-500/40'
                    : 'glass-card opacity-60'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    unlocked
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                  }`}
                >
                  {unlocked ? <CheckCircle2 className="w-5 h-5" /> : <Award className="w-5 h-5" />}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#151924] dark:text-white">{badge.title}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {badge.description}
                  </p>
                  <p className="text-[11px] font-mono text-[#E50914] mt-1">
                    +{badge.xpBonus} XP
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recently Watched */}
      <section>
        <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
          Recently Watched
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Watch trailers or mark titles as watched to build your viewing history.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {history.slice(0, 8).map((item) => (
              <div
                key={item.id}
                onClick={() => onSelectMedia(item.tmdbId, item.mediaType)}
                className="rounded-2xl glass-card overflow-hidden cursor-pointer hover:border-[#E50914]/50 transition-colors"
              >
                <div className="relative aspect-video">
                  <MediaImage
                    src={getTmdbImageUrl(item.backdropPath || item.posterPath, 'w500')}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/30">
                    <div
                      className="h-full bg-[#E50914]"
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                </div>
                <div className="p-3">
                  <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {Math.round(item.progressPercent)}% · {item.mediaType.toUpperCase()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* My Reviews */}
      <section>
        <h2 className="font-display text-lg font-bold text-[#151924] dark:text-white mb-4">
          Your Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You haven&apos;t published any movie or TV reviews yet.
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                onClick={() => onSelectMedia(rev.tmdbId, rev.mediaType)}
                className="p-4 rounded-2xl glass-card cursor-pointer hover:border-[#E50914]/40 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-display text-sm font-bold text-[#151924] dark:text-white">
                    {rev.title}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold text-amber-500">
                    <Star className="w-3.5 h-3.5 fill-amber-500" />
                    {rev.rating}/10
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {rev.comment}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
