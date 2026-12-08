import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import type {
  MediaType,
  ReviewItem,
  ThemeMode,
  UserPrivateSettings,
  UserProfile,
  WatchPartyItem,
} from '../types/cineverse';

// --- Validation & Sanitization Helpers (synchronized with firebase-blueprint.json) ---
function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, n));
}

function clampMediaPath(val: unknown): string {
  const str = typeof val === 'string' ? val.trim() : '';
  if (!str) return '';
  if (str.startsWith('data:') && str.length > 300) return '';
  return str.slice(0, 300);
}

export function getDeterministicPairId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export function computeLevelFromXp(xp: number): number {
  const safeXp = Math.max(0, xp);
  return Math.min(500, Math.floor(Math.sqrt(safeXp / 40)) + 1);
}

export function xpForNextLevel(level: number): number {
  return Math.pow(level, 2) * 40;
}

export function computeRankTitle(level: number): string {
  if (level >= 15) return 'Auteur Legend';
  if (level >= 10) return 'Cinema Connoisseur';
  if (level >= 6) return 'Binge Specialist';
  if (level >= 3) return 'Popcorn Addict';
  return 'Cinephile';
}

export const ACHIEVEMENTS_CATALOG: Record<
  string,
  { title: string; description: string; xpBonus: number }
> = {
  first_watch: {
    title: 'Opening Night',
    description: 'Completed your first movie or episode on RedCharger',
    xpBonus: 50,
  },
  five_watched: {
    title: 'Silver Screen Regular',
    description: 'Completed 5 movies or episodes',
    xpBonus: 100,
  },
  critic_eye: {
    title: "Critic's Eye",
    description: 'Published your first movie or TV review',
    xpBonus: 40,
  },
  party_host: {
    title: 'Projectionist',
    description: 'Hosted your first live Watch Party room',
    xpBonus: 60,
  },
  social_circle: {
    title: 'Opening Credits',
    description: 'Connected with your first friend on RedCharger',
    xpBonus: 40,
  },
  streak_3: {
    title: 'Weekend Binge',
    description: 'Maintained a 3-day viewing streak',
    xpBonus: 75,
  },
};

export function getDefaultAvatar(seedName: string): string {
  const initials = (seedName || 'CV')
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2) || 'CV';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#E50914"/><text x="60" y="72" text-anchor="middle" fill="#FFF" font-family="sans-serif" font-size="44" font-weight="700">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// --- User Profile & Settings ---

