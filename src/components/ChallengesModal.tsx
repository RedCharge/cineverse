import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, CheckCircle2, Flame, Trophy, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ACHIEVEMENTS_CATALOG, xpForNextLevel } from '../services/cineverseDb';

interface ChallengesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ChallengesModal({ isOpen, onClose }: ChallengesModalProps) {
  const { profile, watchlist, myParties, publicParties } = useAuth();

  const weeklyMinutes = profile?.weeklyWatchMinutes || 0;
  const weeklyGoal = profile?.weeklyGoalMinutes || 360;
  const weeklyPct = Math.min(100, Math.round((weeklyMinutes / weeklyGoal) * 100));
  const moviesWatched = profile?.moviesWatchedCount || 0;
  const hostedCount = myParties.length;
  const unlocked = profile?.achievements || [];

  const challenges = [
    {
      id: 'weekly_watch',
      title: 'Weekly Screen Time Goal',
      detail: `${Math.round(weeklyMinutes / 60)}h of ${Math.round(weeklyGoal / 60)}h watched this week`,
      progress: weeklyPct,
      reward: '+60 XP',
    },
    {
      id: 'watchlist_curate',
      title: 'Curator’s Shelf',
      detail: `${Math.min(watchlist.length, 5)} / 5 titles saved to your watchlist`,
      progress: Math.min(100, Math.round((watchlist.length / 5) * 100)),
      reward: '+30 XP',
    },
    {
      id: 'host_party',
      title: 'Social Screening',
      detail: `${hostedCount > 0 || publicParties.some((p) => p.hostId === profile?.uid) ? 1 : 0} / 1 watch party hosted`,
      progress: hostedCount > 0 ? 100 : 0,
      reward: '+60 XP',
    },
    {
      id: 'complete_titles',
      title: 'Cinema Marathon',
      detail: `${Math.min(moviesWatched, 5)} / 5 titles completed`,
      progress: Math.min(100, Math.round((moviesWatched / 5) * 100)),
      reward: '+100 XP',
    },
  ];

  const currentLevel = profile?.level || 1;
  const currentXp = profile?.xp || 0;
  const nextLevelXp = xpForNextLevel(currentLevel);

  return (
    <AnimatePresence>
      {isOpen && (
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
            className="w-full max-w-xl rounded-3xl glass-panel shadow-2xl p-6 max-h-[85vh] overflow-y-auto cine-scroll"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Weekly Challenges &amp; Badges
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Level {currentLevel} · {profile?.rankTitle || 'Cinephile'} ·{' '}
                    <span className="font-mono tabular-nums">
                      {currentXp}/{nextLevelXp} XP
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close challenges"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 mb-5">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {profile?.streakDays || 1}-Day Viewing Streak
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Complete titles, write reviews, or host watch parties to level up faster.
                </p>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              {challenges.map((ch) => (
                <div
                  key={ch.id}
                  className="p-4 rounded-2xl glass-card"
                >
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {ch.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-semibold text-[#E50914]">
                      {ch.reward}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2.5">{ch.detail}</p>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E50914] transition-all duration-300"
                      style={{ width: `${ch.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
              Achievements ({unlocked.length}/{Object.keys(ACHIEVEMENTS_CATALOG).length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.entries(ACHIEVEMENTS_CATALOG).map(([key, meta]) => {
                const isUnlocked = unlocked.includes(key);
                return (
                  <div
                    key={key}
                    className={`p-3 rounded-2xl border flex items-start gap-3 ${
                      isUnlocked
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-slate-200 dark:border-white/10 opacity-60'
                    }`}
                  >
                    {isUnlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Award className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {meta.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {meta.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
