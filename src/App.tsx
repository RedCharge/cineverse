import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { FriendsRail } from './components/FriendsRail';
import { AuthGateModal } from './components/AuthGateModal';
import { CreatePartyModal } from './components/CreatePartyModal';
import { ChallengesModal } from './components/ChallengesModal';
import { PersonModal } from './components/PersonModal';
import { TmdbAttributionFooter } from './components/TmdbStatusBanner';
import { OfflineIndicator } from './components/PWAInstallButton';
import { BrowsePage } from './pages/BrowsePage';
import { DiscoverPage } from './pages/DiscoverPage';
import { MoviesPage } from './pages/MoviesPage';
import { NollywoodPage } from './pages/NollywoodPage';
import { TvShowsPage } from './pages/TvShowsPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { ComingSoonPage } from './pages/ComingSoonPage';
import { FriendsPage } from './pages/FriendsPage';
import { WatchPartiesPage } from './pages/WatchPartiesPage';
import { MessagesPage } from './pages/MessagesPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { DetailsPage } from './pages/DetailsPage';
import { WatchPage } from './pages/WatchPage';
import { SearchModal } from './components/SearchModal';
import { SnowEffect } from './components/SnowEffect';

import {
  fetchWatchPartyById,
  fetchWatchPartyByInviteCode,
  joinWatchParty,
} from './services/cineverseDb';
import { parsePositiveInt } from './services/videoProviders';
import { applyPageSeo } from './utils/seo';
import type { MediaType, NavPage, TmdbMediaItem, WatchPartyItem } from './types/cineverse';

interface HistoryEntry {
  page: NavPage;
  mediaId?: number;
  mediaType?: MediaType;
  seasonNumber?: number;
  episodeNumber?: number;
  partyCode?: string;
}

const SIMPLE_PAGES: NavPage[] = [
  'browse',
  'discover',
  'movies',
  'nollywood',
  'tv',
  'watchlist',
  'coming-soon',
  'friends',
  'parties',
  'messages',
  'settings',
  'profile',
];

function parseRouteFromLocation(): HistoryEntry {
  if (typeof window === 'undefined') return { page: 'browse' };

  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page') as NavPage | null;

  if (pageParam === 'watch') {
    const rawType = params.get('type');
    const mediaType: MediaType = rawType === 'tv' ? 'tv' : 'movie';
    const mediaId = parsePositiveInt(params.get('id')) ?? 0;
    const seasonNumber = mediaType === 'tv' ? parsePositiveInt(params.get('s'), 200) ?? 1 : undefined;
    const episodeNumber = mediaType === 'tv' ? parsePositiveInt(params.get('e'), 5000) ?? 1 : undefined;
    return { page: 'watch', mediaId, mediaType, seasonNumber, episodeNumber };
  }

  if (pageParam === 'details') {
    const mediaId = parsePositiveInt(params.get('id'));
    if (mediaId) {
      const mediaType: MediaType = params.get('type') === 'tv' ? 'tv' : 'movie';
      return { page: 'details', mediaId, mediaType };
    }
  }

  const rawPartyParam = params.get('party')?.trim();
  if (pageParam === 'parties' || (!pageParam && rawPartyParam)) {
    return {
      page: 'parties',
      partyCode: rawPartyParam || undefined,
    };
  }

  if (pageParam && SIMPLE_PAGES.includes(pageParam)) {
    return { page: pageParam };
  }

  // Optional clean pathname fallback (/watch/movie/550 or /watch/tv/71912/1/2)
  const segments = window.location.pathname.split('/').filter(Boolean);
  if (segments[0] === 'watch' && (segments[1] === 'movie' || segments[1] === 'tv')) {
    const mediaType: MediaType = segments[1];
    const mediaId = parsePositiveInt(segments[2]) ?? 0;
    const seasonNumber = mediaType === 'tv' ? parsePositiveInt(segments[3], 200) ?? 1 : undefined;
    const episodeNumber = mediaType === 'tv' ? parsePositiveInt(segments[4], 5000) ?? 1 : undefined;
    return { page: 'watch', mediaId, mediaType, seasonNumber, episodeNumber };
  }

  return { page: 'browse' };
}

