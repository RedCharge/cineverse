import React from 'react';
import { Menu, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { MediaType, NavPage } from '../types/cineverse';
import { MediaImage } from './MediaImage';

import { SantaHat } from './SantaHat';

interface TopBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onNavigate: (page: NavPage) => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onSelectPerson: (personId: number) => void;
  onOpenPartyById?: (partyId: string) => void;
  onOpenChatWithFriend?: (friendUid: string) => void;
  onOpenMobileMenu: () => void;
  onOpenAuth: () => void;
  onOpenSearch: () => void;
}

export function TopBar({ onOpenMobileMenu, onNavigate, onOpenAuth, onOpenSearch }: TopBarProps) {
  const { user, authReady, profile } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between px-5 sm:px-8 py-3.5 bg-white/70 dark:bg-[#141519]/75 backdrop-blur-2xl border-b border-white/60 dark:border-white/[0.08]">
      <div className="flex items-center gap-3.5">
        <button
          onClick={onOpenMobileMenu}
          className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-white/85 dark:hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#151924] dark:text-white flex items-center pt-3">
            <span className="relative inline-flex items-center">
              <span className="absolute -top-5 -left-3.5 z-10 w-7 h-7 transform -rotate-12 pointer-events-none">
                <SantaHat />
              </span>
              <span>R</span>
            </span>
            <span>edCharger</span>
            <span className="text-[#E50914]">.</span>
          </span>
        </div>
      </div>

      {/* Right: Search Button & Sign In / Profile Avatar */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onOpenSearch}
          className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100/80 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/12 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-sm"
          title="Search movies & shows"
          aria-label="Search movies & shows"
        >
          <Search className="w-4 h-4 text-[#E50914]" />
        </button>

        {!authReady ? (
          <div className="w-9 h-9 rounded-full frosted-veil" />
        ) : user ? (
          <button
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-white/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
            aria-label="View profile"
          >
            <div className="w-9 h-9 rounded-full p-[2px] ring-2 ring-[#E50914] overflow-hidden shrink-0">
              <MediaImage
                src={profile?.avatarUrl || user.photoURL}
                alt={profile?.username || user.displayName || 'Account'}
                fallbackType="avatar"
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="hidden sm:block text-left min-w-0">
              <p className="text-[13px] font-semibold text-[#151924] dark:text-white leading-tight truncate max-w-[110px]">
                {profile?.username || user.displayName || 'Cinephile'}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-tight">
                Level {profile?.level ?? 2}
              </p>
            </div>
          </button>
        ) : (
          <button
            onClick={onOpenAuth}
            className="px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            Sign In
          </button>
        )}
      </div>
    </header>
  );
}

