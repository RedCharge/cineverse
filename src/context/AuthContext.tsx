import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../services/firebase';
import {
  ensureUserInitialized,
  fetchUserProfilesByIds,
  setOnlineStatus,
} from '../services/cineverseDb';
import { useTheme } from './ThemeContext';
import type {
  ConversationItem,
  FriendshipItem,
  NotificationItem,
  UserPrivateSettings,
  UserProfile,
  WatchHistoryItem,
  WatchlistItem,
  WatchPartyItem,
} from '../types/cineverse';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  settings: UserPrivateSettings | null;
  watchlist: WatchlistItem[];
  history: WatchHistoryItem[];
  friendships: FriendshipItem[];
  friendProfiles: Record<string, UserProfile>;
  notifications: NotificationItem[];
  conversations: ConversationItem[];
  publicParties: WatchPartyItem[];
  myParties: WatchPartyItem[];
  userGenreWeights: Map<number, number>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (username: string, email: string, password: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const SESSION_PROFILE_KEY = 'redcharger_session_profile';

function readCachedProfile(expectedUid?: string): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed?.uid) return null;
    if (expectedUid && parsed.uid !== expectedUid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedProfile(prof: UserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!prof) {
      localStorage.removeItem(SESSION_PROFILE_KEY);
      return;
    }
    const {
      uid,
      username,
      usernameLower,
      avatarUrl,
      xp,
      level,
      rankTitle,
      streakDays,
      weeklyWatchMinutes,
      weeklyGoalMinutes,
      moviesWatchedCount,
      totalMinutesWatched,
      favoriteGenres,
      achievements,
    } = prof;
    localStorage.setItem(
      SESSION_PROFILE_KEY,
      JSON.stringify({
        uid,
        username,
        usernameLower,
        avatarUrl,
        xp,
        level,
        rankTitle,
        streakDays,
        weeklyWatchMinutes,
        weeklyGoalMinutes,
        moviesWatchedCount,
        totalMinutesWatched,
        favoriteGenres,
        achievements,
        isOnline: true,
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme } = useTheme();
  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(() => Boolean(auth.currentUser));
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    auth.currentUser ? readCachedProfile(auth.currentUser.uid) : null,
  );
  const [settings, setSettings] = useState<UserPrivateSettings | null>(null);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [history, setHistory] = useState<WatchHistoryItem[]>([]);
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<Record<string, UserProfile>>({});
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [publicParties, setPublicParties] = useState<WatchPartyItem[]>([]);
  const [myParties, setMyParties] = useState<WatchPartyItem[]>([]);

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      setUser(firebaseUser);
      if (!firebaseUser) {
        writeCachedProfile(null);
        setProfile(null);
        setSettings(null);
        setWatchlist([]);
        setHistory([]);
        setFriendships([]);
        setFriendProfiles({});
        setNotifications([]);
        setConversations([]);
        setPublicParties([]);
        setMyParties([]);
        setAuthReady(true);
        return;
      }

      const cached = readCachedProfile(firebaseUser.uid);
      if (cached) {
        setProfile(cached);
        setAuthReady(true);
      }

      try {
        const { profile: initProfile, settings: initSettings } = await ensureUserInitialized(
          firebaseUser,
          theme,
        );
        if (!active) return;
        setProfile(initProfile);
        writeCachedProfile(initProfile);
        setSettings(initSettings);
        if (initSettings.theme === 'light' || initSettings.theme === 'dark') {
          setTheme(initSettings.theme);
        }
      } catch (err) {
        console.error('Error initializing RedCharger user:', err);
      } finally {
        if (active) setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uid = user?.uid;

  // Live profile & private settings listeners
  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const nextProfile = snap.data() as UserProfile;
          setProfile(nextProfile);
          writeCachedProfile(nextProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'private', 'settings'),
      (snap) => {
        if (snap.exists()) {
          setSettings(snap.data() as UserPrivateSettings);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/settings`),
    );

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setOnlineStatus(uid, false).catch(() => {});
      } else {
        setOnlineStatus(uid, true).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubProfile();
      unsubSettings();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authReady, uid]);

  // Watchlist, History, Notifications, Friendships, Conversations, Parties
  useEffect(() => {
    if (!authReady || !uid) return;

    const watchlistPath = `users/${uid}/watchlist`;
    const unsubWatchlist = onSnapshot(
      query(
        collection(db, 'users', uid, 'watchlist'),
        where('userId', '==', uid),
        limit(100),
      ),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WatchlistItem, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.addedAt as { seconds?: number })?.seconds || 0;
            const tb = (b.addedAt as { seconds?: number })?.seconds || 0;
            return tb - ta;
          });
        setWatchlist(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, watchlistPath),
    );

    const historyPath = `users/${uid}/history`;
    const unsubHistory = onSnapshot(
      query(
        collection(db, 'users', uid, 'history'),
        where('userId', '==', uid),
        limit(50),
      ),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WatchHistoryItem, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.lastWatchedAt as { seconds?: number })?.seconds || 0;
            const tb = (b.lastWatchedAt as { seconds?: number })?.seconds || 0;
            return tb - ta;
          });
        setHistory(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, historyPath),
    );

    const notifPath = `users/${uid}/notifications`;
    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'users', uid, 'notifications'),
        where('recipientId', '==', uid),
        limit(40),
      ),
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
            const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
            return tb - ta;
          });
        setNotifications(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, notifPath),
    );

    const friendsPath = 'friendships';
    const unsubFriends = onSnapshot(
      query(
        collection(db, 'friendships'),
        where('users', 'array-contains', uid),
        limit(60),
      ),
      async (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FriendshipItem, 'id'>),
        }));
        setFriendships(items);
        const otherUids = items
          .map((f) => f.users.find((u) => u !== uid) || '')
          .filter(Boolean);
        if (otherUids.length > 0) {
          try {
            const loaded = await fetchUserProfilesByIds(otherUids);
            setFriendProfiles((prev) => ({ ...prev, ...loaded }));
          } catch {
            // handled upstream
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, friendsPath),
    );

    const convPath = 'conversations';
    const unsubConvs = onSnapshot(
      query(
        collection(db, 'conversations'),
        where('participants', 'array-contains', uid),
        limit(30),
      ),
      async (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationItem, 'id'>) }))
          .sort((a, b) => {
            const ta = (a.lastMessageAt as { seconds?: number })?.seconds || 0;
            const tb = (b.lastMessageAt as { seconds?: number })?.seconds || 0;
            return tb - ta;
          });
        setConversations(items);
        const otherUids = items
          .map((c) => c.participants.find((u) => u !== uid) || '')
          .filter(Boolean);
        if (otherUids.length > 0) {
          try {
            const loaded = await fetchUserProfilesByIds(otherUids);
            setFriendProfiles((prev) => ({ ...prev, ...loaded }));
          } catch {
            // ignore
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, convPath),
    );

    const partiesPath = 'parties';
    const unsubPublicParties = onSnapshot(
      query(
        collection(db, 'parties'),
        where('visibility', '==', 'public'),
        limit(30),
      ),
      (snap) => {
        const active = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<WatchPartyItem, 'id'>) }))
          .filter((p) => p.status === 'active')
          .sort((a, b) => {
            const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
            const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
            return tb - ta;
          });
        setPublicParties(active);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, partiesPath),
    );

    const unsubMyParties = onSnapshot(
      query(
        collection(db, 'parties'),
        where('hostId', '==', uid),
        limit(20),
      ),
      (snap) => {
        setMyParties(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<WatchPartyItem, 'id'>) }))
            .filter((p) => p.status === 'active'),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, partiesPath),
    );

    return () => {
      unsubWatchlist();
      unsubHistory();
      unsubNotifs();
      unsubFriends();
      unsubConvs();
      unsubPublicParties();
      unsubMyParties();
    };
  }, [authReady, uid]);

  const userGenreWeights = useMemo(() => {
    const weights = new Map<number, number>();
    if (profile?.favoriteGenres) {
      profile.favoriteGenres.forEach((gid) => {
        weights.set(gid, (weights.get(gid) || 0) + 3);
      });
    }
    watchlist.forEach((item) => {
      item.genreIds?.forEach((gid) => {
        weights.set(gid, (weights.get(gid) || 0) + (item.watched ? 2 : 1));
      });
    });
    return weights;
  }, [profile?.favoriteGenres, watchlist]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const registerWithEmail = useCallback(
    async (username: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (username.trim()) {
        await updateProfile(cred.user, { displayName: username.trim() });
      }
      await ensureUserInitialized(cred.user, theme);
    },
    [theme],
  );

  const changePassword = useCallback(async (newPassword: string) => {
    if (!auth.currentUser) throw new Error('Not signed in');
    await updatePassword(auth.currentUser, newPassword);
  }, []);

  const logout = useCallback(async () => {
    writeCachedProfile(null);
    if (auth.currentUser) {
      await setOnlineStatus(auth.currentUser.uid, false).catch(() => {});
    }
    await signOut(auth);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        settings,
        watchlist,
        history,
        friendships,
        friendProfiles,
        notifications,
        conversations,
        publicParties,
        myParties,
        userGenreWeights,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