function buildUrlForEntry(entry: HistoryEntry): string {
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.search = '';

  if (entry.page === 'browse') {
    return url.pathname;
  }

  url.searchParams.set('page', entry.page);
  if (entry.page === 'details' && entry.mediaId) {
    url.searchParams.set('type', entry.mediaType || 'movie');
    url.searchParams.set('id', String(entry.mediaId));
  } else if (entry.page === 'watch') {
    const mt = entry.mediaType || 'movie';
    url.searchParams.set('type', mt);
    url.searchParams.set('id', String(entry.mediaId ?? 0));
    if (mt === 'tv') {
      url.searchParams.set('s', String(entry.seasonNumber || 1));
      url.searchParams.set('e', String(entry.episodeNumber || 1));
    }
  } else if (entry.page === 'parties' && entry.partyCode) {
    url.searchParams.set('party', entry.partyCode);
  }
  return `${url.pathname}${url.search}`;
}

function CineVerseShell() {
  const { user, profile } = useAuth();
  const [navStack, setNavStack] = useState<HistoryEntry[]>(() => [parseRouteFromLocation()]);
  const [stackIdx, setStackIdx] = useState(0);

  const current = navStack[stackIdx] || { page: 'browse' as NavPage };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [personModalId, setPersonModalId] = useState<number | null>(null);

  const [createPartyState, setCreatePartyState] = useState<{
    open: boolean;
    initialItem?: TmdbMediaItem | null;
  }>({ open: false, initialItem: null });

  const [activeParty, setActiveParty] = useState<WatchPartyItem | null>(null);
  const [activeChatFriendUid, setActiveChatFriendUid] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);

  const scrollToPageTop = () => {
    if (typeof window !== 'undefined') {
      try {
        window.scrollTo(0, 0);
      } catch {
        // ignore
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseRouteFromLocation();
      setNavStack((prev) => {
        const next = [...prev, parsed];
        setStackIdx(next.length - 1);
        return next;
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useLayoutEffect(() => {
    scrollToPageTop();
  }, [
    current.page,
    current.mediaId,
    current.mediaType,
    current.seasonNumber,
    current.episodeNumber,
    activeParty?.id,
  ]);

  React.useEffect(() => {
    if (current.page !== 'details' && current.page !== 'watch') {
      applyPageSeo(current.page);
    }
  }, [current.page]);

  const syncBrowserUrl = (entry: HistoryEntry, mode: 'push' | 'replace' = 'push') => {
    if (typeof window === 'undefined') return;
    const targetUrl = buildUrlForEntry(entry);
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (targetUrl === currentUrl) return;
    if (mode === 'replace') {
      window.history.replaceState(entry, '', targetUrl);
    } else {
      window.history.pushState(entry, '', targetUrl);
    }
  };

  const pushEntry = (entry: HistoryEntry) => {
    const currentEntry = navStack[stackIdx];
    if (
      currentEntry &&
      currentEntry.page === entry.page &&
      currentEntry.mediaId === entry.mediaId &&
      currentEntry.mediaType === entry.mediaType &&
      currentEntry.seasonNumber === entry.seasonNumber &&
      currentEntry.episodeNumber === entry.episodeNumber &&
      currentEntry.partyCode === entry.partyCode
    ) {
      return;
    }
    const sliced = navStack.slice(0, stackIdx + 1);
    const next = [...sliced, entry];
    setNavStack(next);
    setStackIdx(next.length - 1);
    syncBrowserUrl(entry, 'push');
  };

  const navigatePage = (page: NavPage) => {
    if (page !== 'parties') setActiveParty(null);
    pushEntry({ page });
  };

  const openMediaDetails = (id: number, mediaType: MediaType) => {
    pushEntry({ page: 'details', mediaId: id, mediaType });
  };

  const openWatchPlayer = (
    id: number,
    mediaType: MediaType,
    seasonNumber?: number,
    episodeNumber?: number,
  ) => {
    pushEntry({
      page: 'watch',
      mediaId: id,
      mediaType,
      seasonNumber: mediaType === 'tv' ? Math.max(1, seasonNumber || 1) : undefined,
      episodeNumber: mediaType === 'tv' ? Math.max(1, episodeNumber || 1) : undefined,
    });
  };

  const handleBack = () => {
    if (stackIdx > 0) {
      const targetIdx = stackIdx - 1;
      setStackIdx(targetIdx);
      const targetEntry = navStack[targetIdx];
      if (targetEntry) syncBrowserUrl(targetEntry, 'replace');
    }
  };

  const handleForward = () => {
    if (stackIdx < navStack.length - 1) {
      const targetIdx = stackIdx + 1;
      setStackIdx(targetIdx);
      const targetEntry = navStack[targetIdx];
      if (targetEntry) syncBrowserUrl(targetEntry, 'replace');
    }
  };

  const handleOpenChatWithFriend = (friendUid: string) => {
    setActiveChatFriendUid(friendUid);
    navigatePage('messages');
  };

  useEffect(() => {
    if (current.page !== 'parties' || !current.partyCode || !user || !profile) return;
    if (activeParty?.id === current.partyCode) return;

    let cancelled = false;
    (async () => {
      const party = await fetchWatchPartyByInviteCode(current.partyCode!);
      if (cancelled || !party) return;
      if (party.status === 'active' && party.hostId !== user.uid) {
        await joinWatchParty(party.id, profile).catch(() => {});
      }
      if (!cancelled) {
        setActiveParty(party);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [current.page, current.partyCode, user, profile, activeParty?.id]);

  const handleOpenPartyRoom = (party: WatchPartyItem) => {
    setActiveParty(party);
    pushEntry({ page: 'parties', partyCode: party.id });
  };

  const handleSelectPartyFromLobby = (party: WatchPartyItem | null) => {
    setActiveParty(party);
    const nextCode = party ? party.id : undefined;
    setNavStack((prev) =>
      prev.map((item, idx) =>
        idx === stackIdx ? { ...item, page: 'parties', partyCode: nextCode } : item,
      ),
    );
    syncBrowserUrl(
      party ? { page: 'parties', partyCode: party.id } : { page: 'parties' },
      'replace',
    );
  };

  const handleOpenPartyById = async (partyId: string) => {
    const party = await fetchWatchPartyById(partyId);
    if (party) {
      setActiveParty(party);
      pushEntry({ page: 'parties', partyCode: party.id });
    } else {
      setActiveParty(null);
      pushEntry({ page: 'parties' });
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-gradient-to-br from-[#D9E4F4] via-[#E9EFF8] to-[#D4DFEF] dark:from-[#090A0F] dark:via-[#11131C] dark:to-[#180C10] sm:p-3 lg:p-5 flex justify-center overflow-x-hidden">
      {/* Subtle Ambient Glass Light Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 -left-24 w-[460px] h-[460px] rounded-full bg-[#E50914]/10 dark:bg-[#E50914]/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-32 -right-24 w-[500px] h-[500px] rounded-full bg-sky-400/18 dark:bg-indigo-500/12 blur-[130px]"
      />

      {/* Frosted Glass Application Shell */}
      <div className="relative z-10 w-full max-w-[1480px] min-h-screen sm:min-h-[calc(100vh-2.5rem)] sm:rounded-[30px] bg-white/80 dark:bg-[#101218]/74 shadow-[0_24px_64px_rgba(15,23,42,0.14)] dark:shadow-[0_24px_70px_rgba(0,0,0,0.65)] border border-white/75 dark:border-white/[0.08] overflow-x-clip flex">
        <Sidebar
          activePage={current.page}
          onNavigate={navigatePage}
          onOpenChallenges={() => setChallengesOpen(true)}
          onOpenAuth={() => setAuthModalOpen(true)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopBar
            canGoBack={stackIdx > 0}
            canGoForward={stackIdx < navStack.length - 1}
            onBack={handleBack}
            onForward={handleForward}
            onNavigate={navigatePage}
            onSelectMedia={openMediaDetails}
            onSelectPerson={(pid) => setPersonModalId(pid)}
            onOpenPartyById={handleOpenPartyById}
            onOpenChatWithFriend={handleOpenChatWithFriend}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenSearch={() => setSearchModalOpen(true)}
          />

          <main ref={mainRef} className="flex-1 overflow-y-auto cine-scroll px-4 sm:px-7 py-6">
            <motion.div
              key={`${current.page}_${current.mediaId || ''}_${current.mediaType || ''}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
                {current.page === 'browse' && (
                  <BrowsePage
                    onSelectMedia={openMediaDetails}
                    onWatchNow={openWatchPlayer}
                    onOpenPartyRoom={handleOpenPartyRoom}
                    onOpenCreateParty={(preset) =>
                      setCreatePartyState({ open: true, initialItem: preset?.item || null })
                    }
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'discover' && (
                  <DiscoverPage
                    onSelectMedia={openMediaDetails}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'movies' && (
                  <MoviesPage
                    onSelectMedia={openMediaDetails}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'nollywood' && <NollywoodPage />}
                {current.page === 'tv' && (
                  <TvShowsPage
                    onSelectMedia={openMediaDetails}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'watchlist' && (
                  <WatchlistPage
                    onSelectMedia={openMediaDetails}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'coming-soon' && (
                  <ComingSoonPage
                    onSelectMedia={openMediaDetails}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'friends' && (
                  <FriendsPage
                    onOpenChatWithFriend={handleOpenChatWithFriend}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'parties' && (
                  <WatchPartiesPage
                    activeParty={activeParty}
                    onSelectParty={handleSelectPartyFromLobby}
                    onOpenCreateParty={() => setCreatePartyState({ open: true, initialItem: null })}
                    onSelectMedia={openMediaDetails}
                    onWatchNow={openWatchPlayer}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'messages' && (
                  <MessagesPage
                    initialFriendUid={activeChatFriendUid}
                    onSelectMedia={openMediaDetails}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'profile' && (
                  <ProfilePage
                    onSelectMedia={openMediaDetails}
                    onOpenAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'settings' && (
                  <SettingsPage onOpenAuth={() => setAuthModalOpen(true)} />
                )}
                {current.page === 'details' && current.mediaId && (
                  <DetailsPage
                    tmdbId={current.mediaId}
                    mediaType={current.mediaType || 'movie'}
                    onSelectMedia={openMediaDetails}
                    onWatchNow={openWatchPlayer}
                    onSelectPerson={(pid) => setPersonModalId(pid)}
                    onCreatePartyForItem={(item) =>
                      setCreatePartyState({ open: true, initialItem: item })
                    }
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
                {current.page === 'watch' && (
                  <WatchPage
                    tmdbId={current.mediaId ?? 0}
                    mediaType={current.mediaType || 'movie'}
                    seasonNumber={current.seasonNumber}
                    episodeNumber={current.episodeNumber}
                    onChangeEpisode={(s, e) =>
                      openWatchPlayer(current.mediaId ?? 0, 'tv', s, e)
                    }
                    onBackToDetails={(id, mt) => openMediaDetails(id, mt)}
                    onBackToBrowse={() => navigatePage('browse')}
                    onRequireAuth={() => setAuthModalOpen(true)}
                  />
                )}
              </motion.div>

            <TmdbAttributionFooter />
          </main>
        </div>

        <FriendsRail
          onOpenCreateParty={() => setCreatePartyState({ open: true, initialItem: null })}
          onNavigate={navigatePage}
          onOpenChatWithFriend={handleOpenChatWithFriend}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      </div>

      {/* Christmas Snow Effect */}
      <SnowEffect />

      {/* Modals */}
      <AuthGateModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <SearchModal
        isOpen={searchModalOpen}
        onClose={() => setSearchModalOpen(false)}
        onSelectMedia={openMediaDetails}
        onNavigateDiscover={() => navigatePage('discover')}
      />
      <CreatePartyModal
        isOpen={createPartyState.open}
        initialItem={createPartyState.initialItem}
        onClose={() => setCreatePartyState({ open: false, initialItem: null })}
        onCreated={(createdParty) => {
          handleOpenPartyRoom(createdParty);
        }}
      />
      <ChallengesModal isOpen={challengesOpen} onClose={() => setChallengesOpen(false)} />
      <PersonModal
        personId={personModalId}
        onClose={() => setPersonModalId(null)}
        onSelectMedia={openMediaDetails}
      />
      <OfflineIndicator />

    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <CineVerseShell />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
