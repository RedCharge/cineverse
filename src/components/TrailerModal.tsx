import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Pause, Play, X, Youtube } from 'lucide-react';
import type { MediaType, TmdbVideo } from '../types/cineverse';
import { useAuth } from '../context/AuthContext';
import { upsertWatchProgress } from '../services/cineverseDb';
import { getTmdbImageUrl } from '../services/tmdb';
import { MediaImage } from './MediaImage';

interface TrailerModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  tmdbId: number;
  mediaType: MediaType;
  backdropPath: string;
  posterPath: string;
  videos: TmdbVideo[];
  initialProgress?: number;
  durationMinutes?: number;
  genreIds?: number[];
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
}

const DEMO_TOTAL_SECONDS = 105; // 1:45 trailer preview

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.min(DEMO_TOTAL_SECONDS, Math.round(sec)));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function TrailerModal({
  isOpen,
  onClose,
  title,
  tmdbId,
  mediaType,
  backdropPath,
  posterPath,
  videos,
  initialProgress = 25,
  durationMinutes = 115,
  genreIds = [],
  seasonNumber = 0,
  episodeNumber = 0,
  episodeTitle = '',
}: TrailerModalProps) {
  const { user } = useAuth();
  const playableVideos = useMemo(
    () => videos.filter((v) => (v.site === 'YouTube' || v.site === 'CineVerseDemo') && v.key),
    [videos],
  );
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [progress, setProgress] = useState<number>(initialProgress);
  const [savedNotice, setSavedNotice] = useState(false);
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [demoSeconds, setDemoSeconds] = useState<number>(() =>
    Math.round((initialProgress / 100) * DEMO_TOTAL_SECONDS),
  );

  const selectedVideo = useMemo(
    () => playableVideos.find((v) => v.key === selectedKey) || playableVideos[0] || null,
    [playableVideos, selectedKey],
  );
  const isDemoVideo = selectedVideo?.site === 'CineVerseDemo';

  useEffect(() => {
    if (isOpen && playableVideos.length > 0) {
      const preferred =
        playableVideos.find((v) => v.type === 'Trailer' && v.official) ||
        playableVideos.find((v) => v.type === 'Trailer') ||
        playableVideos[0];
      setSelectedKey(preferred.key);
      setProgress(initialProgress);
      setDemoSeconds(Math.round((initialProgress / 100) * DEMO_TOTAL_SECONDS));
      setDemoPlaying(true);
      setSavedNotice(false);
    }
  }, [isOpen, tmdbId, initialProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  // Advance simulated timeline when playing CineVerseDemo preview
  useEffect(() => {
    if (!isOpen || !isDemoVideo || !demoPlaying) return;
    const timer = setInterval(() => {
      setDemoSeconds((prev) => {
        const next = prev + 1;
        if (next >= DEMO_TOTAL_SECONDS) {
          setDemoPlaying(false);
          return DEMO_TOTAL_SECONDS;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isDemoVideo, demoPlaying]);

  // Record trailer session in Continue Watching when signed in
  useEffect(() => {
    if (!isOpen || !user || !tmdbId || !selectedKey) return;
    upsertWatchProgress(user.uid, {
      tmdbId,
      mediaType,
      title,
      backdropPath,
      posterPath,
      seasonNumber,
      episodeNumber,
      episodeTitle,
      progressPercent: Math.max(15, initialProgress),
      durationMinutes,
      completed: false,
      trailerKey: selectedKey,
      genreIds,
    }).catch(() => {});
  }, [isOpen, user, tmdbId, selectedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSaveProgress = async (nextPercent: number) => {
    setProgress(nextPercent);
    if (isDemoVideo) {
      setDemoSeconds(Math.round((nextPercent / 100) * DEMO_TOTAL_SECONDS));
    }
    if (!user) return;
    await upsertWatchProgress(user.uid, {
      tmdbId,
      mediaType,
      title,
      backdropPath,
      posterPath,
      seasonNumber,
      episodeNumber,
      episodeTitle,
      progressPercent: nextPercent,
      durationMinutes,
      completed: nextPercent >= 95,
      trailerKey: selectedKey,
      genreIds,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const sceneCaption = useMemo(() => {
    const pct = (demoSeconds / DEMO_TOTAL_SECONDS) * 100;
    if (pct < 28) return `Opening sequence · ${title}`;
    if (pct < 58) return episodeTitle ? `${episodeTitle} · Key moment` : 'Rising tension · Official Theatrical Preview';
    if (pct < 85) return 'Climax montage · RedCharger Showcase';
    return `Now streaming in Demo Catalog · ${title}`;
  }, [demoSeconds, title, episodeTitle]);

  const previewBackdropUrl = getTmdbImageUrl(backdropPath || posterPath, 'w1280');

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-3xl glass-panel shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/70 dark:border-white/10">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {isDemoVideo ? 'Demo Trailer Preview' : 'Official Trailer & Preview'}
                </p>
                <h3 className="font-display text-lg font-bold truncate text-slate-900 dark:text-white">
                  {title}
                </h3>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                aria-label="Close trailer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black aspect-video w-full relative overflow-hidden">
              {selectedKey && !isDemoVideo ? (
                <iframe
                  title={`${title} Official Trailer`}
                  src={`https://www.youtube.com/embed/${selectedKey}?autoplay=1&rel=0`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : isDemoVideo ? (
                <div className="w-full h-full relative flex flex-col justify-between">
                  <motion.div
                    animate={demoPlaying ? { scale: [1, 1.07, 1.02] } : { scale: 1 }}
                    transition={{ duration: 14, repeat: demoPlaying ? Infinity : 0, ease: 'easeInOut' }}
                    className="absolute inset-0"
                  >
                    <MediaImage
                      src={previewBackdropUrl}
                      alt={title}
                      className="w-full h-full object-cover opacity-80"
                    />
                  </motion.div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/45" />

                  <div className="relative z-10 flex items-center justify-between px-5 pt-4">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-white/80 bg-black/50 backdrop-blur-md px-3 py-1 rounded-full border border-white/15">
                      {selectedVideo?.type || 'Trailer'} · Demo Catalog
                    </span>
                    <span className="text-xs font-mono tabular-nums text-white/80">
                      {formatSeconds(demoSeconds)} / {formatSeconds(DEMO_TOTAL_SECONDS)}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
                    <button
                      onClick={() => setDemoPlaying((p) => !p)}
                      aria-label={demoPlaying ? 'Pause preview' : 'Play preview'}
                      className="w-16 h-16 rounded-full bg-[#E50914] hover:bg-[#c80812] text-white flex items-center justify-center shadow-2xl shadow-[#E50914]/40 transition-transform active:scale-95 cursor-pointer mb-4"
                    >
                      {demoPlaying ? (
                        <Pause className="w-7 h-7 fill-white" />
                      ) : (
                        <Play className="w-7 h-7 fill-white ml-0.5" />
                      )}
                    </button>
                    <p className="font-display text-lg sm:text-xl font-bold text-white drop-shadow">
                      {title}
                    </p>
                    <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-md">
                      {sceneCaption}
                    </p>
                  </div>

                  <div className="relative z-10 px-5 pb-4 space-y-2">
                    <input
                      type="range"
                      min={0}
                      max={DEMO_TOTAL_SECONDS}
                      value={demoSeconds}
                      onChange={(e) => {
                        const sec = Number(e.target.value);
                        setDemoSeconds(sec);
                        const pct = Math.max(10, Math.round((sec / DEMO_TOTAL_SECONDS) * 100));
                        handleSaveProgress(pct);
                      }}
                      aria-label="Preview timeline"
                      className="w-full h-1.5 accent-[#E50914] cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[11px] text-white/70">
                      <span>{demoPlaying ? 'Playing demo preview' : 'Paused'}</span>
                      <span>Add VITE_TMDB_ACCESS_TOKEN for YouTube trailers</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                  <Youtube className="w-12 h-12 mb-3 text-[#E50914] opacity-80" />
                  <p className="text-base font-medium text-white mb-1">
                    No official YouTube trailer available
                  </p>
                  <p className="text-xs text-slate-400">
                    Check the Watch Providers section on the details page for licensed streaming options.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/40 dark:bg-white/[0.03] backdrop-blur-md border-t border-slate-200/70 dark:border-white/10">
              {playableVideos.length > 1 ? (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  {playableVideos.slice(0, 5).map((vid) => (
                    <button
                      key={vid.id}
                      onClick={() => setSelectedKey(vid.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        selectedKey === vid.key
                          ? 'bg-[#E50914] text-white'
                          : 'bg-white dark:bg-white/10 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                      }`}
                    >
                      <Play className="w-3 h-3" />
                      <span className="truncate max-w-[140px]">{vid.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isDemoVideo
                    ? 'Interactive RedCharger demo preview player'
                    : 'Official trailer streamed via YouTube embed'}
                </p>
              )}

              {user && (
                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {progress}%
                    </span>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={progress}
                      onChange={(e) => handleSaveProgress(Number(e.target.value))}
                      className="w-24 accent-[#E50914] cursor-pointer"
                      aria-label="Update viewing progress"
                    />
                  </div>
                  <button
                    onClick={() => handleSaveProgress(100)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {savedNotice ? 'Saved!' : 'Mark Watched'}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
