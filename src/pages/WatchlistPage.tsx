import React, { useMemo, useState } from 'react';
import { CheckCircle2, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { removeFromWatchlist, toggleWatchlistWatched } from '../services/cineverseDb';
import { getTmdbImageUrl } from '../services/tmdb';
import type { MediaType } from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { IconSearchGlass, IconWatchlist } from '../components/CineIcons';

interface WatchlistPageProps {
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onOpenAuth: () => void;
}

export function WatchlistPage({ onSelectMedia, onOpenAuth }: WatchlistPageProps) {
  const { user, authReady, watchlist } = useAuth();
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'tv'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'watched'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'rating' | 'title'>('recent');
  const [searchTerm, setSearchTerm] = useState('');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return watchlist
      .filter((item) => {
        if (typeFilter !== 'all' && item.mediaType !== typeFilter) return false;
        if (statusFilter === 'pending' && item.watched) return false;
        if (statusFilter === 'watched' && !item.watched) return false;
        if (q && !item.title.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return (b.voteAverage || 0) - (a.voteAverage || 0);
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        const ta = (a.addedAt as { seconds?: number })?.seconds || 0;
        const tb = (b.addedAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  }, [watchlist, typeFilter, statusFilter, sortBy, searchTerm]);

  if (!authReady) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 rounded-2xl frosted-veil" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl frosted-veil" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <IconWatchlist active className="w-6 h-6" />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          Your Personal Watchlist
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to save movies and TV shows, track what you&apos;ve watched, and earn XP.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In to RedCharger
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
            <IconWatchlist active className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
              Watchlist
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {watchlist.length} saved titles · {watchlist.filter((w) => w.watched).length} watched
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <IconSearchGlass className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter saved titles..."
            className="w-full h-10 pl-10 pr-4 rounded-xl glass-card text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
          />
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl glass-card">
            {[
              { id: 'all', label: 'All' },
              { id: 'movie', label: 'Movies' },
              { id: 'tv', label: 'TV Shows' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTypeFilter(t.id as 'all' | 'movie' | 'tv')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-[#E50914] text-white'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="inline-flex p-1 rounded-xl glass-card">
            {[
              { id: 'all', label: 'Any Status' },
              { id: 'pending', label: 'To Watch' },
              { id: 'watched', label: 'Watched' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setStatusFilter(s.id as 'all' | 'pending' | 'watched')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  statusFilter === s.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'recent' | 'rating' | 'title')}
          aria-label="Sort watchlist"
          className="h-9 px-3 rounded-xl glass-card text-xs font-semibold text-[#151924] dark:text-white focus:outline-none cursor-pointer"
        >
          <option value="recent">Recently Added</option>
          <option value="rating">Highest Rated</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl glass-panel p-10 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {watchlist.length === 0
              ? 'Your watchlist is empty. Click the + button on any movie or TV show to save it here.'
              : 'No saved titles match your current filters.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => onSelectMedia(item.tmdbId, item.mediaType)}
              className="group rounded-2xl glass-card p-3.5 flex gap-3.5 hover:border-[#E50914]/50 transition-colors cursor-pointer"
            >
              <MediaImage
                src={getTmdbImageUrl(item.posterPath, 'w185')}
                alt={item.title}
                className="w-20 aspect-[2/3] rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white truncate group-hover:text-[#E50914]">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.mediaType === 'tv' ? 'TV Series' : 'Movie'}
                    {item.releaseDate ? ` · ${item.releaseDate.slice(0, 4)}` : ''}
                    {item.voteAverage > 0 ? ` · ${item.voteAverage.toFixed(1)}★` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWatchlistWatched(user.uid, item.id, !item.watched, item.genreIds);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      item.watched
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15 hover:text-emerald-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {item.watched ? 'Watched' : 'Mark Watched'}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeFromWatchlist(user.uid, item.id);
                    }}
                    aria-label={`Remove ${item.title}`}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-white/5 text-slate-500 hover:text-[#E50914] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
