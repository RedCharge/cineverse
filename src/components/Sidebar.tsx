import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Flame, LogIn, LogOut, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NavPage } from '../types/cineverse';
import { MediaImage } from './MediaImage';
import {
  type CineIconProps,
  IconBrandMark,
  IconBrowse,
  IconComingSoon,
  IconDiscover,
  IconFriends,
  IconMessages,
  IconMovies,
  IconParties,
  IconProfile,
  IconSettings,
  IconTvShows,
  IconWatchlist,
} from './CineIcons';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  onOpenChallenges: () => void;
  onOpenAuth: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: NavPage;
  label: string;
  icon: React.ComponentType<CineIconProps>;
}

const MENU_ITEMS: NavItemConfig[] = [
  { id: 'browse', label: 'Browse', icon: IconBrowse },
  { id: 'discover', label: 'Discover', icon: IconDiscover },
  { id: 'movies', label: 'Movies', icon: IconMovies },
  { id: 'tv', label: 'TV Shows', icon: IconTvShows },
  { id: 'watchlist', label: 'Watchlist', icon: IconWatchlist },
  { id: 'coming-soon', label: 'Coming Soon', icon: IconComingSoon },
];

const SOCIAL_ITEMS: NavItemConfig[] = [
  { id: 'friends', label: 'Friends', icon: IconFriends },
  { id: 'parties', label: 'Watch Parties', icon: IconParties },
  { id: 'messages', label: 'Messages', icon: IconMessages },
];

const GENERAL_ITEMS: NavItemConfig[] = [
  { id: 'settings', label: 'Settings', icon: IconSettings },
  { id: 'profile', label: 'Profile', icon: IconProfile },
];

