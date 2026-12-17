/**
 * CineVerse Firestore Security Rules Verification Suite (Dirty Dozen)
 * Run against Firebase Emulator Suite using @firebase/rules-unit-testing when emulators are active.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  description: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Shadow Field Injection on Profile',
    collectionPath: '/users/u1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Payload includes unauthorized ghost field isAdmin: true rejected by hasOnly().',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Profile',
    collectionPath: '/users/u2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'User u1 attempting to create profile document for u2 is blocked by isOwner(userId).',
  },
  {
    id: 3,
    name: 'PII Snooping',
    collectionPath: '/users/u2/private/settings',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    description: 'User u1 reading u2 private settings/email is blocked by owner-only isolation.',
  },
  {
    id: 4,
    name: 'Client Timestamp Forgery',
    collectionPath: '/users/u1/watchlist/movie_550',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Client-provided addedAt timestamp rejected because addedAt == request.time is enforced.',
  },
  {
    id: 5,
    name: 'Immutable Field Tampering',
    collectionPath: '/reviews/r1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Updating authorId on an existing review is blocked by immutability and affectedKeys().',
  },
  {
    id: 6,
    name: 'Self-Accepting Friend Request',
    collectionPath: '/friendships/u1_u2',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Requester u1 cannot set status to accepted; only recipientId can accept.',
  },
  {
    id: 7,
    name: 'Stranger Reading Private Messages',
    collectionPath: '/conversations/u1_u2/messages',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    description: 'User u3 not in parent conversation participants is rejected by Master Gate get().',
  },
  {
    id: 8,
    name: 'Spoofed Message Sender',
    collectionPath: '/conversations/u1_u2/messages/m1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Participant u1 sending message with senderId: u2 is blocked.',
  },
  {
    id: 9,
    name: 'Unauthorized Party Playback Hijack',
    collectionPath: '/parties/p1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    description: 'Guest u2 attempting to alter isPlaying or playbackSeconds is blocked.',
  },
  {
    id: 10,
    name: 'Non-Member Party Chat Injection',
    collectionPath: '/parties/p1/messages/m1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Non-member u3 posting to party chat is blocked by Master Gate exists().',
  },
  {
    id: 11,
    name: 'Oversized Payload (Denial of Wallet)',
    collectionPath: '/reviews/r2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Review comment > 1000 chars or ID > 128 chars is rejected by size() guards.',
  },
  {
    id: 12,
    name: 'Fake Notification Read Spoof',
    collectionPath: '/users/u2/notifications/n1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Notification with spoofed senderId or pre-marked read: true is rejected.',
  },
  {
    id: 13,
    name: 'Client Nollywood Catalog Tampering',
    collectionPath: '/nollywood_movies/ooWFP_nmmrY',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    description: 'Client write to server-managed nollywood_movies catalog is unconditionally rejected.',
  },
];
