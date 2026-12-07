import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { getMediaTitle, getMediaYear, getTmdbImageUrl, tmdbService } from '../services/tmdb';
import type { MediaType, TmdbPersonDetail } from '../types/cineverse';
import { MediaImage } from './MediaImage';

interface PersonModalProps {
  personId: number | null;
  onClose: () => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
}

export function PersonModal({ personId, onClose, onSelectMedia }: PersonModalProps) {
  const [person, setPerson] = useState<TmdbPersonDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!personId) return;
    let active = true;
    setLoading(true);
    tmdbService
      .getPersonDetails(personId)
      .then((res) => {
        if (active) setPerson(res);
      })
      .catch(() => {
        if (active) setPerson(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [personId]);

  const topCredits = (person?.combined_credits?.cast || [])
    .concat(person?.combined_credits?.crew || [])
    .filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx)
    .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 12);

  return (
    <AnimatePresence>
      {personId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl glass-panel shadow-2xl p-6 max-h-[85vh] overflow-y-auto cine-scroll"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              {loading ? (
                <div className="h-16 w-48 rounded-2xl bg-slate-200 dark:bg-white/10 animate-pulse" />
              ) : person ? (
                <div className="flex items-center gap-4">
                  <MediaImage
                    src={getTmdbImageUrl(person.profile_path, 'w185')}
                    alt={person.name}
                    fallbackType="avatar"
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                  <div>
                    <h3 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      {person.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {person.known_for_department}
                      {person.place_of_birth ? ` · ${person.place_of_birth}` : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">Unable to load person details.</p>
              )}
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {person?.biography && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6 line-clamp-5">
                {person.biography}
              </p>
            )}

            {topCredits.length > 0 && (
              <>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Known For
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {topCredits.map((credit) => {
                    const mt: MediaType = credit.media_type === 'tv' ? 'tv' : 'movie';
                    return (
                      <button
                        key={`${mt}_${credit.id}`}
                        onClick={() => {
                          onSelectMedia(credit.id, mt);
                          onClose();
                        }}
                        className="group flex items-center gap-2.5 p-2 rounded-2xl bg-slate-50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-left transition-colors cursor-pointer"
                      >
                        <MediaImage
                          src={getTmdbImageUrl(credit.poster_path, 'w185')}
                          alt={getMediaTitle(credit)}
                          className="w-11 h-16 rounded-xl object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2 group-hover:text-[#E50914] transition-colors">
                            {getMediaTitle(credit)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {mt === 'tv' ? 'TV' : 'Movie'}
                            {getMediaYear(credit) ? ` · ${getMediaYear(credit)}` : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
