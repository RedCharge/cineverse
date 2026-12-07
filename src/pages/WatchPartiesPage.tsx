import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeft,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  Send,
  UserPlus,
  Users,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import {
  endWatchParty,
  fetchWatchPartyById,
  inviteFriendToParty,
  joinWatchParty,
  leaveWatchParty,
  sendPartyMessage,
  updatePartyPlayback,
} from '../services/cineverseDb';
import { getTmdbImageUrl } from '../services/tmdb';
import type {
  MediaType,
  PartyMemberItem,
  PartyMessageItem,
  WatchPartyItem,
} from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { IconParties } from '../components/CineIcons';

interface WatchPartiesPageProps {
  activeParty: WatchPartyItem | null;
  onSelectParty: (party: WatchPartyItem | null) => void;
  onOpenCreateParty: () => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onWatchNow?: (id: number, mediaType: MediaType) => void;
  onOpenAuth: () => void;
}

export function WatchPartiesPage({
  activeParty,
  onSelectParty,
  onOpenCreateParty,
  onSelectMedia,
  onWatchNow,
  onOpenAuth,
}: WatchPartiesPageProps) {
  const {
    user,
    profile,
    publicParties,
    myParties,
    notifications,
    friendships,
    friendProfiles,
  } = useAuth();
  const [liveParty, setLiveParty] = useState<WatchPartyItem | null>(activeParty);
  const [invitedParties, setInvitedParties] = useState<WatchPartyItem[]>([]);
  const [members, setMembers] = useState<PartyMemberItem[]>([]);
  const [messages, setMessages] = useState<PartyMessageItem[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [roomError, setRoomError] = useState('');
  const [roomFeedback, setRoomFeedback] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveParty(activeParty);
    setRoomError('');
    setRoomFeedback('');
  }, [activeParty]);

  // Fetch invited parties (including friends-only rooms) referenced by notifications
  useEffect(() => {
    if (!user) {
      setInvitedParties([]);
      return;
    }
    const inviteIds = Array.from(
      new Set(
        notifications
          .filter((n) => n.type === 'party_invite' && n.refId)
          .map((n) => n.refId),
      ),
    ).slice(0, 12);

    if (inviteIds.length === 0) {
      setInvitedParties([]);
      return;
    }

    let active = true;
    Promise.all(inviteIds.map((id) => fetchWatchPartyById(id)))
      .then((loaded) => {
        if (!active) return;
        setInvitedParties(
          loaded.filter((p): p is WatchPartyItem => Boolean(p && p.status === 'active')),
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, notifications]);

  const invitedIdSet = useMemo(() => new Set(invitedParties.map((p) => p.id)), [invitedParties]);

  const allParties = useMemo(() => {
    const map = new Map<string, WatchPartyItem>();
    myParties.forEach((p) => map.set(p.id, p));
    invitedParties.forEach((p) => map.set(p.id, p));
    publicParties.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [myParties, invitedParties, publicParties]);

  const acceptedFriends = useMemo(
    () =>
      friendships
        .filter((f) => f.status === 'accepted')
        .map((f) => friendProfiles[f.users.find((u) => u !== user?.uid) || ''])
        .filter(Boolean),
    [friendships, friendProfiles, user?.uid],
  );

  // Real-time listeners for active party room
  const activeId = liveParty?.id;
  useEffect(() => {
    if (!user || !activeId) {
      setMembers([]);
      setMessages([]);
      return;
    }

    const unsubParty = onSnapshot(
      doc(db, 'parties', activeId),
      (snap) => {
        if (snap.exists()) {
          setLiveParty({ id: snap.id, ...(snap.data() as Omit<WatchPartyItem, 'id'>) });
        }
      },
      (err) => {
        console.warn('Party room sync warning:', err);
        setRoomError('Unable to sync live party details right now.');
      },
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'parties', activeId, 'members'), limit(50)),
      (snap) => {
        setMembers(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartyMemberItem, 'id'>) })),
        );
      },
      (err) => {
        console.warn('Party members listener warning:', err);
      },
    );

    return () => {
      unsubParty();
      unsubMembers();
    };
  }, [user, activeId]);

  const isMember = Boolean(
    user && (members.some((m) => m.userId === user.uid) || liveParty?.hostId === user.uid),
  );

  // Attach group chat listener once membership is active
  useEffect(() => {
    if (!user || !activeId || !isMember) {
      setMessages([]);
      return;
    }
    const unsubMsgs = onSnapshot(
      query(
        collection(db, 'parties', activeId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(100),
      ),
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PartyMessageItem, 'id'>) })),
        );
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      },
      (err) => {
        console.warn('Party messages listener warning:', err);
        setRoomError('Unable to load party group chat.');
      },
    );
    return unsubMsgs;
  }, [user, activeId, isMember]);

  if (!user || !profile) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <IconParties className="w-6 h-6" active />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          CineVerse Watch Parties
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to join live watch party rooms, invite friends, and chat together.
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

  // Active Room View
  if (liveParty) {
    const isHost = liveParty.hostId === user.uid;
    const isEnded = liveParty.status === 'ended';

    const handleJoin = async () => {
      setRoomError('');
      setBusyAction(true);
      try {
        await joinWatchParty(liveParty.id, profile);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to join Watch Party.');
      } finally {
        setBusyAction(false);
      }
    };

    const handleLeave = async () => {
      setRoomError('');
      setBusyAction(true);
      try {
        await leaveWatchParty(liveParty.id, user.uid);
        onSelectParty(null);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to leave Watch Party.');
      } finally {
        setBusyAction(false);
      }
    };

    const handleEnd = async () => {
      setRoomError('');
      setBusyAction(true);
      try {
        await endWatchParty(liveParty.id);
        onSelectParty(null);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to end Watch Party.');
      } finally {
        setBusyAction(false);
      }
    };

    const handleSendChat = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatDraft.trim() || sendingChat) return;
      const text = chatDraft.trim();
      setRoomError('');
      setSendingChat(true);
      setChatDraft('');
      try {
        await sendPartyMessage(liveParty.id, profile, text);
      } catch (err) {
        setChatDraft(text);
        setRoomError(err instanceof Error ? err.message : 'Unable to send party message.');
      } finally {
        setSendingChat(false);
      }
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => onSelectParty(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#151924] dark:text-slate-400 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            All Watch Parties
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!isMember && !isEnded ? (
              <button
                disabled={busyAction}
                onClick={handleJoin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {busyAction ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Users className="w-3.5 h-3.5" />
                )}
                Join Room
              </button>
            ) : (
              !isEnded && (
                <>
                  <button
                    onClick={() => setInviteOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-card text-xs font-semibold text-[#151924] dark:text-white cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#E50914]" />
                    Invite Friends
                  </button>
                  {!isHost ? (
                    <button
                      disabled={busyAction}
                      onClick={handleLeave}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/80 dark:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#E50914] cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Leave Party
                    </button>
                  ) : (
                    <button
                      disabled={busyAction}
                      onClick={handleEnd}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/12 text-[#E50914] text-xs font-semibold hover:bg-red-500/20 cursor-pointer disabled:opacity-60"
                    >
                      End Party
                    </button>
                  )}
                </>
              )
            )}
          </div>
        </div>

        {isEnded && (
          <div className="p-4 rounded-2xl glass-card border-amber-500/30 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-amber-600 dark:text-amber-300">
              This Watch Party has ended.
            </p>
            <button
              onClick={() => onSelectParty(null)}
              className="px-3.5 py-1.5 rounded-xl bg-[#E50914] text-white text-xs font-semibold cursor-pointer"
            >
              Back to Lobby
            </button>
          </div>
        )}

        {roomError && (
          <div className="px-4 py-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-xs font-medium text-[#E50914] dark:text-red-400">
            {roomError}
          </div>
        )}

        {roomFeedback && (
          <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            {roomFeedback}
          </div>
        )}

        {inviteOpen && (
          <div className="p-4 rounded-2xl glass-card">
            <p className="text-xs font-semibold text-[#151924] dark:text-white mb-2.5">
              Invite a Friend to {liveParty.name}
            </p>
            {acceptedFriends.length === 0 ? (
              <p className="text-xs text-slate-500">
                Add friends first to send direct watch party invitations.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {acceptedFriends.map((fr) => {
                  const alreadySent = invitedUids.includes(fr.uid);
                  return (
                    <button
                      key={fr.uid}
                      disabled={alreadySent}
                      onClick={async () => {
                        setRoomError('');
                        try {
                          await inviteFriendToParty(profile, fr.uid, liveParty);
                          setInvitedUids((prev) => [...prev, fr.uid]);
                          setRoomFeedback(`Invitation sent to ${fr.username}`);
                          setTimeout(() => setRoomFeedback(''), 2500);
                        } catch (err) {
                          setRoomError(
                            err instanceof Error
                              ? err.message
                              : `Could not invite ${fr.username}.`,
                          );
                        }
                      }}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-white/10 hover:bg-[#E50914] hover:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <MediaImage
                        src={fr.avatarUrl}
                        alt={fr.username}
                        fallbackType="avatar"
                        className="w-5 h-5 rounded-full object-cover"
                      />
                      <span>{alreadySent ? `Invited ${fr.username}` : fr.username}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Shared Screening Area + Members */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-3xl overflow-hidden bg-[#121318] border border-white/12 shadow-xl">
              <div className="aspect-video w-full bg-black relative overflow-hidden">
                {liveParty.trailerKey && !liveParty.trailerKey.startsWith('demo_') ? (
                  <iframe
                    key={`${liveParty.trailerKey}_${liveParty.isPlaying ? 'play' : 'pause'}`}
                    title={`${liveParty.movieTitle} Watch Party Trailer`}
                    src={`https://www.youtube.com/embed/${liveParty.trailerKey}?autoplay=${
                      liveParty.isPlaying ? 1 : 0
                    }&start=${Math.round(liveParty.playbackSeconds || 0)}&rel=0`}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : liveParty.trailerKey?.startsWith('demo_') ? (
                  <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center">
                    <MediaImage
                      src={getTmdbImageUrl(liveParty.backdropPath || liveParty.posterPath, 'w1280')}
                      alt={liveParty.movieTitle}
                      className={`absolute inset-0 w-full h-full object-cover transition-transform duration-1000 ${
                        liveParty.isPlaying ? 'scale-105 opacity-75' : 'scale-100 opacity-50'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/40" />
                    <div className="relative z-10 max-w-md">
                      <span className="inline-block px-3 py-1 rounded-full bg-black/55 border border-white/15 text-[11px] font-mono text-white/85 mb-3">
                        {liveParty.isPlaying ? 'Preview Screening Active' : 'Screening Paused'}
                      </span>
                      <p className="font-display text-xl font-bold text-white">{liveParty.movieTitle}</p>
                      <p className="text-xs text-white/75 mt-1">
                        Room synced with {members.length} {members.length === 1 ? 'member' : 'members'}.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center">
                    <MediaImage
                      src={getTmdbImageUrl(liveParty.backdropPath || liveParty.posterPath, 'w780')}
                      alt={liveParty.movieTitle}
                      className="absolute inset-0 w-full h-full object-cover opacity-35"
                    />
                    <div className="relative z-10 max-w-md">
                      <Youtube className="w-10 h-10 text-[#E50914] mx-auto mb-2" />
                      <p className="text-sm font-bold text-white">{liveParty.movieTitle}</p>
                      <p className="text-xs text-white/75 mt-1">
                        No trailer video was attached to this room. Launch full playback or open details below.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectMedia(liveParty.tmdbId, liveParty.mediaType)}
                    className="shrink-0 cursor-pointer"
                    aria-label={`View ${liveParty.movieTitle}`}
                  >
                    <MediaImage
                      src={getTmdbImageUrl(liveParty.posterPath, 'w185')}
                      alt={liveParty.movieTitle}
                      className="w-11 h-16 rounded-xl object-cover"
                    />
                  </button>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold truncate">{liveParty.name}</h2>
                    <button
                      onClick={() => onSelectMedia(liveParty.tmdbId, liveParty.mediaType)}
                      className="text-xs text-[#E50914] hover:underline font-medium cursor-pointer"
                    >
                      {liveParty.movieTitle} · View Title Details
                    </button>
                    <p className="text-[11px] text-white/60 mt-0.5 truncate">{liveParty.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onWatchNow && (
                    <button
                      onClick={() => onWatchNow(liveParty.tmdbId, liveParty.mediaType)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Watch Full Title
                    </button>
                  )}
                  {liveParty.trailerKey && (
                    <>
                      <span className="text-[11px] font-mono text-white/70">
                        {liveParty.isPlaying ? 'Playing' : 'Paused'}
                      </span>
                      {isHost && !isEnded && (
                        <button
                          onClick={async () => {
                            try {
                              await updatePartyPlayback(
                                liveParty.id,
                                !liveParty.isPlaying,
                                liveParty.playbackSeconds || 0,
                              );
                            } catch (err) {
                              setRoomError(
                                err instanceof Error ? err.message : 'Unable to sync playback.',
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-xs font-semibold text-white cursor-pointer"
                        >
                          {liveParty.isPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              Pause Sync
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              Play Sync
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Party Participants */}
            <div className="rounded-3xl glass-card p-5">
              <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white mb-3">
                Participants ({members.length})
              </h3>
              <div className="flex flex-wrap gap-3">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10"
                  >
                    <MediaImage
                      src={m.avatarUrl}
                      alt={m.username}
                      fallbackType="avatar"
                      className="w-7 h-7 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#151924] dark:text-white">
                        {m.username}
                      </p>
                      <p className="text-[10px] text-slate-500 capitalize">{m.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Real-Time Group Chat */}
          <div className="rounded-3xl glass-panel flex flex-col h-[500px] overflow-hidden">
            <div className="p-4 border-b border-slate-200/60 dark:border-white/[0.08]">
              <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white">
                Party Group Chat
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Real-time room messages
              </p>
            </div>

            {!isMember ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Join this Watch Party room to participate in live group chat.
                </p>
                <button
                  disabled={busyAction || isEnded}
                  onClick={handleJoin}
                  className="px-4 py-2 rounded-xl bg-[#E50914] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busyAction ? 'Joining...' : 'Join Room'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto cine-scroll p-4 space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-center text-xs text-slate-400 py-8">
                      No messages yet. Say hello to the room!
                    </p>
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className="flex items-start gap-2.5">
                        <MediaImage
                          src={msg.senderAvatar}
                          alt={msg.senderName}
                          fallbackType="avatar"
                          className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            {msg.senderName}
                          </p>
                          <p className="text-xs sm:text-sm text-[#151924] dark:text-white break-words">
                            {msg.text}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={endRef} />
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 border-t border-slate-200/60 dark:border-white/[0.08] flex items-center gap-2"
                >
                  <input
                    type="text"
                    maxLength={1000}
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Send a reaction or message..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-xs sm:text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="w-10 h-10 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60"
                    aria-label="Send message"
                  >
                    {sendingChat ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Watch Parties Lobby
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
            <IconParties className="w-5 h-5" active />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
              Watch Parties
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create rooms, invite friends, and chat live around shared titles
            </p>
          </div>
        </div>

        <button
          onClick={onOpenCreateParty}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold self-start cursor-pointer shadow-lg shadow-[#E50914]/25"
        >
          <Plus className="w-4 h-4" />
          Create Watch Party
        </button>
      </div>

      {allParties.length === 0 ? (
        <div className="rounded-3xl glass-panel p-10 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-4">
            No active watch parties right now. Launch a room and invite your friends!
          </p>
          <button
            onClick={onOpenCreateParty}
            className="px-5 py-2.5 rounded-xl bg-[#E50914] text-white text-xs font-semibold cursor-pointer"
          >
            Host First Party
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {allParties.map((party) => {
            const isInvited = invitedIdSet.has(party.id);
            return (
              <div
                key={party.id}
                onClick={() => onSelectParty(party)}
                className="group rounded-3xl glass-card overflow-hidden hover:border-[#E50914]/50 transition-all cursor-pointer"
              >
                <div className="relative h-36 bg-slate-900">
                  <MediaImage
                    src={getTmdbImageUrl(party.backdropPath || party.posterPath, 'w500')}
                    alt={party.movieTitle}
                    className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  {isInvited && (
                    <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#E50914] text-white text-[10px] font-semibold">
                      Invited
                    </span>
                  )}
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold truncate">{party.name}</p>
                      <p className="text-xs text-white/75 truncate">{party.movieTitle}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-mono tabular-nums shrink-0">
                      <Users className="w-3 h-3 text-[#E50914]" />
                      {party.memberCount || 1}
                    </span>
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Hosted by {party.hostName} · {party.description}
                  </p>
                  <span className="text-xs font-semibold text-[#E50914] shrink-0">
                    Enter →
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
