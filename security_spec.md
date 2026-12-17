# CineVerse Firestore Security Specification

## 1. Data Invariants
1. **Profile Identity**: A document in `/users/{userId}` can only be created or modified when `request.auth.uid == userId` and `uid == userId`, with `createdAt == request.time` on creation and immutable `createdAt`/`uid` on update.
2. **PII Isolation**: `/users/{userId}/private/{docId}` (email, privacy preferences, notification preferences, country/language) is strictly readable and writable only by `userId == request.auth.uid`.
3. **Personal Watchlist & History**: `/users/{userId}/watchlist/{itemId}` and `/users/{userId}/history/{itemId}` can only be read, created, updated, or deleted by `userId == request.auth.uid`, and `data.userId` must equal `userId`.
4. **Reviews Ownership**: `/reviews/{reviewId}` requires `authorId == request.auth.uid` on create/update/delete, and `authorId` is immutable.
5. **Friendship Symmetry & State Machine**: `/friendships/{friendshipId}` can only be read by users listed in `users`. Creation requires `requesterId == request.auth.uid` and `status == 'pending'`. Only `recipientId` can transition `status` from `'pending'` to `'accepted'`.
6. **Conversation Master Gate**: `/conversations/{conversationId}/messages/{messageId}` requires checking the parent `/conversations/{conversationId}` document so only participants (`request.auth.uid in parent.data.participants`) can read or post messages, and `senderId == request.auth.uid`.
7. **Watch Party Master Gate**:
   - `/parties/{partyId}` can only be updated for playback state (`isPlaying`, `playbackSeconds`, `playbackUpdatedAt`) or metadata by the `hostId`, or for `memberCount` adjustments when joining/leaving.
   - `/parties/{partyId}/members/{memberId}` requires `memberId == request.auth.uid` to join/leave (or `hostId` to remove), and `role == 'host'` only if `request.auth.uid == party.hostId`.
   - `/parties/{partyId}/messages/{messageId}` requires membership in `/parties/{partyId}/members/$(request.auth.uid)` or being the party `hostId`.
8. **Notification Delivery**: `/users/{userId}/notifications/{notificationId}` can only be read/updated/deleted by `userId`. Any signed-in user may create a notification for `userId` only if `senderId == request.auth.uid`, `recipientId == userId`, `read == false`, and `createdAt == request.time`.
9. **Nollywood Read-Only Catalog**: `/nollywood_movies/{videoId}` is strictly server-written (`allow create, update, delete: if false` for clients) and only returns `embeddable == true` records on bounded (`limit <= 60`) list queries or individual gets.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile**: Creating `/users/u1` with `{ ...validProfile, isAdmin: true }` -> `PERMISSION_DENIED`.
2. **Identity Spoofing on Profile**: Creating `/users/u2` while signed in as `u1` -> `PERMISSION_DENIED`.
3. **PII Snooping**: Reading `/users/u2/private/settings` while signed in as `u1` -> `PERMISSION_DENIED`.
4. **Client Timestamp Forgery**: Creating a watchlist item with `addedAt` set to a past client timestamp instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
5. **Immutable Field Tampering**: Updating `/reviews/r1` to change `authorId` -> `PERMISSION_DENIED`.
6. **Self-Accepting Friend Request**: Requester `u1` updating `/friendships/u1_u2` to `status: 'accepted'` -> `PERMISSION_DENIED`.
7. **Stranger Reading Private Messages**: User `u3` querying `/conversations/u1_u2/messages` -> `PERMISSION_DENIED`.
8. **Spoofed Message Sender**: User `u1` posting to `/conversations/u1_u2/messages` with `senderId: 'u2'` -> `PERMISSION_DENIED`.
9. **Unauthorized Party Playback Hijack**: Non-host guest `u2` updating `isPlaying` on `/parties/p1` -> `PERMISSION_DENIED`.
10. **Non-Member Party Chat Injection**: User `u3` not in `/parties/p1/members` posting to `/parties/p1/messages` -> `PERMISSION_DENIED`.
11. **Oversized Payload (Denial of Wallet)**: Creating a review with a 5,000-char `comment` or 300-char document ID -> `PERMISSION_DENIED`.
12. **Fake Notification Read Spoof**: User `u1` creating a notification in `/users/u2/notifications` with `senderId: 'u3'` or `read: true` -> `PERMISSION_DENIED`.
13. **Client Nollywood Catalog Tampering**: Any client attempting to create/update `/nollywood_movies/abc12345678` or list non-embeddable entries without bounded limit -> `PERMISSION_DENIED`.