export function Sidebar({
  activePage,
  onNavigate,
  onOpenChallenges,
  onOpenAuth,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { user, authReady, profile, notifications, logout } = useAuth();

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const unreadMsgs = notifications.filter((n) => !n.read && n.type === 'message').length;

  const weeklyHours = ((profile?.weeklyWatchMinutes || 0) / 60).toFixed(1).replace(/\.0$/, '');
  const weeklyGoalHours = Math.round((profile?.weeklyGoalMinutes || 360) / 60);

  const renderNavSection = (title: string, items: NavItemConfig[]) => (
    <div className="mb-5">
      <p className="px-4 mb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
        {title}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const badgeCount =
            item.id === 'friends'
              ? unreadNotifs
              : item.id === 'messages'
              ? unreadMsgs
              : 0;

          return (
            <li key={item.id}>
              <button
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-[13.5px] transition-all duration-150 cursor-pointer ${
                  isActive
                    ? 'font-semibold text-[#151924] dark:text-white bg-white/80 dark:bg-white/[0.09] shadow-sm border border-white/70 dark:border-white/[0.08]'
                    : 'font-medium text-slate-600 dark:text-slate-400 hover:text-[#151924] dark:hover:text-white hover:bg-white/45 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/35'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" active={isActive} />
                  </span>
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-[#E50914]">
                    {badgeCount}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between py-6 px-3 select-none">
      <div>
        <div className="flex items-center justify-between px-3.5 mb-7">
          <button
            onClick={() => {
              onNavigate('browse');
              onCloseMobile();
            }}
            className="flex items-center gap-2 font-display text-[21px] font-extrabold tracking-tight text-[#151924] dark:text-white cursor-pointer"
          >
            <IconBrandMark className="w-6 h-6 shrink-0" />
            <span>
              RedCharger<span className="text-[#E50914]">.</span>
            </span>
          </button>
          <button
            onClick={onCloseMobile}
            className="lg:hidden w-9 h-9 rounded-full flex items-center justify-center text-slate-500 hover:bg-white/60 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="overflow-y-auto no-scrollbar max-h-[calc(100vh-300px)]">
          {renderNavSection('Menu', MENU_ITEMS)}
          {renderNavSection('Social', SOCIAL_ITEMS)}
          <div className="mb-2">
            <p className="px-4 mb-2 text-[11px] font-medium text-slate-400 dark:text-slate-500">
              General
            </p>
            <ul className="space-y-0.5">
              {GENERAL_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobile();
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13.5px] transition-all duration-150 cursor-pointer ${
                        isActive
                          ? 'font-semibold text-[#151924] dark:text-white bg-white/80 dark:bg-white/[0.09] shadow-sm border border-white/70 dark:border-white/[0.08]'
                          : 'font-medium text-slate-600 dark:text-slate-400 hover:text-[#151924] dark:hover:text-white hover:bg-white/45 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#E50914] text-white shadow-sm shadow-[#E50914]/35'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <Icon className="w-4 h-4" active={isActive} />
                      </span>
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </button>
                  </li>
                );
              })}

              <li>
                {!authReady ? (
                  <div className="px-3.5 py-2.5 flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full frosted-veil" />
                    <span className="h-3.5 w-16 rounded frosted-veil" />
                  </div>
                ) : user ? (
                  <button
                    onClick={() => {
                      logout();
                      onCloseMobile();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-medium text-slate-600 dark:text-slate-400 hover:text-[#E50914] hover:bg-red-500/8 transition-colors cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 dark:text-slate-500">
                      <LogOut className="w-4 h-4" />
                    </span>
                    <span className="whitespace-nowrap">Log Out</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      onOpenAuth();
                      onCloseMobile();
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[13.5px] font-semibold text-[#E50914] hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <span className="w-7 h-7 rounded-full flex items-center justify-center bg-[#E50914]/12 text-[#E50914]">
                      <LogIn className="w-4 h-4" />
                    </span>
                    <span className="whitespace-nowrap">Sign In</span>
                  </button>
                )}
              </li>
            </ul>
          </div>
        </nav>
      </div>

      {/* Bottom Sidebar User Entertainment Profile Card */}
      <div className="px-1.5 pt-6">
        <div className="relative rounded-2xl glass-card p-4 pt-7 text-center">
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 w-10 h-10 rounded-2xl bg-[#73849C] dark:bg-[#2E3440] text-white flex items-center justify-center shadow-md overflow-hidden ring-4 ring-white/80 dark:ring-[#141519]">
            {profile?.avatarUrl || user?.photoURL ? (
              <MediaImage
                src={profile?.avatarUrl || user?.photoURL}
                alt={profile?.username || user?.displayName || 'User'}
                fallbackType="avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <Crown className="w-5 h-5" />
            )}
          </div>

          <p className="font-display text-[13.5px] font-bold text-[#151924] dark:text-white truncate">
            {profile ? profile.rankTitle : !authReady ? 'Loading profile...' : 'Popcorn Addict'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {profile
              ? `@${profile.username}`
              : !authReady
                ? 'Syncing session'
                : 'Sign in to track XP'}
          </p>

          <div className="mt-2 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            <span>
              {weeklyHours}/{weeklyGoalHours}h viewing
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
              <Flame className="w-3 h-3" />
              {profile?.streakDays || 0}d
            </span>
          </div>

          <button
            onClick={() => {
              if (!authReady) return;
              if (user) {
                onOpenChallenges();
              } else {
                onOpenAuth();
              }
              onCloseMobile();
            }}
            disabled={!authReady}
            className="mt-3.5 w-full py-2.5 px-3 rounded-xl bg-[#7A8DA6]/90 hover:bg-[#6A7D96] dark:bg-white/10 dark:hover:bg-white/15 disabled:opacity-70 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {!authReady ? 'Syncing...' : user ? 'View Challenges' : 'Start Tracking'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Glass Sidebar */}
      <aside className="hidden lg:flex w-[228px] shrink-0 flex-col bg-white/55 dark:bg-[#141519]/65 backdrop-blur-2xl border-r border-white/60 dark:border-white/[0.08]">
        {sidebarContent}
      </aside>

      {/* Portal fixed mobile overlays & floating dock outside backdrop-blur shell */}
      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* Mobile / Tablet Slide-Over Glass Drawer */}
            <AnimatePresence>
              {mobileOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 lg:hidden bg-black/55 backdrop-blur-md"
                  onClick={onCloseMobile}
                >
                  <motion.aside
                    initial={{ x: '-100%' }}
                    animate={{ x: 0 }}
                    exit={{ x: '-100%' }}
                    transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-[264px] h-full bg-white/85 dark:bg-[#141519]/90 backdrop-blur-2xl border-r border-white/60 dark:border-white/10 shadow-2xl"
                  >
                    {sidebarContent}
                  </motion.aside>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mobile Floating Rounded Glass Dock */}
            <nav
              aria-label="Mobile navigation"
              style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
              className="lg:hidden fixed left-3 right-3 z-40 mx-auto max-w-md h-[62px] rounded-[24px] glass-dock grid grid-cols-5 items-center px-1.5"
            >
              {[
                { id: 'browse' as NavPage, label: 'Browse', icon: IconBrowse },
                { id: 'discover' as NavPage, label: 'Discover', icon: IconDiscover },
                { id: 'watchlist' as NavPage, label: 'Watchlist', icon: IconWatchlist },
                { id: 'parties' as NavPage, label: 'Parties', icon: IconParties },
                { id: 'profile' as NavPage, label: 'Profile', icon: IconProfile },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activePage === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => onNavigate(tab.id)}
                    className={`min-h-[46px] mx-0.5 rounded-[18px] flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#E50914]/12 text-[#E50914] shadow-inner'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#151924] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-[21px] h-[21px]" active={isActive} />
                    <span className="text-[10px] font-semibold leading-none">{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </>,
          document.body,
        )}
    </>
  );
}
