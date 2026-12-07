import React from 'react';
import { motion } from 'motion/react';
import { Check, Plus, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addToWatchlist, removeFromWatchlist } from '../services/cineverseDb';
import { getMediaTitle, getMediaYear, getTmdbImageUrl, resolveMediaType } from '../services/tmdb';
import type { MediaType, TmdbMediaItem } from '../types/cineverse';
import { MediaImage } from './MediaImage';

interface MediaCardProps {
  item: TmdbMediaItem;
  forcedMediaType?: MediaType;
  variant?: 'portrait' | 'landscape';
  onSelect: (id: number, mediaType: MediaType) => void;
  onRequireAuth: () => void;
}

export function MediaCard({
  item,
  forcedMediaType,
  variant = 'portrait',
  onSelect,
  onRequireAuth,
}: MediaCardProps) {
  const { user, watchlist } = useAuth();
  const mediaType = forcedMediaType || resolveMediaType(item);
  const title = getMediaTitle(item);
  const year = getMediaYear(item);
  const docId = `${mediaType}_${item.id}`;
  const isSaved = watchlist.some((w) => w.id === docId);

  const imageUrl =
    variant === 'landscape'
      ? getTmdbImageUrl(item.backdrop_path || item.poster_path, 'w780')
      : getTmdbImageUrl(item.poster_path || item.backdrop_path, 'w342');

  const handleWatchlistToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (isSaved) {
      await removeFromWatchlist(user.uid, docId);
    } else {
      await addToWatchlist(user.uid, {
        tmdbId: item.id,
        mediaType,
        title,
        posterPath: item.poster_path || '',
        backdropPath: item.backdrop_path || '',
        releaseDate: item.release_date || item.first_air_date || '',
        voteAverage: item.vote_average || 0,
        genreIds: item.genre_ids || item.genres?.map((g) => g.id) || [],
      });
    }
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(item.id, mediaType)}
      className="group cursor-pointer shrink-0 w-full"
    >
      <div
        className={`relative overflow-hidden rounded-2xl bg-slate-200 dark:bg-[#1B1E26] shadow-md ring-1 ring-white/60 dark:ring-white/[0.08] ${
          variant === 'landscape' ? 'aspect-[16/10]' : 'aspect-[2/3]'
        }`}
      >
        <MediaImage
          src={imageUrl}
          alt={title}
          fallbackLabel={title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

        <button
          onClick={handleWatchlistToggle}
          title={isSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
          aria-label={isSaved ? `Remove ${title} from Watchlist` : `Add ${title} to Watchlist`}
          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all cursor-pointer ${
            isSaved
              ? 'bg-[#E50914] text-white opacity-100'
              : 'bg-black/55 text-white opacity-0 group-hover:opacity-100 hover:bg-[#E50914]'
          }`}
        >
          {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>

        {item.vote_average > 0 && (
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 text-[11px] font-mono tabular-nums font-semibold text-white bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-lg">
            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
            <span>{item.vote_average.toFixed(1)}</span>
          </div>
        )}
      </div>

      <div className="mt-2.5 px-0.5">
        <h3 className="text-[13.5px] font-semibold text-[#151924] dark:text-white truncate group-hover:text-[#E50914] transition-colors">
          {title}
        </h3>
        <p className="text-[11.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
          <span>{mediaType === 'tv' ? 'TV Series' : 'Movie'}</span>
          {year && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{year}</span>
            </>
          )}
        </p>
      </div>
    </motion.div>
  );
}