export async function ensureUserInitialized(
  user: User,
  preferredTheme: ThemeMode = 'dark',
): Promise<{ profile: UserProfile; settings: UserPrivateSettings }> {
  const profilePath = `users/${user.uid}`;
  const settingsPath = `users/${user.uid}/private/settings`;
  const profileRef = doc(db, 'users', user.uid);
  const settingsRef = doc(db, 'users', user.uid, 'private', 'settings');

  let profileSnap;
  try {
    profileSnap = await getDoc(profileRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  const rawName = user.displayName || user.email?.split('@')[0] || 'Cinephile';
  const cleanName = clampStr(rawName, 40, 'Cinephile');
  const safeName = cleanName.length >= 2 ? cleanName : 'Cinephile';

  let profile: UserProfile;
  if (!profileSnap.exists()) {
    const newProfilePayload = {
      uid: user.uid,
      username: safeName,
      usernameLower: safeName.toLowerCase(),
      avatarUrl: clampStr(user.photoURL, 500) || getDefaultAvatar(safeName),
      xp: 40,
      level: 2,
      rankTitle: 'Cinephile',
      streakDays: 1,
      weeklyWatchMinutes: 0,
      weeklyGoalMinutes: 360,
      moviesWatchedCount: 0,
      totalMinutesWatched: 0,
      favoriteGenres: [] as number[],
      achievements: [] as string[],
      isOnline: true,
      lastActiveAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(profileRef, newProfilePayload);
      const created = await getDoc(profileRef);
      profile = created.data() as UserProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, profilePath);
    }
  } else {
    profile = profileSnap.data() as UserProfile;
    try {
      await updateDoc(profileRef, {
        isOnline: true,
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, profilePath);
    }
  }

  let settingsSnap;
  try {
    settingsSnap = await getDoc(settingsRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, settingsPath);
  }

  let settings: UserPrivateSettings;
  if (!settingsSnap.exists()) {
    const newSettings = {
      email: clampStr(user.email, 150),
      theme: preferredTheme,
      language: 'en-US',
      country: 'US',
      notifyPartyInvites: true,
      notifyFriendRequests: true,
      notifyMessages: true,
      privacyShowActivity: true,
      privacyAllowFriendRequests: true,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(settingsRef, newSettings);
      const createdSettings = await getDoc(settingsRef);
      settings = createdSettings.data() as UserPrivateSettings;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, settingsPath);
    }
  } else {
    settings = settingsSnap.data() as UserPrivateSettings;
  }

  return { profile, settings };
}

export async function setOnlineStatus(uid: string, isOnline: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      isOnline,
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserProfileFields(
  uid: string,
  updates: Partial<Pick<UserProfile, 'username' | 'avatarUrl' | 'favoriteGenres' | 'weeklyGoalMinutes'>>,
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.username !== undefined) {
    const clean = clampStr(updates.username, 40);
    if (clean.length < 2) throw new Error('Username must be at least 2 characters.');
    payload.username = clean;
    payload.usernameLower = clean.toLowerCase();
  }
  if (updates.avatarUrl !== undefined) {
    payload.avatarUrl = clampStr(updates.avatarUrl, 500);
  }
  if (updates.favoriteGenres !== undefined) {
    payload.favoriteGenres = updates.favoriteGenres.slice(0, 10).map((g) => Number(g)).filter(Number.isFinite);
  }
  if (updates.weeklyGoalMinutes !== undefined) {
    payload.weeklyGoalMinutes = clampNum(updates.weeklyGoalMinutes, 60, 10080, 360);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateUserPrivateSettings(
  uid: string,
  updates: Partial<Omit<UserPrivateSettings, 'updatedAt'>>,
): Promise<void> {
  const path = `users/${uid}/private/settings`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.theme) payload.theme = updates.theme === 'light' ? 'light' : 'dark';
  if (updates.language) payload.language = clampStr(updates.language, 16, 'en-US');
  if (updates.country) payload.country = clampStr(updates.country, 8, 'US');
  if (typeof updates.notifyPartyInvites === 'boolean') payload.notifyPartyInvites = updates.notifyPartyInvites;
  if (typeof updates.notifyFriendRequests === 'boolean') payload.notifyFriendRequests = updates.notifyFriendRequests;
  if (typeof updates.notifyMessages === 'boolean') payload.notifyMessages = updates.notifyMessages;
  if (typeof updates.privacyShowActivity === 'boolean') payload.privacyShowActivity = updates.privacyShowActivity;
  if (typeof updates.privacyAllowFriendRequests === 'boolean') {
    payload.privacyAllowFriendRequests = updates.privacyAllowFriendRequests;
  }

  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'settings'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function uploadUserAvatar(uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }
  if (file.size > 3 * 1024 * 1024) {
    throw new Error('Avatar image must be smaller than 3MB.');
  }
  const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const storageRef = ref(storage, `avatars/${uid}/profile_${Date.now()}.${safeExt}`);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  await updateUserProfileFields(uid, { avatarUrl: url });
  return url;
}

export async function awardUserXpAndStats(
  uid: string,
  options: {
    xpDelta: number;
    moviesCompletedDelta?: number;
    minutesDelta?: number;
    unlockAchievement?: string;
    genreIds?: number[];
  },
): Promise<void> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const current = snap.data() as UserProfile;

    let totalXpDelta = clampNum(options.xpDelta, 0, 5000, 0);
    const achievements = Array.isArray(current.achievements) ? [...current.achievements] : [];

    const tryUnlock = (id: string) => {
      if (!achievements.includes(id) && achievements.length < 30 && ACHIEVEMENTS_CATALOG[id]) {
        achievements.push(id);
        totalXpDelta += ACHIEVEMENTS_CATALOG[id].xpBonus;
      }
    };

    if (options.unlockAchievement) {
      tryUnlock(options.unlockAchievement);
    }

    const newMoviesCount = Math.max(0, (current.moviesWatchedCount || 0) + (options.moviesCompletedDelta || 0));
    if (newMoviesCount >= 1) tryUnlock('first_watch');
    if (newMoviesCount >= 5) tryUnlock('five_watched');

    const newStreak = Math.max(1, current.streakDays || 1);
    if (newStreak >= 3) tryUnlock('streak_3');

    const newXp = Math.min(10000000, (current.xp || 0) + totalXpDelta);
    const newLevel = computeLevelFromXp(newXp);
    const newRank = computeRankTitle(newLevel);

    const mergedGenres = [...(current.favoriteGenres || [])];
    if (options.genreIds) {
      for (const gid of options.genreIds) {
        if (!mergedGenres.includes(gid) && mergedGenres.length < 10) {
          mergedGenres.push(gid);
        }
      }
    }

    await updateDoc(userRef, {
      xp: newXp,
      level: newLevel,
      rankTitle: newRank,
      moviesWatchedCount: newMoviesCount,
      totalMinutesWatched: Math.min(100000000, (current.totalMinutesWatched || 0) + (options.minutesDelta || 0)),
      weeklyWatchMinutes: Math.min(10080, (current.weeklyWatchMinutes || 0) + (options.minutesDelta || 0)),
      favoriteGenres: mergedGenres.slice(0, 10),
      achievements,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Watchlist ---

export async function addToWatchlist(
  uid: string,
  item: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string;
    backdropPath: string;
    releaseDate: string;
    voteAverage: number;
    genreIds: number[];
    watched?: boolean;
  },
): Promise<void> {
  const docId = `${item.mediaType}_${item.tmdbId}`;
  const path = `users/${uid}/watchlist/${docId}`;
  const refDoc = doc(db, 'users', uid, 'watchlist', docId);
  try {
    await setDoc(refDoc, {
      userId: uid,
      tmdbId: Number(item.tmdbId),
      mediaType: item.mediaType,
      title: clampStr(item.title, 200, 'Untitled'),
      posterPath: clampMediaPath(item.posterPath),
      backdropPath: clampMediaPath(item.backdropPath),
      releaseDate: clampStr(item.releaseDate, 30),
      voteAverage: clampNum(item.voteAverage, 0, 10, 0),
      genreIds: item.genreIds.slice(0, 15).map(Number).filter(Number.isFinite),
      watched: Boolean(item.watched),
      addedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeFromWatchlist(uid: string, docId: string): Promise<void> {
  const path = `users/${uid}/watchlist/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'watchlist', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function toggleWatchlistWatched(
  uid: string,
  docId: string,
  watched: boolean,
  genreIds: number[] = [],
): Promise<void> {
  const path = `users/${uid}/watchlist/${docId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'watchlist', docId), {
      watched,
      updatedAt: serverTimestamp(),
    });
    if (watched) {
      await awardUserXpAndStats(uid, {
        xpDelta: 40,
        moviesCompletedDelta: 1,
        minutesDelta: 110,
        genreIds,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// --- Continue Watching / History ---

export async function upsertWatchProgress(
  uid: string,
  item: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    backdropPath: string;
    posterPath: string;
    seasonNumber?: number;
    episodeNumber?: number;
    episodeTitle?: string;
    progressPercent: number;
    durationMinutes?: number;
    completed?: boolean;
    trailerKey?: string;
    genreIds?: number[];
  },
): Promise<void> {
  const docId = `${item.mediaType}_${item.tmdbId}`;
  const path = `users/${uid}/history/${docId}`;
  const docRef = doc(db, 'users', uid, 'history', docId);
  const progressPercent = clampNum(item.progressPercent, 0, 100, 15);
  const completed = Boolean(item.completed || progressPercent >= 95);

  try {
    const existingSnap = await getDoc(docRef);
    const wasCompleted = existingSnap.exists() ? Boolean(existingSnap.data().completed) : false;

    const payload = {
      userId: uid,
      tmdbId: Number(item.tmdbId),
      mediaType: item.mediaType,
      title: clampStr(item.title, 200, 'Untitled'),
      backdropPath: clampMediaPath(item.backdropPath),
      posterPath: clampMediaPath(item.posterPath),
      seasonNumber: clampNum(item.seasonNumber, 0, 200, 0),
      episodeNumber: clampNum(item.episodeNumber, 0, 5000, 0),
      episodeTitle: clampStr(item.episodeTitle, 200),
      progressPercent,
      durationMinutes: clampNum(item.durationMinutes, 0, 2000, item.mediaType === 'tv' ? 45 : 115),
      completed,
      trailerKey: clampStr(item.trailerKey, 64),
      lastWatchedAt: serverTimestamp(),
    };

    if (!existingSnap.exists()) {
      await setDoc(docRef, payload);
    } else {
      await updateDoc(docRef, {
        seasonNumber: payload.seasonNumber,
        episodeNumber: payload.episodeNumber,
        episodeTitle: payload.episodeTitle,
        progressPercent: payload.progressPercent,
        durationMinutes: payload.durationMinutes,
        completed: payload.completed,
        trailerKey: payload.trailerKey,
        lastWatchedAt: serverTimestamp(),
      });
    }

    if (completed && !wasCompleted) {
      await awardUserXpAndStats(uid, {
        xpDelta: item.mediaType === 'tv' ? 20 : 40,
        moviesCompletedDelta: 1,
        minutesDelta: payload.durationMinutes || 90,
        genreIds: item.genreIds,
      });
    } else if (!existingSnap.exists()) {
      await awardUserXpAndStats(uid, {
        xpDelta: 10,
        minutesDelta: Math.round((payload.durationMinutes || 90) * (progressPercent / 100)),
        genreIds: item.genreIds,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function removeHistoryItem(uid: string, docId: string): Promise<void> {
  const path = `users/${uid}/history/${docId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'history', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Reviews ---

export async function createReview(
  profile: UserProfile,
  input: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    rating: number;
    comment: string;
  },
): Promise<void> {
  const path = 'reviews';
  const cleanComment = clampStr(input.comment, 1000);
  if (!cleanComment) throw new Error('Review comment cannot be empty.');
  try {
    await addDoc(collection(db, 'reviews'), {
      authorId: profile.uid,
      authorName: clampStr(profile.username, 50, 'Cinephile'),
      authorAvatar: clampStr(profile.avatarUrl, 500),
      tmdbId: Number(input.tmdbId),
      mediaType: input.mediaType,
      title: clampStr(input.title, 200, 'Untitled'),
      rating: clampNum(input.rating, 1, 10, 8),
      comment: cleanComment,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await awardUserXpAndStats(profile.uid, {
      xpDelta: 25,
      unlockAchievement: 'critic_eye',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchReviewsForTitle(
  tmdbId: number,
  mediaType: MediaType,
): Promise<ReviewItem[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, 'reviews'),
      where('tmdbId', '==', tmdbId),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewItem, 'id'>) }))
      .filter((r) => r.mediaType === mediaType)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchReviewsByUser(uid: string): Promise<ReviewItem[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, 'reviews'),
      where('authorId', '==', uid),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewItem, 'id'>) }))
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteReview(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Friends & User Search ---

export async function searchUsersByUsername(term: string, currentUid: string): Promise<UserProfile[]> {
  const path = 'users';
  const normalized = clampStr(term, 40).toLowerCase();
  try {
    const q = normalized
      ? query(
          collection(db, 'users'),
          where('usernameLower', '>=', normalized),
          where('usernameLower', '<=', `${normalized}\uf8ff`),
          limit(30),
        )
      : query(collection(db, 'users'), limit(30));
    const snap = await getDocs(q);
    let results = snap.docs
      .map((d) => d.data() as UserProfile)
      .filter((u) => u && u.uid && u.uid !== currentUid);

    if (normalized && results.length === 0) {
      const fallbackSnap = await getDocs(query(collection(db, 'users'), limit(30)));
      results = fallbackSnap.docs
        .map((d) => d.data() as UserProfile)
        .filter(
          (u) =>
            u &&
            u.uid &&
            u.uid !== currentUid &&
            (u.username?.toLowerCase().includes(normalized) ||
              u.usernameLower?.toLowerCase().includes(normalized)),
        );
    }

    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function fetchUserProfilesByIds(uids: string[]): Promise<Record<string, UserProfile>> {
  const unique = Array.from(new Set(uids.filter(Boolean))).slice(0, 30);
  const result: Record<string, UserProfile> = {};
  await Promise.all(
    unique.map(async (uid) => {
      const path = `users/${uid}`;
      try {
        const snap = await getDoc(doc(db, 'users', uid));
        if (snap.exists()) {
          result[uid] = snap.data() as UserProfile;
        }
      } catch (err) {
        console.warn(`Could not load profile ${path}:`, err);
      }
    }),
  );
  return result;
}

export async function sendFriendRequest(
  sender: UserProfile,
  recipient: UserProfile,
): Promise<void> {
  if (!sender?.uid || !recipient?.uid) {
    throw new Error('Missing user details for friend request.');
  }
  if (sender.uid === recipient.uid) {
    throw new Error('You cannot add yourself as a friend.');
  }
  const friendshipId = getDeterministicPairId(sender.uid, recipient.uid);
  const path = `friendships/${friendshipId}`;
  const refDoc = doc(db, 'friendships', friendshipId);
  try {
    let alreadyExists = false;
    try {
      const existingSnap = await getDoc(refDoc);
      alreadyExists = existingSnap.exists();
    } catch {
      // Under stricter rules, reading a non-existent doc can throw permission-denied
      alreadyExists = false;
    }

    if (alreadyExists) {
      throw new Error('A friend request or connection already exists with this user.');
    }

    const safeSenderName = clampStr(sender.username, 50, 'Cinephile') || 'Cinephile';
    const batch = writeBatch(db);
    batch.set(refDoc, {
      users: [sender.uid, recipient.uid].sort(),
      requesterId: sender.uid,
      recipientId: recipient.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const notifRef = doc(collection(db, 'users', recipient.uid, 'notifications'));
    batch.set(notifRef, {
      recipientId: recipient.uid,
      senderId: sender.uid,
      senderName: safeSenderName,
      senderAvatar: clampStr(sender.avatarUrl, 500),
      type: 'friend_request',
      title: 'New friend request',
      body: clampStr(`${safeSenderName} wants to connect on RedCharger.`, 250),
      refId: friendshipId,
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function acceptFriendRequest(
  currentUser: UserProfile,
  friendshipId: string,
  requesterId: string,
): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'friendships', friendshipId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    const notifRef = doc(collection(db, 'users', requesterId, 'notifications'));
    batch.set(notifRef, {
      recipientId: requesterId,
      senderId: currentUser.uid,
      senderName: clampStr(currentUser.username, 50),
      senderAvatar: clampStr(currentUser.avatarUrl, 500),
      type: 'friend_accepted',
      title: 'Friend request accepted',
      body: `${currentUser.username} accepted your friend request.`,
      refId: friendshipId,
      read: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await awardUserXpAndStats(currentUser.uid, {
      xpDelta: 20,
      unlockAchievement: 'social_circle',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(friendshipId: string): Promise<void> {
  const path = `friendships/${friendshipId}`;
  try {
    await deleteDoc(doc(db, 'friendships', friendshipId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Direct Messages ---

export async function sendDirectMessage(
  sender: UserProfile,
  recipientId: string,
  text: string,
  sharedMedia?: {
    tmdbId: number;
    mediaType: MediaType;
    title: string;
    posterPath: string;
  },
): Promise<void> {
  const cleanText = clampStr(text, 1000);
  if (!cleanText && !sharedMedia) return;
  const finalText = cleanText || `Shared ${sharedMedia?.title || 'a title'}`;
  const conversationId = getDeterministicPairId(sender.uid, recipientId);
  const path = `conversations/${conversationId}`;
  const convRef = doc(db, 'conversations', conversationId);

  try {
    let convExists = false;
    try {
      const convSnap = await getDoc(convRef);
      convExists = convSnap.exists();
    } catch {
      // Under stricter rules, reading a non-existent conversation can throw permission-denied
      convExists = false;
    }

    const safeSenderName = clampStr(sender.username, 50, 'Cinephile') || 'Cinephile';
    const batch = writeBatch(db);
    if (!convExists) {
      batch.set(convRef, {
        participants: [sender.uid, recipientId].sort(),
        lastMessage: clampStr(finalText, 300),
        lastMessageAt: serverTimestamp(),
        lastSenderId: sender.uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(convRef, {
        lastMessage: clampStr(finalText, 300),
        lastMessageAt: serverTimestamp(),
        lastSenderId: sender.uid,
        updatedAt: serverTimestamp(),
      });
    }

    const msgRef = doc(collection(db, 'conversations', conversationId, 'messages'));
    batch.set(msgRef, {
      senderId: sender.uid,
      text: finalText,
      sharedTmdbId: sharedMedia ? Number(sharedMedia.tmdbId) : 0,
      sharedMediaType: sharedMedia ? sharedMedia.mediaType : '',
      sharedTitle: sharedMedia ? clampStr(sharedMedia.title, 200) : '',
      sharedPosterPath: sharedMedia ? clampMediaPath(sharedMedia.posterPath) : '',
      createdAt: serverTimestamp(),
    });

    const notifRef = doc(collection(db, 'users', recipientId, 'notifications'));
    batch.set(notifRef, {
      recipientId,
      senderId: sender.uid,
      senderName: safeSenderName,
      senderAvatar: clampStr(sender.avatarUrl, 500),
      type: 'message',
      title: clampStr(`Message from ${safeSenderName}`, 120),
      body: clampStr(finalText, 250),
      refId: conversationId,
      read: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// --- Watch Parties ---

const INVITE_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

export function generatePartyInviteCode(length = 8): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += INVITE_CODE_ALPHABET[bytes[i] % INVITE_CODE_ALPHABET.length];
  }
  return code;
}

export function formatPartyInviteCode(partyId: string): string {
  const clean = partyId.trim();
  if (/^[A-Z0-9]{8}$/.test(clean)) {
    return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  }
  return clean;
}

export function normalizePartyInviteCode(rawInput: string): string {
  let trimmed = rawInput.trim();
  if (!trimmed) return '';

  // Support pasting full invite URLs like https://site/?page=parties&party=K7M9-P2X4
  if (trimmed.includes('party=')) {
    try {
      const parsedUrl = new URL(trimmed, 'https://cineverse.local');
      const fromParam = parsedUrl.searchParams.get('party');
      if (fromParam) trimmed = fromParam.trim();
    } catch {
      const match = trimmed.match(/[?&]party=([a-zA-Z0-9_\-]+)/);
      if (match?.[1]) trimmed = match[1].trim();
    }
  }

  const dehyphenated = trimmed.replace(/[\s\-]+/g, '');
  if (/^[a-zA-Z0-9]{8}$/.test(dehyphenated)) {
    return dehyphenated.toUpperCase();
  }
  return trimmed;
}

export async function createWatchParty(
  host: UserProfile,
  input: {
    name: string;
    description: string;
    tmdbId: number;
    mediaType: MediaType;
    movieTitle: string;
    posterPath: string;
    backdropPath: string;
    trailerKey: string;
    visibility: 'public' | 'friends';
  },
): Promise<string> {
  // Generate a short, collision-free 8-char invite code as the party document ID
  let partyRef = doc(collection(db, 'parties'));
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const candidate = generatePartyInviteCode(8);
    const candidateRef = doc(db, 'parties', candidate);
    try {
      const existing = await getDoc(candidateRef);
      if (!existing.exists()) {
        partyRef = candidateRef;
        break;
      }
    } catch {
      partyRef = candidateRef;
      break;
    }
  }

  const memberRef = doc(db, 'parties', partyRef.id, 'members', host.uid);
  const path = `parties/${partyRef.id}`;

  const cleanName = clampStr(input.name, 80);
  if (cleanName.length < 2) throw new Error('Party name must be at least 2 characters.');

  try {
    const batch = writeBatch(db);
    batch.set(partyRef, {
      hostId: host.uid,
      hostName: clampStr(host.username, 50, 'Host'),
      name: cleanName,
      description: clampStr(input.description, 200, 'Watch party room'),
      tmdbId: Number(input.tmdbId),
      mediaType: input.mediaType,
      movieTitle: clampStr(input.movieTitle, 200, 'Featured Title'),
      posterPath: clampMediaPath(input.posterPath),
      backdropPath: clampMediaPath(input.backdropPath),
      trailerKey: clampStr(input.trailerKey, 64),
      isPlaying: false,
      playbackSeconds: 0,
      playbackUpdatedAt: serverTimestamp(),
      visibility: input.visibility,
      memberCount: 1,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(memberRef, {
      userId: host.uid,
      username: clampStr(host.username, 50, 'Host'),
      avatarUrl: clampStr(host.avatarUrl, 500),
      role: 'host',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();

    await awardUserXpAndStats(host.uid, {
      xpDelta: 30,
      unlockAchievement: 'party_host',
    });

    return partyRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinWatchParty(partyId: string, user: UserProfile): Promise<void> {
  const path = `parties/${partyId}/members/${user.uid}`;
  const memberRef = doc(db, 'parties', partyId, 'members', user.uid);
  const partyRef = doc(db, 'parties', partyId);
  try {
    const existingMember = await getDoc(memberRef);
    if (existingMember.exists()) return;

    const batch = writeBatch(db);
    batch.set(memberRef, {
      userId: user.uid,
      username: clampStr(user.username, 50, 'Guest'),
      avatarUrl: clampStr(user.avatarUrl, 500),
      role: 'guest',
      joinedAt: serverTimestamp(),
    });
    batch.update(partyRef, {
      memberCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function leaveWatchParty(partyId: string, uid: string): Promise<void> {
  const path = `parties/${partyId}/members/${uid}`;
  const memberRef = doc(db, 'parties', partyId, 'members', uid);
  const partyRef = doc(db, 'parties', partyId);
  try {
    const existingMember = await getDoc(memberRef);
    if (!existingMember.exists()) return;

    const batch = writeBatch(db);
    batch.delete(memberRef);
    batch.update(partyRef, {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updatePartyPlayback(
  partyId: string,
  isPlaying: boolean,
  playbackSeconds: number,
): Promise<void> {
  const path = `parties/${partyId}`;
  try {
    await updateDoc(doc(db, 'parties', partyId), {
      isPlaying,
      playbackSeconds: clampNum(playbackSeconds, 0, 86400, 0),
      playbackUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function endWatchParty(partyId: string): Promise<void> {
  const path = `parties/${partyId}`;
  try {
    await updateDoc(doc(db, 'parties', partyId), {
      status: 'ended',
      isPlaying: false,
      playbackUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function sendPartyMessage(
  partyId: string,
  sender: UserProfile,
  text: string,
): Promise<void> {
  const cleanText = clampStr(text, 1000);
  if (!cleanText) return;
  const path = `parties/${partyId}/messages`;
  try {
    await addDoc(collection(db, 'parties', partyId, 'messages'), {
      senderId: sender.uid,
      senderName: clampStr(sender.username, 50, 'Viewer'),
      senderAvatar: clampStr(sender.avatarUrl, 500),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function inviteFriendToParty(
  sender: UserProfile,
  recipientId: string,
  party: WatchPartyItem,
): Promise<void> {
  const path = `users/${recipientId}/notifications`;
  try {
    await addDoc(collection(db, 'users', recipientId, 'notifications'), {
      recipientId,
      senderId: sender.uid,
      senderName: clampStr(sender.username, 50),
      senderAvatar: clampStr(sender.avatarUrl, 500),
      type: 'party_invite',
      title: `Watch Party Invite: ${clampStr(party.name, 60)}`,
      body: clampStr(
        `${sender.username} invited you to watch ${party.movieTitle} (Code: ${formatPartyInviteCode(party.id)}).`,
        250,
      ),
      refId: party.id,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// --- Notifications ---

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
      read: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(uid: string, unreadIds: string[]): Promise<void> {
  if (unreadIds.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    unreadIds.slice(0, 50).forEach((id) => {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchWatchPartyById(partyId: string): Promise<WatchPartyItem | null> {
  if (!partyId) return null;
  try {
    const snap = await getDoc(doc(db, 'parties', partyId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<WatchPartyItem, 'id'>) };
  } catch {
    return null;
  }
}

export async function fetchWatchPartyByInviteCode(rawInput: string): Promise<WatchPartyItem | null> {
  const normalized = normalizePartyInviteCode(rawInput);
  if (!normalized || !/^[a-zA-Z0-9_\-]{4,128}$/.test(normalized)) {
    return null;
  }
  const direct = await fetchWatchPartyById(normalized);
  if (direct) return direct;

  const trimmed = rawInput.trim();
  if (trimmed !== normalized && /^[a-zA-Z0-9_\-]{4,128}$/.test(trimmed)) {
    return fetchWatchPartyById(trimmed);
  }
  return null;
}

export async function fetchActivePublicParties(): Promise<WatchPartyItem[]> {
  const path = 'parties';
  try {
    const q = query(
      collection(db, 'parties'),
      where('visibility', '==', 'public'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WatchPartyItem, 'id'>) }))
      .filter((p) => p.status === 'active')
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
