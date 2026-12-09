import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Menu,
  Mic,
  MicOff,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
  updateUserPrivateSettings,
} from '../services/cineverseDb';
import { getMediaTitle, getMediaYear, getTmdbImageUrl, tmdbService } from '../services/tmdb';
import type { MediaType, NavPage, TmdbMediaItem } from '../types/cineverse';
import { MediaImage } from './MediaImage';
import { IconBellGlass, IconSearchGlass } from './CineIcons';
import { PWAInstallButton } from './PWAInstallButton';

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
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function TopBar({
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onNavigate,
  onSelectMedia,
  onSelectPerson,
  onOpenPartyById,
  onOpenChatWithFriend,
  onOpenMobileMenu,
  onOpenAuth,
}: TopBarProps) {
  const { user, authReady, profile, notifications } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TmdbMediaItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const notifWrapRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const unreadNotifs = notifications.filter((n) => !n.read);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileInputRef.current?.focus(), 60);
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await tmdbService.searchMulti(trimmed);
        if (!cancelled) {
          setResults(res.results.slice(0, 8));
          setDropdownOpen(true);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleVoiceSearch = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceFeedback('Voice search requires Chrome, Edge, or Safari.');
      setTimeout(() => setVoiceFeedback(''), 2600);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setQuery(transcript);
        setDropdownOpen(true);
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const renderSearchResults = (onItemPicked: () => void) => {
    if (searching) {
      return (
        <div className="p-4 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex items-center gap-3 animate-pulse">
              <div className="w-10 h-14 rounded-lg bg-slate-200/80 dark:bg-white/10" />
              <div className="flex-1 space-y-2">
                <div className="h-3.5 w-2/3 rounded bg-slate-200/80 dark:bg-white/10" />
                <div className="h-3 w-1/3 rounded bg-slate-200/80 dark:bg-white/10" />
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (results.length === 0) {
      return (
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No results found for &ldquo;{query}&rdquo;
        </div>
      );
    }

    return (
      <div className="divide-y divide-slate-200/60 dark:divide-white/[0.06]">
        {results.map((item) => {
          const isPerson = item.media_type === 'person';
          const imgPath = isPerson ? item.profile_path : item.poster_path;
          const title = getMediaTitle(item);
          const year = getMediaYear(item);

          return (
            <button
              key={`${item.media_type || 'item'}_${item.id}`}
              onClick={() => {
                onItemPicked();
                if (isPerson) {
                  onSelectPerson(item.id);
                } else {
                  onSelectMedia(item.id, item.media_type === 'tv' ? 'tv' : 'movie');
                }
              }}
              className="w-full flex items-center gap-3.5 p-3.5 text-left hover:bg-white/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <MediaImage
                src={getTmdbImageUrl(imgPath, 'w185')}
                alt={title}
                fallbackType={isPerson ? 'avatar' : 'media'}
                className={`w-11 ${
                  isPerson ? 'h-11 rounded-full' : 'h-16 rounded-xl'
                } object-cover shrink-0 shadow-sm`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                  {title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isPerson
                    ? item.known_for_department || 'Cast / Crew'
                    : item.media_type === 'tv'
                    ? 'TV Series'
                    : 'Movie'}
                  {year ? ` · ${year}` : ''}
                  {!isPerson && item.vote_average > 0 ? ` · ${item.vote_average.toFixed(1)}★` : ''}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-2.5 sm:gap-3 px-4 sm:px-7 py-3 bg-white/65 dark:bg-[#141519]/70 backdrop-blur-2xl border-b border-white/60 dark:border-white/[0.08]">
        {/* Left: Mobile Menu + Back/Forward + Search */}
        <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-1 shrink-0">
            <button
              onClick={onBack}
              disabled={!canGoBack}
              aria-label="Go back"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={onForward}
              disabled={!canGoForward}
              aria-label="Go forward"
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Search Trigger Pill (< sm) - opens roomy full-width glass search sheet */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            className="sm:hidden flex-1 max-w-[200px] h-9 px-3 rounded-full glass-card flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300 cursor-pointer"
            aria-label="Search movies and shows"
          >
            <IconSearchGlass className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{query || 'Search movies...'}</span>
          </button>

          {/* Desktop / Tablet Inline Glass Search Bar (sm+) */}
          <div ref={searchWrapRef} className="hidden sm:block relative flex-1 max-w-md">
            <div className="flex items-center h-10 px-3.5 rounded-full bg-white/70 dark:bg-white/[0.06] border border-white/80 dark:border-white/10 focus-within:border-[#E50914] backdrop-blur-md transition-colors">
              <IconSearchGlass className="w-4 h-4 text-slate-400 shrink-0 mr-2.5" />
              <input
                type="text"
                value={query}
                onFocus={() => {
                  if (results.length > 0) setDropdownOpen(true);
                }}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search movies, shows, actors, directors..."
                className="w-full bg-transparent text-[13px] text-[#151924] dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setDropdownOpen(false);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={handleVoiceSearch}
                title={listening ? 'Stop voice search' : 'Voice search'}
                aria-label="Voice search"
                className={`ml-1 p-1.5 rounded-full transition-colors cursor-pointer ${
                  listening
                    ? 'bg-[#E50914] text-white'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                }`}
              >
                {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              </button>
            </div>

            {voiceFeedback && (
              <div className="absolute left-0 mt-1.5 px-3 py-1.5 rounded-xl bg-slate-900 text-white text-[11px] shadow-lg z-40">
                {voiceFeedback}
              </div>
            )}

            {/* Desktop Live Search Suggestions Dropdown */}
            <AnimatePresence>
              {dropdownOpen && query.trim() && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-0 min-w-[360px] w-full mt-2 rounded-2xl glass-panel overflow-hidden z-50 max-h-[440px] overflow-y-auto cine-scroll"
                >
                  {renderSearchResults(() => setDropdownOpen(false))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right: Theme Switcher, Notifications, Messages, User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={() => {
              const nextTheme = theme === 'dark' ? 'light' : 'dark';
              toggleTheme();
              if (user) {
                updateUserPrivateSettings(user.uid, { theme: nextTheme }).catch(() => {});
              }
            }}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme"
            className="w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-[18px] h-[18px]" />
            ) : (
              <Moon className="w-[18px] h-[18px]" />
            )}
          </button>

          {/* Notifications */}
          <div ref={notifWrapRef} className="relative">
            <button
              onClick={() => {
                if (!user) {
                  onOpenAuth();
                  return;
                }
                setNotifOpen((o) => !o);
              }}
              aria-label="Notifications"
              className="relative w-9 h-9 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <IconBellGlass className="w-[18px] h-[18px]" />
              {unreadNotifs.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#E50914]" />
              )}
            </button>

            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl glass-panel overflow-hidden z-50"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200/70 dark:border-white/10">
                    <span className="font-display text-sm font-bold text-[#151924] dark:text-white">
                      Notifications
                    </span>
                    {unreadNotifs.length > 0 && user && (
                      <button
                        onClick={() =>
                          markAllNotificationsRead(
                            user.uid,
                            unreadNotifs.map((n) => n.id),
                          )
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E50914] hover:underline cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto cine-scroll divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        You&apos;re all caught up!
                      </p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => {
                            if (user && !n.read) markNotificationRead(user.uid, n.id);
                            setNotifOpen(false);
                            if (n.type === 'friend_request' || n.type === 'friend_accepted') {
                              onNavigate('friends');
                            } else if (n.type === 'party_invite') {
                              if (onOpenPartyById && n.refId) {
                                onOpenPartyById(n.refId);
                              } else {
                                onNavigate('parties');
                              }
                            } else if (n.type === 'message') {
                              if (onOpenChatWithFriend && n.senderId) {
                                onOpenChatWithFriend(n.senderId);
                              } else {
                                onNavigate('messages');
                              }
                            }
                          }}
                          className={`w-full flex items-start gap-3 p-3.5 text-left hover:bg-white/60 dark:hover:bg-white/5 transition-colors cursor-pointer ${
                            !n.read ? 'bg-red-500/[0.05]' : ''
                          }`}
                        >
                          <MediaImage
                            src={n.senderAvatar}
                            alt={n.senderName}
                            fallbackType="avatar"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#151924] dark:text-white truncate">
                              {n.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                              {n.body}
                            </p>
                          </div>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-[#E50914] shrink-0 mt-1.5" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Chrome / PWA Install Button */}
          <PWAInstallButton />

          {/* User Profile Pill / Trigger */}
          {!authReady ? (
            <div
              aria-hidden="true"
              className="flex items-center gap-2.5 pl-1 pr-2 py-1"
            >
              <div className="w-9 h-9 rounded-full frosted-veil shrink-0" />
              <div className="hidden sm:block space-y-1.5">
                <div className="w-16 h-3 rounded frosted-veil" />
                <div className="w-10 h-2.5 rounded frosted-veil" />
              </div>
            </div>
          ) : user ? (
            <button
              onClick={() => onNavigate('profile')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-full hover:bg-white/70 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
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

      {/* Mobile Full-Width Responsive Glass Search Overlay */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {mobileSearchOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="sm:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-md p-3 flex flex-col"
                onClick={() => setMobileSearchOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, y: -12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-h-[82vh] rounded-3xl glass-panel overflow-hidden flex flex-col"
                >
                  <div className="flex items-center gap-2 p-3 border-b border-slate-200/70 dark:border-white/10">
                    <IconSearchGlass className="w-4 h-4 text-[#E50914] shrink-0 ml-1" />
                    <input
                      ref={mobileInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search movies, shows, actors..."
                      className="flex-1 h-10 bg-transparent text-sm text-[#151924] dark:text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          setResults([]);
                        }}
                        className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleVoiceSearch}
                      aria-label="Voice search"
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        listening
                          ? 'bg-[#E50914] text-white'
                          : 'text-slate-500 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileSearchOpen(false)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {voiceFeedback && (
                    <p className="px-4 py-2 text-[11px] text-[#E50914] border-b border-slate-200/50 dark:border-white/5">
                      {voiceFeedback}
                    </p>
                  )}

                  <div className="flex-1 overflow-y-auto cine-scroll">
                    {!query.trim() ? (
                      <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        Type a movie title, TV series, or actor name to search instantly.
                      </div>
                    ) : (
                      renderSearchResults(() => {
                        setMobileSearchOpen(false);
                        setDropdownOpen(false);
                      })
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
