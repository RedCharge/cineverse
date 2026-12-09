import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ArrowLeft, Loader2, Send, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import {
  fetchUserProfilesByIds,
  getDeterministicPairId,
  sendDirectMessage,
} from '../services/cineverseDb';
import { getMediaTitle, getTmdbImageUrl, resolveMediaType, tmdbService } from '../services/tmdb';
import type { DirectMessageItem, MediaType, TmdbMediaItem, UserProfile } from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { IconMessages, IconMovies, IconSearchGlass } from '../components/CineIcons';

interface MessagesPageProps {
  initialFriendUid?: string | null;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onOpenAuth: () => void;
}

export function MessagesPage({
  initialFriendUid,
  onSelectMedia,
  onOpenAuth,
}: MessagesPageProps) {
  const { user, authReady, profile, friendships, friendProfiles, conversations } = useAuth();
  const [selectedUid, setSelectedUid] = useState<string | null>(initialFriendUid || null);
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(Boolean(initialFriendUid));
  const [fallbackProfiles, setFallbackProfiles] = useState<Record<string, UserProfile>>({});
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const [sharePickerOpen, setSharePickerOpen] = useState(false);
  const [movieSearch, setMovieSearch] = useState('');
  const [movieResults, setMovieResults] = useState<TmdbMediaItem[]>([]);
  const [attachedMedia, setAttachedMedia] = useState<TmdbMediaItem | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialFriendUid) {
      setSelectedUid(initialFriendUid);
      setMobileShowThread(true);
    }
  }, [initialFriendUid]);

  // Combine conversation partners + accepted friends
  const contactUids = useMemo(() => {
    if (!user) return [];
    const set = new Set<string>();
    conversations.forEach((c) => {
      const other = c.participants.find((p) => p !== user.uid);
      if (other) set.add(other);
    });
    friendships
      .filter((f) => f.status === 'accepted')
      .forEach((f) => {
        const other = f.users.find((u) => u !== user.uid);
        if (other) set.add(other);
      });
    if (selectedUid && selectedUid !== user.uid) set.add(selectedUid);
    return Array.from(set);
  }, [conversations, friendships, user, selectedUid]);

  // Load any missing partner profiles cleanly
  useEffect(() => {
    if (!user || contactUids.length === 0) return;
    const missing = contactUids.filter((uid) => !friendProfiles[uid] && !fallbackProfiles[uid]);
    if (missing.length === 0) return;
    let active = true;
    fetchUserProfilesByIds(missing)
      .then((loaded) => {
        if (active && Object.keys(loaded).length > 0) {
          setFallbackProfiles((prev) => ({ ...prev, ...loaded }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, contactUids, friendProfiles, fallbackProfiles]);

  useEffect(() => {
    if (!selectedUid && contactUids.length > 0) {
      setSelectedUid(contactUids[0]);
    }
  }, [contactUids, selectedUid]);

  // Real-time messages listener for selected conversation
  useEffect(() => {
    if (!user || !selectedUid) {
      setMessages([]);
      return;
    }
    const convId = getDeterministicPairId(user.uid, selectedUid);
    const hasConvDoc = conversations.some((c) => c.id === convId);
    if (!hasConvDoc) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'conversations', convId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectMessageItem, 'id'>) })),
        );
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => {
        console.warn('Direct messages listener warning:', err);
        setSendError('Unable to load conversation messages.');
      },
    );
    return unsub;
  }, [user, selectedUid, conversations]);

  useEffect(() => {
    if (!movieSearch.trim()) {
      setMovieResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await tmdbService.searchMulti(movieSearch.trim());
        setMovieResults(
          res.results.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').slice(0, 6),
        );
      } catch {
        setMovieResults([]);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [movieSearch]);

  if (!authReady || (user && !profile)) {
    return (
      <div className="rounded-3xl frosted-veil h-[calc(100vh-195px)] min-h-[460px]" />
    );
  }

  if (!user || !profile) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <IconMessages className="w-6 h-6" active />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          Direct Messages
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to chat in real time and share movies or TV shows with friends.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUid || (!draft.trim() && !attachedMedia) || sending) return;
    const prevDraft = draft;
    const prevAttached = attachedMedia;
    setSendError('');
    setSending(true);
    try {
      await sendDirectMessage(
        profile,
        selectedUid,
        draft.trim(),
        attachedMedia
          ? {
              tmdbId: attachedMedia.id,
              mediaType: resolveMediaType(attachedMedia),
              title: getMediaTitle(attachedMedia),
              posterPath: attachedMedia.poster_path || '',
            }
          : undefined,
      );
      setDraft('');
      setAttachedMedia(null);
      setSharePickerOpen(false);
    } catch (err) {
      setDraft(prevDraft);
      setAttachedMedia(prevAttached);
      setSendError(
        err instanceof Error ? err.message : 'Unable to send message. Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const resolvePartner = (uid: string | null) =>
    uid ? friendProfiles[uid] || fallbackProfiles[uid] || null : null;

  const activePartner = resolvePartner(selectedUid);

  return (
    <div className="rounded-3xl glass-panel overflow-hidden grid grid-cols-1 md:grid-cols-3 h-[calc(100vh-195px)] min-h-[460px]">
      {/* Contacts List */}
      <div
        className={`${
          mobileShowThread ? 'hidden md:flex' : 'flex'
        } border-b md:border-b-0 md:border-r border-slate-200/70 dark:border-white/[0.08] flex-col min-h-0`}
      >
        <div className="p-4 border-b border-slate-200/70 dark:border-white/[0.08]">
          <h1 className="font-display text-lg font-bold text-[#151924] dark:text-white">
            Messages
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time private chat &amp; movie sharing
          </p>
        </div>

        <div className="flex-1 overflow-y-auto cine-scroll divide-y divide-slate-200/50 dark:divide-white/[0.05]">
          {contactUids.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Add friends from the Friends page to start a conversation.
            </div>
          ) : (
            contactUids.map((cid) => {
              const partner = resolvePartner(cid);
              const conv = conversations.find((c) => c.participants.includes(cid));
              const isSelected = selectedUid === cid;
              return (
                <button
                  key={cid}
                  onClick={() => {
                    setSelectedUid(cid);
                    setMobileShowThread(true);
                    setSendError('');
                  }}
                  className={`w-full flex items-center gap-3 p-3.5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#E50914]/10 dark:bg-white/[0.08]'
                      : 'hover:bg-white/50 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="relative shrink-0">
                    <MediaImage
                      src={partner?.avatarUrl}
                      alt={partner?.username || 'Friend'}
                      fallbackType="avatar"
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    {partner?.isOnline && (
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1B1D24]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                      {partner?.username || 'RedCharger Friend'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {conv?.lastMessage || 'Start chatting...'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Chat Thread */}
      <div
        className={`${
          mobileShowThread ? 'flex' : 'hidden md:flex'
        } md:col-span-2 flex-col h-full min-h-0`}
      >
        {selectedUid ? (
          <>
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileShowThread(false)}
                className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-500 hover:bg-slate-100/70 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Back to contacts"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <MediaImage
                src={activePartner?.avatarUrl}
                alt={activePartner?.username || 'User'}
                fallbackType="avatar"
                className="w-9 h-9 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#151924] dark:text-white truncate">
                  {activePartner?.username || 'Conversation'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activePartner?.isOnline ? 'Online now' : 'Offline'}
                </p>
              </div>
            </div>

            {sendError && (
              <div className="mx-4 mt-3 px-3.5 py-2 rounded-xl bg-red-500/12 border border-red-500/25 text-xs text-[#E50914] dark:text-red-400">
                {sendError}
              </div>
            )}

            <div className="flex-1 overflow-y-auto cine-scroll p-4 sm:p-5 space-y-3">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">
                  Send a message or share a movie recommendation to begin!
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === user.uid;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm ${
                          isMine
                            ? 'bg-[#E50914] text-white shadow-sm'
                            : 'bg-white/80 dark:bg-white/[0.09] text-[#151924] dark:text-white border border-white/60 dark:border-white/10'
                        }`}
                      >
                        <p className="break-words">{m.text}</p>
                        {m.sharedTmdbId > 0 && (
                          <button
                            onClick={() =>
                              onSelectMedia(
                                m.sharedTmdbId,
                                m.sharedMediaType === 'tv' ? 'tv' : 'movie',
                              )
                            }
                            className="mt-2.5 flex items-center gap-2.5 p-2 rounded-xl bg-black/20 hover:bg-black/30 text-left w-full transition-colors cursor-pointer"
                          >
                            <MediaImage
                              src={getTmdbImageUrl(m.sharedPosterPath, 'w185')}
                              alt={m.sharedTitle}
                              className="w-9 h-12 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">{m.sharedTitle}</p>
                              <p className="text-[10px] opacity-80 uppercase">
                                View {m.sharedMediaType}
                              </p>
                            </div>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Movie Share Picker */}
            {sharePickerOpen && (
              <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/10 bg-white/50 dark:bg-[#141519]/80 backdrop-blur-md">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#151924] dark:text-white">
                    Share a Movie or TV Show
                  </span>
                  <button
                    onClick={() => setSharePickerOpen(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative mb-2">
                  <IconSearchGlass className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={movieSearch}
                    onChange={(e) => setMovieSearch(e.target.value)}
                    placeholder="Search title to attach..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/80 dark:bg-[#1B1D24] border border-slate-200 dark:border-white/10 text-xs text-[#151924] dark:text-white focus:outline-none"
                  />
                </div>
                {movieResults.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {movieResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setAttachedMedia(item);
                          setSharePickerOpen(false);
                          setMovieSearch('');
                        }}
                        className="w-28 shrink-0 p-1.5 rounded-xl glass-card text-left hover:border-[#E50914] cursor-pointer"
                      >
                        <MediaImage
                          src={getTmdbImageUrl(item.poster_path, 'w185')}
                          alt={getMediaTitle(item)}
                          className="w-full aspect-[2/3] rounded-lg object-cover mb-1"
                        />
                        <p className="text-[11px] font-semibold truncate text-[#151924] dark:text-white">
                          {getMediaTitle(item)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Message Input */}
            <form
              onSubmit={handleSend}
              className="p-3.5 border-t border-slate-200/70 dark:border-white/[0.08] space-y-2"
            >
              {attachedMedia && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-red-500/10 text-xs text-[#E50914]">
                  <span className="font-semibold truncate">
                    Attached: {getMediaTitle(attachedMedia)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedMedia(null)}
                    className="ml-2 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSharePickerOpen((s) => !s)}
                  title="Attach movie or show"
                  className="w-10 h-10 rounded-xl bg-white/70 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/12 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <IconMovies className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  maxLength={1000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message..."
                  className="flex-1 h-10 px-4 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="h-10 px-4 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {sending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Send
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-sm text-slate-400">
            Select a friend on the left to start chatting.
          </div>
        )}
      </div>
    </div>
  );
}
