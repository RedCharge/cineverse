import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { createWatchParty } from '../services/cineverseDb';
import {
  getMediaTitle,
  getTmdbImageUrl,
  pickOfficialTrailer,
  resolveMediaType,
  tmdbService,
} from '../services/tmdb';
import type { MediaType, TmdbMediaItem, WatchPartyItem } from '../types/cineverse';
import { MediaImage } from './MediaImage';
import { IconParties, IconSearchGlass } from './CineIcons';

interface CreatePartyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialItem?: TmdbMediaItem | null;
  onCreated?: (party: WatchPartyItem) => void;
}

export function CreatePartyModal({
  isOpen,
  onClose,
  initialItem,
  onCreated,
}: CreatePartyModalProps) {
  const { profile } = useAuth();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'friends'>('public');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TmdbMediaItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<TmdbMediaItem | null>(initialItem || null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedItem(initialItem || null);
      if (initialItem) {
        setName(`${getMediaTitle(initialItem)} Night`);
        setDescription('Join in for trailers, live chat & reactions!');
      } else {
        setName('');
        setDescription('');
      }
      setError('');
    }
  }, [isOpen, initialItem]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await tmdbService.searchMulti(searchQuery.trim());
        setSearchResults(
          res.results.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').slice(0, 6),
        );
      } catch {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!selectedItem) {
      setError('Please select a movie or TV show for your watch party.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const mediaType: MediaType = resolveMediaType(selectedItem);
      let trailerKey = '';
      try {
        const videos =
          mediaType === 'tv'
            ? await tmdbService.getTvVideos(selectedItem.id)
            : await tmdbService.getMovieVideos(selectedItem.id);
        trailerKey = pickOfficialTrailer(videos.results)?.key || '';
      } catch {
        trailerKey = '';
      }

      const finalName = name.trim() || `${getMediaTitle(selectedItem)} Night`;
      const finalDescription = description.trim() || 'Movie night with friends';
      const finalTitle = getMediaTitle(selectedItem);

      const partyId = await createWatchParty(profile, {
        name: finalName,
        description: finalDescription,
        tmdbId: selectedItem.id,
        mediaType,
        movieTitle: finalTitle,
        posterPath: selectedItem.poster_path || '',
        backdropPath: selectedItem.backdrop_path || '',
        trailerKey,
        visibility,
      });

      onCreated?.({
        id: partyId,
        hostId: profile.uid,
        hostName: profile.username,
        name: finalName,
        description: finalDescription,
        tmdbId: selectedItem.id,
        mediaType,
        movieTitle: finalTitle,
        posterPath: selectedItem.poster_path || '',
        backdropPath: selectedItem.backdrop_path || '',
        trailerKey,
        isPlaying: false,
        playbackSeconds: 0,
        playbackUpdatedAt: Date.now(),
        visibility,
        memberCount: 1,
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create watch party.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl glass-panel p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
                  <IconParties className="w-5 h-5" active />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Create Watch Party
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Host a live room with group chat &amp; shared trailer sync
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100/80 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <p className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-500/12 border border-red-500/20 text-xs text-[#E50914] dark:text-red-400">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Featured Movie or Show
                </label>
                {selectedItem ? (
                  <div className="flex items-center justify-between p-2.5 rounded-2xl glass-card">
                    <div className="flex items-center gap-3 min-w-0">
                      <MediaImage
                        src={getTmdbImageUrl(selectedItem.poster_path, 'w185')}
                        alt={getMediaTitle(selectedItem)}
                        className="w-10 h-14 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {getMediaTitle(selectedItem)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 uppercase">
                          {resolveMediaType(selectedItem)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(null)}
                      className="text-xs font-medium text-[#E50914] px-2.5 py-1 hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <div>
                    <div className="relative">
                      <IconSearchGlass className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search movies or shows..."
                        className="w-full h-10 pl-10 pr-4 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#E50914]"
                      />
                    </div>
                    {searchResults.length > 0 && (
                      <div className="mt-2 max-h-44 overflow-y-auto rounded-2xl glass-card divide-y divide-slate-100/70 dark:divide-white/5">
                        {searchResults.map((item) => (
                          <button
                            key={`${item.media_type}_${item.id}`}
                            type="button"
                            onClick={() => {
                              setSelectedItem(item);
                              if (!name) setName(`${getMediaTitle(item)} Night`);
                              setSearchQuery('');
                              setSearchResults([]);
                            }}
                            className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-white/60 dark:hover:bg-white/5 cursor-pointer"
                          >
                            <MediaImage
                              src={getTmdbImageUrl(item.poster_path, 'w185')}
                              alt={getMediaTitle(item)}
                              className="w-8 h-11 rounded-md object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                                {getMediaTitle(item)}
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.media_type === 'tv' ? 'TV Series' : 'Movie'}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Party Room Title
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sci-Fi Binge or Horror Marathon!"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Short Description
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Bring snacks and live reactions!"
                  className="w-full h-10 px-3.5 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#E50914]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Visibility
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100/80 dark:bg-white/5">
                  <button
                    type="button"
                    onClick={() => setVisibility('public')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      visibility === 'public'
                        ? 'bg-white dark:bg-[#232630] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Public Community
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility('friends')}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      visibility === 'friends'
                        ? 'bg-white dark:bg-[#232630] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Friends Invite Only
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Creating...' : 'Launch Watch Party'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
