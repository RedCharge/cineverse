import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Film,
  Link2,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Send,
  Share2,
  ShieldCheck,
  Ticket,
  Timer,
  UserPlus,
  Users,
  Youtube,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../services/firebase';
import {
  endWatchParty,
  fetchWatchPartyById,
  fetchWatchPartyByInviteCode,
  formatPartyInviteCode,
  inviteFriendToParty,
  joinWatchParty,
  leaveWatchParty,
  sendPartyMessage,
  updatePartyPlayback,
} from '../services/cineverseDb';
import { getTmdbImageUrl } from '../services/tmdb';
import {
  buildServerEmbedUrl,
  getProviderSecurityProfile,
  parseVidFastMessage,
  STREAM_SERVERS,
  type StreamServerId,
} from '../services/videoProviders';
import type {
  MediaType,
  PartyMemberItem,
  PartyMessageItem,
  WatchPartyItem,
} from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { ProtectedVideoPlayer } from '../components/ProtectedVideoPlayer';
import { IconParties } from '../components/CineIcons';

interface WatchPartiesPageProps {
  activeParty: WatchPartyItem | null;
  onSelectParty: (party: WatchPartyItem | null) => void;
  onOpenCreateParty: () => void;
  onSelectMedia: (id: number, mediaType: MediaType) => void;
  onWatchNow?: (id: number, mediaType: MediaType) => void;
  onOpenAuth: () => void;
}

const PARTY_REACTIONS = ['🔥', '😂', '😱', '❤️', '🍿', '👏', '😭', '🤯'];
const SYNC_PROMPTS = ['🍿 Ready!', '🎬 3.. 2.. 1.. Play!', '⏸️ Hold on a sec'];

function isEmojiOnlyBurst(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > 12) return false;
  return /^[\p{Emoji}\p{Emoji_Presentation}\s\u200d\ufe0f]+$/u.test(trimmed);
}

