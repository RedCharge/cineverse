export type MediaType = 'movie' | 'tv';
export type ThemeMode = 'light' | 'dark';

export type NavPage =
  | 'browse'
  | 'discover'
  | 'movies'
  | 'nollywood'
  | 'tv'
  | 'watchlist'
  | 'coming-soon'
  | 'friends'
  | 'parties'
  | 'messages'
  | 'settings'
  | 'profile'
  | 'details'
  | 'watch';

export interface TmdbMediaItem {
  id: number;
  media_type?: 'movie' | 'tv' | 'person';
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  profile_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  known_for_department?: string;
  known_for?: TmdbMediaItem[];
  runtime?: number;
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  tagline?: string;
  production_companies?: {
    id: number;
    name: string;
    logo_path: string | null;
    origin_country: string;
  }[];
  seasons?: TmdbSeasonSummary[];
}

export interface TmdbSeasonSummary {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  season_number: number;
  episode_count: number;
  air_date: string | null;
}

export interface TmdbEpisode {
  id: number;
  name: string;
  overview: string;
  episode_number: number;
  season_number: number;
  still_path: string | null;
  air_date: string | null;
  runtime: number | null;
  vote_average: number;
}

export interface TmdbSeasonDetail {
  id: number;
  name: string;
  overview: string;
  season_number: number;
  episodes: TmdbEpisode[];
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface TmdbCredits {
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
}

export interface TmdbVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  size: number;
  type: string;
  official: boolean;
  published_at: string;
}

export interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority: number;
}

export interface TmdbWatchProviderCountry {
  link?: string;
  flatrate?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
  free?: TmdbWatchProvider[];
}

export interface TmdbPaginatedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface TmdbPersonDetail {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  place_of_birth: string | null;
  profile_path: string | null;
  known_for_department: string;
  combined_credits?: {
    cast: TmdbMediaItem[];
    crew: TmdbMediaItem[];
  };
}

// --- Firestore Domain Entities ---

export interface UserProfile {
  uid: string;
  username: string;
  usernameLower: string;
  avatarUrl: string;
  xp: number;
  level: number;
  rankTitle: string;
  streakDays: number;
  weeklyWatchMinutes: number;
  weeklyGoalMinutes: number;
  moviesWatchedCount: number;
  totalMinutesWatched: number;
  favoriteGenres: number[];
  achievements: string[];
  isOnline: boolean;
  lastActiveAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface UserPrivateSettings {
  email: string;
  theme: ThemeMode;
  language: string;
  country: string;
  notifyPartyInvites: boolean;
  notifyFriendRequests: boolean;
  notifyMessages: boolean;
  privacyShowActivity: boolean;
  privacyAllowFriendRequests: boolean;
  updatedAt: unknown;
}

export interface WatchlistItem {
  id: string;
  userId: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string;
  backdropPath: string;
  releaseDate: string;
  voteAverage: number;
  genreIds: number[];
  watched: boolean;
  addedAt: unknown;
  updatedAt: unknown;
}

export interface WatchHistoryItem {
  id: string;
  userId: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  backdropPath: string;
  posterPath: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  progressPercent: number;
  durationMinutes: number;
  completed: boolean;
  trailerKey: string;
  lastWatchedAt: unknown;
}

export interface ReviewItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  rating: number;
  comment: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface FriendshipItem {
  id: string;
  users: string[];
  requesterId: string;
  recipientId: string;
  status: 'pending' | 'accepted';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ConversationItem {
  id: string;
  participants: string[];
  lastMessage: string;
  lastMessageAt: unknown;
  lastSenderId: string;
  updatedAt: unknown;
}

export interface DirectMessageItem {
  id: string;
  senderId: string;
  text: string;
  sharedTmdbId: number;
  sharedMediaType: string;
  sharedTitle: string;
  sharedPosterPath: string;
  createdAt: unknown;
}

export interface WatchPartyItem {
  id: string;
  hostId: string;
  hostName: string;
  name: string;
  description: string;
  tmdbId: number;
  mediaType: MediaType;
  movieTitle: string;
  posterPath: string;
  backdropPath: string;
  trailerKey: string;
  isPlaying: boolean;
  playbackSeconds: number;
  playbackUpdatedAt: unknown;
  visibility: 'public' | 'friends';
  memberCount: number;
  status: 'active' | 'ended';
  createdAt: unknown;
  updatedAt: unknown;
}

export interface PartyMemberItem {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string;
  role: 'host' | 'guest';
  joinedAt: unknown;
}

export interface PartyMessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  createdAt: unknown;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  type: 'friend_request' | 'friend_accepted' | 'party_invite' | 'message';
  title: string;
  body: string;
  refId: string;
  read: boolean;
  createdAt: unknown;
}

export type NollywoodCategory =
  | 'latest'
  | 'popular'
  | 'drama'
  | 'comedy'
  | 'action'
  | 'romance';

export interface NollywoodChannelInfo {
  channelId: string;
  name: string;
  handle: string;
  specialty: NollywoodCategory[];
  verified: boolean;
}

export interface NollywoodMovieItem {
  videoId: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  thumbnailUrl: string;
  thumbnailHighUrl: string;
  durationSeconds: number;
  durationFormatted: string;
  viewCount: number;
  likeCount: number;
  categories: NollywoodCategory[];
  tags: string[];
  embeddable: boolean;
  privacyStatus: string;
  sourceType: 'channel_upload' | 'youtube_search';
  updatedAt: string;
}

export interface NollywoodCatalogResponse {
  configured: boolean;
  source: 'youtube_api' | 'firestore_cache' | 'unconfigured';
  quotaLimited: boolean;
  lastSyncedAt: string | null;
  channels: NollywoodChannelInfo[];
  movies: NollywoodMovieItem[];
  message?: string;
}

export interface NollywoodVerifyResponse {
  videoId: string;
  embeddable: boolean;
  title?: string;
  authorName?: string;
  reason?: string;
}
