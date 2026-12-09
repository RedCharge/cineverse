import React, { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, UserMinus, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  acceptFriendRequest,
  fetchUserProfilesByIds,
  removeFriendship,
  searchUsersByUsername,
  sendFriendRequest,
} from '../services/cineverseDb';
import type { UserProfile } from '../types/cineverse';
import { MediaImage } from '../components/MediaImage';
import { IconFriends, IconMessages, IconSearchGlass } from '../components/CineIcons';

interface FriendsPageProps {
  onOpenChatWithFriend: (friendUid: string) => void;
  onOpenAuth: () => void;
}

export function FriendsPage({ onOpenChatWithFriend, onOpenAuth }: FriendsPageProps) {
  const { user, authReady, profile, friendships, friendProfiles } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [fallbackProfiles, setFallbackProfiles] = useState<Record<string, UserProfile>>({});

  const resolveProfile = (uid: string): UserProfile | undefined =>
    friendProfiles[uid] || fallbackProfiles[uid];

  // Fetch any missing friend/requester/recipient profiles referenced by friendships
  useEffect(() => {
    if (!user || friendships.length === 0) return;
    const missingUids = friendships
      .map((f) => f.users.find((u) => u !== user.uid) || '')
      .filter((uid) => uid && !friendProfiles[uid] && !fallbackProfiles[uid]);

    if (missingUids.length === 0) return;
    let active = true;
    fetchUserProfilesByIds(missingUids)
      .then((loaded) => {
        if (active && Object.keys(loaded).length > 0) {
          setFallbackProfiles((prev) => ({ ...prev, ...loaded }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, friendships, friendProfiles, fallbackProfiles]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchUsersByUsername(searchTerm, user.uid);
        if (active) setSearchResults(res);
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchTerm, user]);

  const incomingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.recipientId === user?.uid),
    [friendships, user?.uid],
  );
  const outgoingRequests = useMemo(
    () => friendships.filter((f) => f.status === 'pending' && f.requesterId === user?.uid),
    [friendships, user?.uid],
  );
  const accepted = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships],
  );

  if (!authReady || (user && !profile)) {
    return (
      <div className="space-y-5">
        <div className="h-12 w-56 rounded-2xl frosted-veil" />
        <div className="h-40 rounded-3xl frosted-veil" />
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="rounded-3xl glass-panel p-10 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center mx-auto mb-4">
          <IconFriends className="w-6 h-6" active />
        </div>
        <h2 className="font-display text-xl font-bold text-[#151924] dark:text-white mb-2">
          Connect with Friends
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          Sign in to find other RedCharger members, see who is online, and host watch parties together.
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

  const getRelationForUser = (targetUid: string) =>
    friendships.find((f) => f.users.includes(targetUid));

  const showFeedback = (msg: string) => {
    setActionError('');
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleAddFriend = async (candidate: UserProfile) => {
    setActionError('');
    setBusyKey(candidate.uid);
    try {
      await sendFriendRequest(profile, candidate);
      setFallbackProfiles((prev) => ({ ...prev, [candidate.uid]: candidate }));
      showFeedback(`Friend request sent to ${candidate.username}`);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not send friend request. Please try again.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleAccept = async (reqId: string, requesterId: string) => {
    setActionError('');
    setBusyKey(reqId);
    try {
      await acceptFriendRequest(profile, reqId, requesterId);
      showFeedback('Friend request accepted!');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to accept friend request.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemove = async (friendshipId: string) => {
    setActionError('');
    setBusyKey(friendshipId);
    try {
      await removeFriendship(friendshipId);
      showFeedback('Connection updated.');
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update connection.',
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#E50914]/12 text-[#E50914] flex items-center justify-center">
            <IconFriends className="w-5 h-5" active />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
              Friends
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {accepted.length} connected · {incomingRequests.length} pending requests
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <IconSearchGlass className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search RedCharger users..."
            className="w-full h-10 pl-10 pr-4 rounded-xl glass-card text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
          />
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {feedback}
        </div>
      )}

      {actionError && (
        <div className="px-4 py-2.5 rounded-xl bg-red-500/12 border border-red-500/25 text-xs font-medium text-[#E50914] dark:text-red-400">
          {actionError}
        </div>
      )}

      {/* Incoming Friend Requests */}
      {incomingRequests.length > 0 && (
        <section>
          <h2 className="font-display text-base font-bold text-[#151924] dark:text-white mb-3">
            Incoming Requests
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {incomingRequests.map((req) => {
              const other = resolveProfile(req.requesterId);
              const isBusy = busyKey === req.id;
              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl glass-card flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MediaImage
                      src={other?.avatarUrl}
                      alt={other?.username || 'User'}
                      fallbackType="avatar"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                        {other?.username || 'RedCharger Member'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Level {other?.level || 1} · Wants to connect
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      disabled={isBusy}
                      onClick={() => handleAccept(req.id, req.requesterId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      Accept
                    </button>
                    <button
                      disabled={isBusy}
                      onClick={() => handleRemove(req.id)}
                      className="p-2 rounded-xl bg-slate-100/80 dark:bg-white/10 text-slate-500 hover:text-red-500 cursor-pointer disabled:opacity-60"
                      aria-label="Decline friend request"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Your Friends */}
      <section>
        <h2 className="font-display text-base font-bold text-[#151924] dark:text-white mb-3">
          Your Friends ({accepted.length})
        </h2>
        {accepted.length === 0 ? (
          <div className="rounded-2xl glass-card p-6 text-sm text-slate-500 dark:text-slate-400">
            You haven&apos;t connected with any friends yet. Discover RedCharger members below!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {accepted.map((f) => {
              const otherUid = f.users.find((u) => u !== user.uid) || '';
              const fr = resolveProfile(otherUid);
              const displayName = fr?.username || 'RedCharger Friend';
              return (
                <div
                  key={f.id}
                  className="p-4 rounded-2xl glass-card flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <MediaImage
                        src={fr?.avatarUrl}
                        alt={displayName}
                        fallbackType="avatar"
                        className="w-11 h-11 rounded-full object-cover"
                      />
                      <span
                        className={`absolute bottom-0 right-0 w-3 h-3 rounded-full ring-2 ring-white dark:ring-[#1B1D24] ${
                          fr?.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                        }`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                        {displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {fr?.isOnline ? 'Online' : 'Offline'} · Level {fr?.level || 1}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => onOpenChatWithFriend(otherUid)}
                      title="Message friend"
                      className="p-2 rounded-xl bg-slate-100/80 dark:bg-white/10 hover:bg-[#E50914] hover:text-white text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                    >
                      <IconMessages className="w-4 h-4" />
                    </button>
                    <button
                      disabled={busyKey === f.id}
                      onClick={() => handleRemove(f.id)}
                      title="Remove friend"
                      className="p-2 rounded-xl bg-slate-100/80 dark:bg-white/10 hover:text-red-500 text-slate-400 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Discover People */}
      <section>
        <h2 className="font-display text-base font-bold text-[#151924] dark:text-white mb-3">
          Discover Members
        </h2>
        {searching ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-20 rounded-2xl bg-slate-200/70 dark:bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : searchResults.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No matching RedCharger users found. Try clearing your search filter or invite a friend to sign up.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {searchResults.map((candidate) => {
              const rel = getRelationForUser(candidate.uid);
              const isBusy = busyKey === candidate.uid;
              return (
                <div
                  key={candidate.uid}
                  className="p-4 rounded-2xl glass-card flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MediaImage
                      src={candidate.avatarUrl}
                      alt={candidate.username}
                      fallbackType="avatar"
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#151924] dark:text-white truncate">
                        {candidate.username}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Level {candidate.level} · {candidate.rankTitle}
                      </p>
                    </div>
                  </div>
                  {rel ? (
                    <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                      {rel.status === 'accepted'
                        ? 'Friends'
                        : rel.requesterId === user.uid
                        ? 'Requested'
                        : 'Respond'}
                    </span>
                  ) : (
                    <button
                      disabled={isBusy}
                      onClick={() => handleAddFriend(candidate)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      {isBusy ? 'Adding...' : 'Add'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {outgoingRequests.length > 0 && (
        <section>
          <h2 className="font-display text-sm font-bold text-slate-500 dark:text-slate-400 mb-2">
            Sent Requests ({outgoingRequests.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {outgoingRequests.map((req) => {
              const rec = resolveProfile(req.recipientId);
              return (
                <div
                  key={req.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl glass-card text-xs text-[#151924] dark:text-white"
                >
                  <span>{rec?.username || 'Pending User'}</span>
                  <button
                    onClick={() => handleRemove(req.id)}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                    aria-label="Cancel request"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