function formatMessageTime(ts: unknown): string {
  if (!ts || typeof ts !== 'object') return '';
  const seconds = (ts as { seconds?: number }).seconds;
  if (!seconds) return '';
  try {
    return new Date(seconds * 1000).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getTimestampMs(ts: unknown): number | null {
  if (!ts || typeof ts !== 'object') return null;
  const maybe = ts as { toMillis?: () => number; seconds?: number };
  if (typeof maybe.toMillis === 'function') {
    return maybe.toMillis();
  }
  if (typeof maybe.seconds === 'number') {
    return maybe.seconds * 1000;
  }
  return null;
}

function formatPlaybackClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
}

function parseClockInput(raw: string): number | null {
  const clean = raw.trim();
  if (!clean) return null;
  if (/^\d+$/.test(clean)) {
    const val = Number(clean);
    return Number.isFinite(val) && val >= 0 && val <= 86400 ? val : null;
  }
  const parts = clean.split(':').map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p))) return null;
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (secs >= 60) return null;
    const total = mins * 60 + secs;
    return total <= 86400 ? total : null;
  }
  if (parts.length === 3) {
    const hrs = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if (mins >= 60 || secs >= 60) return null;
    const total = hrs * 3600 + mins * 60 + secs;
    return total <= 86400 ? total : null;
  }
  return null;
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
    authReady,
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

  // Invite Code joining in lobby
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [joinCodeError, setJoinCodeError] = useState('');

  // Copy states inside room
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Full movie / episode screening inside the Watch Party room
  const [watchMode, setWatchMode] = useState<'movie' | 'trailer'>('movie');
  const [activeServer, setActiveServer] = useState<StreamServerId>('vidfast');
  const [partyRetryNonce, setPartyRetryNonce] = useState(0);
  const [partySeason, setPartySeason] = useState(1);
  const [partyEpisode, setPartyEpisode] = useState(1);

  // Live party clock & late-joiner sync tracking
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [localPlayerSeconds, setLocalPlayerSeconds] = useState<number | null>(null);
  const [trailerSyncNonce, setTrailerSyncNonce] = useState(0);
  const [editingSyncTime, setEditingSyncTime] = useState(false);
  const [syncInput, setSyncInput] = useState('');
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const lastAutoSyncRef = useRef<{ sentAt: number; seconds: number; isPlaying: boolean }>({
    sentAt: 0,
    seconds: 0,
    isPlaying: false,
  });

  // Floating emoji celebration burst
  const [floatingBurst, setFloatingBurst] = useState<{ id: number; emoji: string } | null>(null);
  const lastSeenMsgIdRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLiveParty(activeParty);
    setRoomError('');
    setRoomFeedback('');
    setWatchMode('movie');
    setActiveServer('vidfast');
    setPartySeason(1);
    setPartyEpisode(1);
    setLocalPlayerSeconds(null);
    setTrailerSyncNonce(0);
    setEditingSyncTime(false);
    setCountdownValue(null);
    lastSeenMsgIdRef.current = null;
  }, [activeParty]);

  // Fetch invited parties referenced by notifications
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
        const loaded = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PartyMessageItem, 'id'>),
        }));
        setMessages(loaded);

        const newest = loaded[loaded.length - 1];
        if (newest && lastSeenMsgIdRef.current && newest.id !== lastSeenMsgIdRef.current) {
          if (isEmojiOnlyBurst(newest.text)) {
            setFloatingBurst({ id: Date.now(), emoji: newest.text.trim() });
          }
        }
        if (newest) {
          lastSeenMsgIdRef.current = newest.id;
        }

        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
      },
      (err) => {
        console.warn('Party messages listener warning:', err);
        setRoomError('Unable to load party group chat.');
      },
    );
    return unsubMsgs;
  }, [user, activeId, isMember]);

  useEffect(() => {
    if (!floatingBurst) return;
    const t = window.setTimeout(() => setFloatingBurst(null), 1600);
    return () => window.clearTimeout(t);
  }, [floatingBurst]);

  // Tick the live room clock every second while the party is playing
  useEffect(() => {
    if (!liveParty || liveParty.status !== 'active' || !liveParty.isPlaying) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [liveParty?.id, liveParty?.status, liveParty?.isPlaying]);

  const liveRoomSeconds = useMemo(() => {
    if (!liveParty) return 0;
    const base = Math.max(0, Number(liveParty.playbackSeconds) || 0);
    if (!liveParty.isPlaying) return Math.round(base);
    const updatedMs = getTimestampMs(liveParty.playbackUpdatedAt);
    if (!updatedMs) return Math.round(base);
    const elapsed = Math.max(0, Math.floor((nowMs - updatedMs) / 1000));
    return Math.min(86400, Math.round(base + elapsed));
  }, [liveParty, nowMs]);

  // Listen for player postMessage telemetry (VidFast / VidEasy) to sync host clock & measure guest lag
  useEffect(() => {
    if (!user || !liveParty || !isMember || liveParty.status !== 'active') return;
    const isHostUser = liveParty.hostId === user.uid;

    const handlePlayerMessage = (event: MessageEvent) => {
      const telemetry = parseVidFastMessage(event);
      if (!telemetry) return;

      if (typeof telemetry.currentTimeSeconds === 'number') {
        setLocalPlayerSeconds(Math.round(telemetry.currentTimeSeconds));
      }

      if (!isHostUser || watchMode !== 'movie') return;

      const evt = (telemetry.eventName || '').toLowerCase();
      const nextPlaying =
        evt.includes('pause') || evt.includes('ended')
          ? false
          : evt.includes('play')
          ? true
          : liveParty.isPlaying;

      const nextSeconds =
        typeof telemetry.currentTimeSeconds === 'number'
          ? Math.max(0, Math.min(86400, Math.round(telemetry.currentTimeSeconds)))
          : liveRoomSeconds;

      const now = Date.now();
      const prev = lastAutoSyncRef.current;
      const playStateChanged = nextPlaying !== prev.isPlaying;
      const jumpedSignificantly = Math.abs(nextSeconds - prev.seconds) >= 12;
      const elapsedEnough = now - prev.sentAt >= 10000;

      if (playStateChanged || jumpedSignificantly || elapsedEnough) {
        lastAutoSyncRef.current = {
          sentAt: now,
          seconds: nextSeconds,
          isPlaying: nextPlaying,
        };
        updatePartyPlayback(liveParty.id, nextPlaying, nextSeconds).catch(() => {});
      }
    };

    window.addEventListener('message', handlePlayerMessage);
    return () => window.removeEventListener('message', handlePlayerMessage);
  }, [user, liveParty, isMember, watchMode, liveRoomSeconds]);

  const partyEmbed = useMemo(() => {
    if (!liveParty) return null;
    return buildServerEmbedUrl(activeServer, {
      mediaType: liveParty.mediaType,
      tmdbId: liveParty.tmdbId,
      seasonNumber: liveParty.mediaType === 'tv' ? partySeason : undefined,
      episodeNumber: liveParty.mediaType === 'tv' ? partyEpisode : undefined,
    });
  }, [liveParty, activeServer, partySeason, partyEpisode]);

  if (!authReady || (user && !profile)) {
    return (
      <div className="space-y-6">
        <div className="h-12 w-60 rounded-2xl frosted-veil" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-52 rounded-3xl frosted-veil" />
          ))}
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <IconParties className="w-6 h-6" active />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          RedCharger Watch Parties
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to create movie rooms, share invite codes with friends, and chat live together.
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
    const formattedInviteCode = formatPartyInviteCode(liveParty.id);
    const inviteShareUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/?page=parties&party=${liveParty.id}`
        : '';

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

    const sendChatText = async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sendingChat) return;
      setRoomError('');
      setSendingChat(true);
      try {
        await sendPartyMessage(liveParty.id, profile, text);
      } catch (err) {
        setRoomError(err instanceof Error ? err.message : 'Unable to send party message.');
      } finally {
        setSendingChat(false);
      }
    };

    const handleSendChat = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!chatDraft.trim() || sendingChat) return;
      const text = chatDraft.trim();
      setChatDraft('');
      await sendChatText(text);
    };

    const handleCopyCode = async () => {
      try {
        await navigator.clipboard.writeText(formattedInviteCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      } catch {
        setRoomFeedback(`Invite code: ${formattedInviteCode}`);
      }
    };

    const handleCopyLink = async () => {
      if (!inviteShareUrl) return;
      try {
        await navigator.clipboard.writeText(inviteShareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        setRoomFeedback(inviteShareUrl);
      }
    };

    const handleNativeShare = async () => {
      if (typeof navigator === 'undefined' || !navigator.share) {
        handleCopyLink();
        return;
      }
      try {
        await navigator.share({
          title: `Join ${liveParty.name} on RedCharger`,
          text: `Watch ${liveParty.movieTitle} with me! Use invite code: ${formattedInviteCode}`,
          url: inviteShareUrl,
        });
      } catch {
        // user canceled share sheet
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

        {/* Shareable Invite Code Bar */}
        {!isEnded && (
          <div className="rounded-2xl glass-card p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center shrink-0">
                <Ticket className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Party Invite Code — Share with friends to watch &amp; chat together
                </p>
                <p className="font-mono text-sm sm:text-base font-bold tracking-wider text-[#151924] dark:text-white select-all truncate">
                  {formattedInviteCode}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Code Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link Copied' : 'Copy Link'}
              </button>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/80 dark:bg-white/10 hover:bg-slate-200/80 dark:hover:bg-white/15 text-xs font-semibold text-[#151924] dark:text-white transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
              )}
            </div>
          </div>
        )}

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
              Send Direct Notification to a Friend
            </p>
            {acceptedFriends.length === 0 ? (
              <p className="text-xs text-slate-500">
                No friends added yet — share the invite code {formattedInviteCode} above with anyone!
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
          {/* Left: Shared Movie Screening Area + Members */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-3xl overflow-hidden bg-[#121318] border border-white/12 shadow-xl">
              <div className="aspect-video w-full bg-black relative overflow-hidden">
                {watchMode === 'movie' && partyEmbed?.ok ? (
                  <ProtectedVideoPlayer
                    server={activeServer}
                    embedUrl={partyEmbed.embedUrl}
                    title={`${liveParty.movieTitle} Watch Party Player`}
                    subtitleLabel={
                      liveParty.mediaType === 'tv'
                        ? `TMDB #${liveParty.tmdbId} · S${partySeason} E${partyEpisode}`
                        : `TMDB #${liveParty.tmdbId}`
                    }
                    retryNonce={partyRetryNonce}
                    hasTrailer={Boolean(liveParty.trailerKey && !liveParty.trailerKey.startsWith('demo_'))}
                    onSwitchServer={(nextSrv) => {
                      setActiveServer(nextSrv);
                      setPartyRetryNonce((n) => n + 1);
                    }}
                    onOpenTrailer={() => setWatchMode('trailer')}
                    onReload={() => setPartyRetryNonce((n) => n + 1)}
                  />
                ) : liveParty.trailerKey && !liveParty.trailerKey.startsWith('demo_') ? (
                  <iframe
                    key={`${liveParty.trailerKey}_${liveParty.isPlaying ? 'play' : 'pause'}_${trailerSyncNonce}`}
                    title={`${liveParty.movieTitle} Watch Party Trailer`}
                    src={`https://www.youtube.com/embed/${liveParty.trailerKey}?autoplay=${
                      liveParty.isPlaying ? 1 : 0
                    }&start=${liveRoomSeconds}&rel=0`}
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
                        Switch to Full Movie above or open full theater view below.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Screening Mode & Controls */}
              <div className="px-4 sm:px-5 py-3 bg-[#0D0E12] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5 text-white">
                <div className="inline-flex items-center p-0.5 rounded-xl bg-white/10">
                  <button
                    type="button"
                    onClick={() => setWatchMode('movie')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      watchMode === 'movie'
                        ? 'bg-[#E50914] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    {liveParty.mediaType === 'tv' ? 'Full Episode' : 'Full Movie'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWatchMode('trailer')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      watchMode === 'trailer'
                        ? 'bg-[#E50914] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Youtube className="w-3.5 h-3.5" />
                    Trailer Sync
                  </button>
                </div>

                {watchMode === 'movie' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {liveParty.mediaType === 'tv' && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-mono">
                        <label className="text-slate-400">S</label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={partySeason}
                          onChange={(e) => setPartySeason(Math.max(1, Number(e.target.value) || 1))}
                          className="w-12 h-7 px-1.5 rounded-lg bg-white/10 text-white text-center focus:outline-none focus:ring-1 focus:ring-[#E50914]"
                        />
                        <label className="text-slate-400">E</label>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          value={partyEpisode}
                          onChange={(e) => setPartyEpisode(Math.max(1, Number(e.target.value) || 1))}
                          className="w-12 h-7 px-1.5 rounded-lg bg-white/10 text-white text-center focus:outline-none focus:ring-1 focus:ring-[#E50914]"
                        />
                      </div>
                    )}

                    {(() => {
                      const sec = getProviderSecurityProfile(activeServer);
                      return (
                        <span
                          title={sec.tradeOffNote}
                          className={`hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-medium ${
                            sec.sandbox
                              ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-300'
                              : 'bg-amber-500/12 border-amber-500/25 text-amber-300'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          {sec.sandbox ? 'Sandboxed' : 'Standard'}
                        </span>
                      );
                    })()}

                    <div className="inline-flex items-center p-0.5 rounded-xl bg-white/10">
                      {STREAM_SERVERS.map((srv) => (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            setActiveServer(srv.id);
                            setPartyRetryNonce((n) => n + 1);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            activeServer === srv.id
                              ? 'bg-[#E50914] text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {srv.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setPartyRetryNonce((n) => n + 1)}
                      title="Reload video player"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Reload</span>
                    </button>
                  </div>
                ) : (
                  !isMember ? null : (
                    <button
                      type="button"
                      onClick={() => setTrailerSyncNonce((n) => n + 1)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Resync to {formatPlaybackClock(liveRoomSeconds)}
                    </button>
                  )
                )}
              </div>

              {/* Live Party Clock & Late-Joiner Sync Strip */}
              {!isEnded && (
                <div className="px-4 sm:px-5 py-2.5 bg-[#151720] border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2.5 text-white">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold ${
                        liveParty.isPlaying
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25'
                          : 'bg-white/10 text-slate-300 border border-white/10'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          liveParty.isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'
                        }`}
                      />
                      {liveParty.isPlaying ? 'HOST LIVE' : 'PAUSED'} · {formatPlaybackClock(liveRoomSeconds)}
                    </span>

                    {countdownValue !== null && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E50914] text-white text-[11px] font-bold animate-pulse">
                        <Timer className="w-3.5 h-3.5" />
                        Press Play in {countdownValue}...
                      </span>
                    )}

                    {!isHost && (
                      <span className="text-[11px] text-slate-300 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#E50914] shrink-0" />
                        {watchMode === 'trailer' ? (
                          <span>Joined late? Trailer auto-jumps to host time.</span>
                        ) : localPlayerSeconds !== null ? (
                          Math.abs(liveRoomSeconds - localPlayerSeconds) <= 5 ? (
                            <span className="text-emerald-300 font-medium">
                              In sync with host
                            </span>
                          ) : (
                            <span>
                              Your player: <strong className="font-mono">{formatPlaybackClock(localPlayerSeconds)}</strong>
                              {' · '}
                              Seek to <strong className="font-mono text-white">{formatPlaybackClock(liveRoomSeconds)}</strong>
                            </span>
                          )
                        ) : (
                          <span>
                            Joined late? Seek your player bar to{' '}
                            <strong className="font-mono text-white">{formatPlaybackClock(liveRoomSeconds)}</strong>
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Host-only shared clock controls */}
                  {isHost && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await updatePartyPlayback(
                              liveParty.id,
                              !liveParty.isPlaying,
                              liveRoomSeconds,
                            );
                          } catch (err) {
                            setRoomError(
                              err instanceof Error ? err.message : 'Unable to update party clock.',
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#E50914] hover:bg-[#c80812] text-[11px] font-semibold text-white cursor-pointer"
                      >
                        {liveParty.isPlaying ? (
                          <>
                            <Pause className="w-3 h-3" />
                            Pause Clock
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" />
                            Start Clock
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const next = Math.max(0, liveRoomSeconds - 30);
                          try {
                            await updatePartyPlayback(liveParty.id, liveParty.isPlaying, next);
                          } catch {
                            // handled gracefully
                          }
                        }}
                        title="Rewind shared clock 30 seconds"
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono text-white cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        30s
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const next = Math.min(86400, liveRoomSeconds + 30);
                          try {
                            await updatePartyPlayback(liveParty.id, liveParty.isPlaying, next);
                          } catch {
                            // handled gracefully
                          }
                        }}
                        title="Advance shared clock 30 seconds"
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-mono text-white cursor-pointer"
                      >
                        +30s
                        <RotateCw className="w-3 h-3" />
                      </button>

                      {editingSyncTime ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const parsed = parseClockInput(syncInput);
                            if (parsed === null) {
                              setRoomError('Enter time as MM:SS (e.g. 14:30).');
                              return;
                            }
                            setRoomError('');
                            setEditingSyncTime(false);
                            try {
                              await updatePartyPlayback(liveParty.id, liveParty.isPlaying, parsed);
                            } catch (err) {
                              setRoomError(
                                err instanceof Error ? err.message : 'Unable to set party time.',
                              );
                            }
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <input
                            type="text"
                            value={syncInput}
                            onChange={(e) => setSyncInput(e.target.value)}
                            placeholder="14:30"
                            className="w-16 h-6 px-1.5 rounded bg-white/15 text-[11px] font-mono text-white text-center focus:outline-none focus:ring-1 focus:ring-[#E50914]"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="px-2 py-0.5 rounded bg-emerald-500 text-[10px] font-bold text-white cursor-pointer"
                          >
                            Set
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSyncTime(false)}
                            className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSyncInput(formatPlaybackClock(liveRoomSeconds));
                            setEditingSyncTime(true);
                          }}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-slate-200 cursor-pointer"
                        >
                          Set Time
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={countdownValue !== null}
                        onClick={() => {
                          setCountdownValue(3);
                          sendChatText('🎬 Get ready! Sync starting in 3... 2... 1...').catch(() => {});
                          window.setTimeout(() => setCountdownValue(2), 1000);
                          window.setTimeout(() => setCountdownValue(1), 2000);
                          window.setTimeout(async () => {
                            setCountdownValue(null);
                            try {
                              await updatePartyPlayback(liveParty.id, true, liveRoomSeconds);
                              await sendChatText(
                                `▶️ PLAY NOW! (${formatPlaybackClock(liveRoomSeconds)})`,
                              );
                            } catch {
                              // ignore
                            }
                          }, 3000);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                      >
                        <Timer className="w-3 h-3 text-[#E50914]" />
                        3-2-1 Sync
                      </button>
                    </div>
                  )}
                </div>
              )}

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

                {onWatchNow && (
                  <button
                    onClick={() => onWatchNow(liveParty.tmdbId, liveParty.mediaType)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    Theater View
                  </button>
                )}
              </div>
            </div>

            {/* Party Participants */}
            <div className="rounded-3xl glass-card p-5">
              <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white mb-3">
                Watching Together ({members.length})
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

          {/* Right: Real-Time Group Chat & Reactions */}
          <div className="relative rounded-3xl glass-panel flex flex-col h-[540px] lg:h-[600px] overflow-hidden">
            <div className="p-4 border-b border-slate-200/60 dark:border-white/[0.08] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-[#151924] dark:text-white">
                  Party Live Chat
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  React &amp; chat while watching together
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {members.length} Live
              </span>
            </div>

            {floatingBurst && (
              <div
                key={floatingBurst.id}
                aria-hidden="true"
                className="pointer-events-none absolute right-6 top-16 z-20 text-3xl animate-bounce drop-shadow-lg"
              >
                {floatingBurst.emoji}
              </div>
            )}

            {!isMember ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                  Join this Watch Party room to watch &amp; chat live with friends.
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
                      No messages yet. Drop a reaction or say hi to start the party!
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.senderId === user.uid;
                      const isSenderHost = msg.senderId === liveParty.hostId;
                      const emojiBurst = isEmojiOnlyBurst(msg.text);
                      const timeStr = formatMessageTime(msg.createdAt);

                      return (
                        <div
                          key={msg.id}
                          className={`flex items-start gap-2.5 ${isMine ? 'flex-row-reverse' : ''}`}
                        >
                          <MediaImage
                            src={msg.senderAvatar}
                            alt={msg.senderName}
                            fallbackType="avatar"
                            className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                          />
                          <div
                            className={`min-w-0 max-w-[80%] flex flex-col ${
                              isMine ? 'items-end' : 'items-start'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-0.5 px-1">
                              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                {isMine ? 'You' : msg.senderName}
                              </span>
                              {isSenderHost && (
                                <span className="px-1.5 py-0.5 rounded bg-[#E50914]/15 text-[#E50914] text-[9px] font-bold uppercase tracking-wide">
                                  Host
                                </span>
                              )}
                              {timeStr && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {timeStr}
                                </span>
                              )}
                            </div>

                            {emojiBurst ? (
                              <span className="text-2xl leading-none px-1 py-0.5 select-none">
                                {msg.text}
                              </span>
                            ) : (
                              <div
                                className={`px-3.5 py-2 rounded-2xl text-xs sm:text-sm break-words ${
                                  isMine
                                    ? 'bg-[#E50914] text-white rounded-tr-sm shadow-sm'
                                    : 'bg-white/75 dark:bg-white/[0.08] text-[#151924] dark:text-white border border-slate-200/70 dark:border-white/10 rounded-tl-sm'
                                }`}
                              >
                                {msg.text}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {/* Quick Reactions & Sync Prompts */}
                <div className="px-3 pt-2 pb-1.5 border-t border-slate-200/60 dark:border-white/[0.08] space-y-1.5 bg-white/30 dark:bg-black/20">
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    {PARTY_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        disabled={sendingChat}
                        onClick={() => sendChatText(emoji)}
                        className="w-8 h-8 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 flex items-center justify-center text-base transition-transform active:scale-90 cursor-pointer shrink-0 disabled:opacity-50"
                        aria-label={`React with ${emoji}`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {SYNC_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        disabled={sendingChat}
                        onClick={() => sendChatText(prompt)}
                        className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-white/[0.07] hover:bg-[#E50914] hover:text-white border border-slate-200/70 dark:border-white/10 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 pt-2 flex items-center gap-2 bg-white/30 dark:bg-black/20"
                >
                  <input
                    type="text"
                    maxLength={1000}
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Say something to the party..."
                    className="flex-1 h-10 px-3.5 rounded-xl bg-white/80 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-xs sm:text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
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

  const handleJoinWithCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim() || joiningByCode) return;
    setJoinCodeError('');
    setJoiningByCode(true);
    try {
      const found = await fetchWatchPartyByInviteCode(joinCodeInput);
      if (!found) {
        setJoinCodeError('No watch party found for that invite code. Double-check the code and try again.');
        return;
      }
      if (found.status === 'ended') {
        setJoinCodeError('That watch party has already ended.');
        return;
      }
      if (found.hostId !== user.uid) {
        await joinWatchParty(found.id, profile);
      }
      setJoinCodeInput('');
      onSelectParty(found);
    } catch (err) {
      setJoinCodeError(err instanceof Error ? err.message : 'Unable to join with that code.');
    } finally {
      setJoiningByCode(false);
    }
  };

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
              Create a room, share your invite code, and watch &amp; chat live with friends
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

      {/* Join by Invite Code Card */}
      <div className="rounded-3xl glass-panel p-5">
        <form
          onSubmit={handleJoinWithCode}
          className="flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
              <Ticket className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#151924] dark:text-white">
                Have an Invite Code?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Enter your friend&apos;s code or paste an invite link
              </p>
            </div>
          </div>

          <div className="flex-1 flex items-center gap-2">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => {
                setJoinCodeInput(e.target.value);
                if (joinCodeError) setJoinCodeError('');
              }}
              placeholder="e.g. K7M9-P2X4"
              className="flex-1 h-10 px-3.5 rounded-xl bg-white/75 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 font-mono text-xs sm:text-sm text-[#151924] dark:text-white uppercase placeholder:normal-case placeholder:font-sans focus:outline-none focus:border-[#E50914]"
            />
            <button
              type="submit"
              disabled={joiningByCode || !joinCodeInput.trim()}
              className="h-10 px-4 sm:px-5 rounded-xl bg-[#E50914] hover:bg-[#c80812] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5"
            >
              {joiningByCode ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Joining...
                </>
              ) : (
                'Join Party'
              )}
            </button>
          </div>
        </form>
        {joinCodeError && (
          <p className="mt-2.5 text-xs font-medium text-[#E50914] dark:text-red-400">
            {joinCodeError}
          </p>
        )}
      </div>

      {allParties.length === 0 ? (
        <div className="rounded-3xl glass-panel p-10 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300 mb-4">
            No active watch parties right now. Launch a room to get an invite code for your friends!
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
            const codeBadge = formatPartyInviteCode(party.id);
            return (
              <div
                key={party.id}
                onClick={() => onSelectParty(party)}
                className="gpu-card group rounded-3xl glass-card overflow-hidden hover:border-[#E50914]/50 transition-colors cursor-pointer"
              >
                <div className="relative h-36 frosted-veil">
                  <MediaImage
                    src={getTmdbImageUrl(party.backdropPath || party.posterPath, 'w500')}
                    alt={party.movieTitle}
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    {isInvited ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E50914] text-white text-[10px] font-semibold">
                        Invited
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-black/68 text-[10px] font-mono text-white/90 border border-white/10">
                      #{codeBadge}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold truncate">{party.name}</p>
                      <p className="text-xs text-white/75 truncate">{party.movieTitle}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/68 text-[11px] font-mono tabular-nums shrink-0">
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
