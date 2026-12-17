import crypto from 'node:crypto';

export type NollywoodCategory =
  | 'latest'
  | 'popular'
  | 'drama'
  | 'comedy'
  | 'action'
  | 'romance';

export interface NollywoodChannelConfig {
  channelId: string;
  name: string;
  handle: string;
  specialty: NollywoodCategory[];
  verified: boolean;
}

export interface NollywoodMovieRecord {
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

export interface NollywoodCatalogPayload {
  configured: boolean;
  source: 'youtube_api' | 'firestore_cache' | 'unconfigured';
  quotaLimited: boolean;
  lastSyncedAt: string | null;
  channels: NollywoodChannelConfig[];
  movies: NollywoodMovieRecord[];
  message?: string;
}

export interface NollywoodSyncResult {
  ok: boolean;
  configured: boolean;
  firestoreConfigured: boolean;
  quotaLimited: boolean;
  totalFetched: number;
  createdCount: number;
  updatedCount: number;
  skippedUnchangedCount: number;
  disabledCount: number;
  syncedAt: string;
  message?: string;
}

// Configurable curated list of official Nigerian movie production & distribution YouTube channels.
// Additional channels can be appended via NOLLYWOOD_YOUTUBE_CHANNELS JSON or comma-separated IDs.
export const TRUSTED_NOLLYWOOD_CHANNELS: NollywoodChannelConfig[] = [
  {
    channelId: 'UCi8vPG6uMxIjoZMhLLX2BkQ',
    name: 'Nollywoodpicturestv',
    handle: '@nollywoodpicturestv',
    specialty: ['latest', 'drama', 'romance'],
    verified: true,
  },
  {
    channelId: 'UCjcFNZE51DmSrGYBqixs0Ug',
    name: 'RuthKadiri247',
    handle: '@RuthKadiri247',
    specialty: ['latest', 'romance', 'drama'],
    verified: true,
  },
  {
    channelId: 'UCbvdwZvZgdl-pPyomEmaEfg',
    name: 'Omoni Oboli TV',
    handle: '@OmoniOboliTV',
    specialty: ['popular', 'romance', 'drama'],
    verified: true,
  },
  {
    channelId: 'UCzKrLr1ZD1uds-7c7vaSjVA',
    name: 'Uche Nancy TV',
    handle: '@uchenancytv',
    specialty: ['drama', 'comedy', 'latest'],
    verified: true,
  },
  {
    channelId: 'UCThviXLHvH8VwqxQEa4vZaw',
    name: 'Maurice Sam TV',
    handle: '@mauricesamtv',
    specialty: ['romance', 'comedy', 'popular'],
    verified: true,
  },
  {
    channelId: 'UCHY9J0IWIWht6GqIBiLidBA',
    name: 'Sonia Uche TV',
    handle: '@SoniaUcheTv',
    specialty: ['romance', 'drama', 'latest'],
    verified: true,
  },
  {
    channelId: 'UC4C40f6xwyNQ7lnPU8TmR5A',
    name: 'APATANOLLYPLAY',
    handle: '@APATANOLLYPLAY',
    specialty: ['action', 'drama', 'comedy'],
    verified: true,
  },
];

const YOUTUBE_API_BASE = 'https://www.googleapis.com/youtube/v3';
const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{20,26}$/;
const MIN_FEATURE_SECONDS = 600; // Filter out short clips / promos under 10 minutes
const MEMORY_CACHE_TTL_MS = 15 * 60 * 1000;

interface MemoryCatalogCache {
  expiresAt: number;
  movies: NollywoodMovieRecord[];
  lastSyncedAt: string;
  quotaLimited: boolean;
}

let memoryCache: MemoryCatalogCache | null = null;

interface YouTubeApiErrorShape {
  status: number;
  reason: string;
  message: string;
}

class YouTubeApiRequestError extends Error {
  status: number;
  reason: string;
  isQuotaError: boolean;

  constructor(info: YouTubeApiErrorShape) {
    super(info.message);
    this.name = 'YouTubeApiRequestError';
    this.status = info.status;
    this.reason = info.reason;
    this.isQuotaError =
      info.reason === 'quotaExceeded' ||
      info.reason === 'dailyLimitExceeded' ||
      info.reason === 'rateLimitExceeded' ||
      (info.status === 403 && info.message.toLowerCase().includes('quota'));
  }
}

export function getTrustedNollywoodChannels(): NollywoodChannelConfig[] {
  const channels = [...TRUSTED_NOLLYWOOD_CHANNELS];
  const rawOverride = process.env.NOLLYWOOD_YOUTUBE_CHANNELS?.trim();
  if (!rawOverride) return channels;

  const existingIds = new Set(channels.map((c) => c.channelId));
  if (rawOverride.startsWith('[')) {
    try {
      const parsed = JSON.parse(rawOverride) as Array<Partial<NollywoodChannelConfig>>;
      for (const entry of parsed) {
        if (entry.channelId && YOUTUBE_CHANNEL_ID_RE.test(entry.channelId) && !existingIds.has(entry.channelId)) {
          existingIds.add(entry.channelId);
          channels.push({
            channelId: entry.channelId,
            name: (entry.name || 'Authorized Nigerian Channel').slice(0, 80),
            handle: (entry.handle || '').slice(0, 60),
            specialty: Array.isArray(entry.specialty) && entry.specialty.length > 0
              ? entry.specialty
              : ['latest', 'drama'],
            verified: true,
          });
        }
      }
      return channels;
    } catch {
      // Fall through to comma-separated parsing
    }
  }

  for (const part of rawOverride.split(',')) {
    const id = part.trim();
    if (YOUTUBE_CHANNEL_ID_RE.test(id) && !existingIds.has(id)) {
      existingIds.add(id);
      channels.push({
        channelId: id,
        name: `Nollywood Channel (${id.slice(0, 8)})`,
        handle: '',
        specialty: ['latest', 'drama'],
        verified: true,
      });
    }
  }
  return channels;
}

export function isValidYouTubeVideoId(videoId: unknown): videoId is string {
  return typeof videoId === 'string' && YOUTUBE_VIDEO_ID_RE.test(videoId.trim());
}

export function parseIsoDurationSeconds(iso: string | undefined): number {
  if (!iso || typeof iso !== 'string') return 0;
  const match = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatDurationSeconds(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = Math.floor(totalSeconds % 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m`;
  }
  return `${seconds}s`;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function classifyNollywoodCategories(params: {
  title: string;
  description: string;
  tags: string[];
  publishedAt: string;
  viewCount: number;
  channelConfig?: NollywoodChannelConfig;
}): NollywoodCategory[] {
  const haystack = `${params.title} ${params.description} ${params.tags.join(' ')}`.toLowerCase();
  const categories = new Set<NollywoodCategory>();

  const ageMs = Date.now() - Date.parse(params.publishedAt || '');
  if (Number.isFinite(ageMs) && ageMs <= 45 * 24 * 3600 * 1000) {
    categories.add('latest');
  }
  if (params.viewCount >= 100_000) {
    categories.add('popular');
  }

  if (/\b(comedy|funny|hilarious|comic|laugh|sitcom|humour|humor)\b/.test(haystack)) {
    categories.add('comedy');
  }
  if (/\b(action|thriller|crime|fight|war|assassin|police|agent|mission|revenge|gang|hunter)\b/.test(haystack)) {
    categories.add('action');
  }
  if (/\b(love|romance|romantic|wedding|marriage|heart|bride|husband|wife|lover|kiss|affair)\b/.test(haystack)) {
    categories.add('romance');
  }
  if (/\b(drama|family|palace|royal|epic|village|kingship|throne|tear|betrayal|destiny)\b/.test(haystack)) {
    categories.add('drama');
  }

  if (params.channelConfig) {
    for (const s of params.channelConfig.specialty) {
      if (categories.size < 3 && (s === 'drama' || s === 'romance' || s === 'comedy' || s === 'action')) {
        categories.add(s);
      }
    }
  }

  if (!categories.has('drama') && !categories.has('comedy') && !categories.has('action') && !categories.has('romance')) {
    categories.add('drama');
  }
  if (categories.size === 1) {
    categories.add('latest');
  }

  return Array.from(categories);
}

async function youtubeApiGet<T>(endpoint: string, params: Record<string, string>, apiKey: string): Promise<T> {
  const url = new URL(`${YOUTUBE_API_BASE}/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== '') url.searchParams.set(key, value);
  }
  url.searchParams.set('key', apiKey);

  const response = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    let reason = 'http_error';
    let message = `YouTube API returned HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as {
        error?: { message?: string; errors?: Array<{ reason?: string }> };
      };
      reason = errBody.error?.errors?.[0]?.reason || reason;
      message = errBody.error?.message || message;
    } catch {
      // Ignore JSON parse errors
    }
    throw new YouTubeApiRequestError({ status: response.status, reason, message });
  }

  return (await response.json()) as T;
}

interface YouTubeChannelsResponse {
  items?: Array<{
    id?: string;
    snippet?: { title?: string };
    contentDetails?: { relatedPlaylists?: { uploads?: string } };
  }>;
}

interface YouTubePlaylistItemsResponse {
  items?: Array<{
    snippet?: {
      publishedAt?: string;
      channelId?: string;
      title?: string;
      resourceId?: { videoId?: string };
    };
    contentDetails?: { videoId?: string };
  }>;
}

interface YouTubeSearchResponse {
  items?: Array<{
    id?: { videoId?: string };
    snippet?: { channelId?: string; title?: string };
  }>;
}

interface YouTubeVideosResponse {
  items?: Array<{
    id?: string;
    snippet?: {
      publishedAt?: string;
      channelId?: string;
      title?: string;
      description?: string;
      tags?: string[];
      thumbnails?: {
        maxres?: { url?: string };
        standard?: { url?: string };
        high?: { url?: string };
        medium?: { url?: string };
        default?: { url?: string };
      };
      channelTitle?: string;
      liveBroadcastContent?: string;
    };
    contentDetails?: {
      duration?: string;
    };
    statistics?: {
      viewCount?: string;
      likeCount?: string;
    };
    status?: {
      uploadStatus?: string;
      privacyStatus?: string;
      embeddable?: boolean;
    };
  }>;
}

function hydrateYouTubeVideo(
  item: NonNullable<YouTubeVideosResponse['items']>[number],
  channelMap: Map<string, NollywoodChannelConfig>,
  sourceMap: Map<string, 'channel_upload' | 'youtube_search'>,
  nowIso: string,
): NollywoodMovieRecord | null {
  const videoId = item.id?.trim() || '';
  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return null;

  const status = item.status;
  if (!status?.embeddable) return null;
  if (status.privacyStatus !== 'public') return null;
  if (status.uploadStatus && status.uploadStatus !== 'processed') return null;
  if (item.snippet?.liveBroadcastContent && item.snippet.liveBroadcastContent !== 'none') return null;

  const durationSeconds = parseIsoDurationSeconds(item.contentDetails?.duration);
  if (durationSeconds < MIN_FEATURE_SECONDS) return null;

  const title = sanitizeText(item.snippet?.title, 180);
  if (!title) return null;
  if (/#shorts\b/i.test(title)) return null;

  const channelId = sanitizeText(item.snippet?.channelId, 64);
  const channelCfg = channelMap.get(channelId);
  const channelTitle = sanitizeText(item.snippet?.channelTitle || channelCfg?.name, 100) || 'Nollywood Official';
  const description = sanitizeText(item.snippet?.description, 1200);
  const publishedAt = sanitizeText(item.snippet?.publishedAt, 40) || nowIso;

  const thumbs = item.snippet?.thumbnails;
  const thumbnailUrl =
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const thumbnailHighUrl =
    thumbs?.maxres?.url ||
    thumbs?.standard?.url ||
    thumbs?.high?.url ||
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const viewCount = Math.max(0, Number(item.statistics?.viewCount || 0) || 0);
  const likeCount = Math.max(0, Number(item.statistics?.likeCount || 0) || 0);
  const tags = Array.isArray(item.snippet?.tags)
    ? item.snippet!.tags!.slice(0, 12).map((t) => sanitizeText(t, 40)).filter(Boolean)
    : [];

  return {
    videoId,
    title,
    description,
    channelId,
    channelTitle,
    publishedAt,
    thumbnailUrl,
    thumbnailHighUrl,
    durationSeconds,
    durationFormatted: formatDurationSeconds(durationSeconds),
    viewCount,
    likeCount,
    categories: classifyNollywoodCategories({
      title,
      description,
      tags,
      publishedAt,
      viewCount,
      channelConfig: channelCfg,
    }),
    tags,
    embeddable: true,
    privacyStatus: status.privacyStatus || 'public',
    sourceType: sourceMap.get(videoId) || 'channel_upload',
    updatedAt: nowIso,
  };
}

async function fetchVideosByIds(
  ids: string[],
  apiKey: string,
): Promise<NonNullable<YouTubeVideosResponse['items']>> {
  const uniqueIds = Array.from(new Set(ids.filter((id) => YOUTUBE_VIDEO_ID_RE.test(id))));
  const results: NonNullable<YouTubeVideosResponse['items']> = [];

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const res = await youtubeApiGet<YouTubeVideosResponse>(
      'videos',
      {
        part: 'snippet,contentDetails,statistics,status',
        id: chunk.join(','),
      },
      apiKey,
    );
    if (Array.isArray(res.items)) {
      results.push(...res.items);
    }
  }
  return results;
}

export async function fetchNollywoodMoviesFromYouTubeApi(options?: {
  searchQuery?: string;
  includeCategorySearches?: boolean;
}): Promise<{
  movies: NollywoodMovieRecord[];
  quotaLimited: boolean;
  errorMessage?: string;
}> {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    return {
      movies: [],
      quotaLimited: false,
      errorMessage: 'YOUTUBE_API_KEY is not configured on the server.',
    };
  }

  const channels = getTrustedNollywoodChannels();
  const channelMap = new Map<string, NollywoodChannelConfig>(channels.map((c) => [c.channelId, c]));
  const sourceMap = new Map<string, 'channel_upload' | 'youtube_search'>();
  const candidateIds: string[] = [];
  const nowIso = new Date().toISOString();
  let quotaLimited = false;

  try {
    // 1. If a user search query is passed, search newly published & embeddable Nigerian movies first
    const cleanQuery = sanitizeText(options?.searchQuery, 90);
    if (cleanQuery) {
      const searchRes = await youtubeApiGet<YouTubeSearchResponse>(
        'search',
        {
          part: 'snippet',
          type: 'video',
          videoEmbeddable: 'true',
          videoDuration: 'long',
          regionCode: 'NG',
          relevanceLanguage: 'en',
          maxResults: '25',
          order: 'relevance',
          q: `${cleanQuery} nollywood full movie`,
        },
        apiKey,
      );
      for (const item of searchRes.items || []) {
        const vid = item.id?.videoId?.trim();
        if (vid && YOUTUBE_VIDEO_ID_RE.test(vid)) {
          candidateIds.push(vid);
          if (!sourceMap.has(vid)) {
            sourceMap.set(vid, channelMap.has(item.snippet?.channelId || '') ? 'channel_upload' : 'youtube_search');
          }
        }
      }
    } else {
      // 2. Retrieve uploads playlists for all configured trusted Nigerian movie channels (1 quota unit)
      const chRes = await youtubeApiGet<YouTubeChannelsResponse>(
        'channels',
        {
          part: 'contentDetails,snippet',
          id: channels.map((c) => c.channelId).join(','),
          maxResults: String(Math.min(50, channels.length)),
        },
        apiKey,
      );

      const playlistIds = (chRes.items || [])
        .map((c) => c.contentDetails?.relatedPlaylists?.uploads)
        .filter((pid): pid is string => Boolean(pid));

      const playlistResults = await Promise.allSettled(
        playlistIds.map((playlistId) =>
          youtubeApiGet<YouTubePlaylistItemsResponse>(
            'playlistItems',
            {
              part: 'snippet,contentDetails',
              playlistId,
              maxResults: '12',
            },
            apiKey,
          ),
        ),
      );

      for (const res of playlistResults) {
        if (res.status === 'fulfilled') {
          for (const item of res.value.items || []) {
            const vid = (item.contentDetails?.videoId || item.snippet?.resourceId?.videoId || '').trim();
            if (vid && YOUTUBE_VIDEO_ID_RE.test(vid)) {
              candidateIds.push(vid);
              sourceMap.set(vid, 'channel_upload');
            }
          }
        } else if (res.reason instanceof YouTubeApiRequestError && res.reason.isQuotaError) {
          quotaLimited = true;
        }
      }

      // 3. Also discover newly published embeddable Nigerian movies from official uploads
      if (options?.includeCategorySearches !== false && !quotaLimited) {
        const searchQueries = [
          'latest nigerian nollywood full movie 2025 OR 2026',
          'nollywood action comedy romance full movie',
        ];
        const searchSettled = await Promise.allSettled(
          searchQueries.map((q) =>
            youtubeApiGet<YouTubeSearchResponse>(
              'search',
              {
                part: 'snippet',
                type: 'video',
                videoEmbeddable: 'true',
                videoDuration: 'long',
                regionCode: 'NG',
                order: 'date',
                maxResults: '15',
                q,
              },
              apiKey,
            ),
          ),
        );

        for (const sr of searchSettled) {
          if (sr.status === 'fulfilled') {
            for (const item of sr.value.items || []) {
              const vid = item.id?.videoId?.trim();
              if (vid && YOUTUBE_VIDEO_ID_RE.test(vid)) {
                candidateIds.push(vid);
                if (!sourceMap.has(vid)) {
                  sourceMap.set(
                    vid,
                    channelMap.has(item.snippet?.channelId || '') ? 'channel_upload' : 'youtube_search',
                  );
                }
              }
            }
          } else if (sr.reason instanceof YouTubeApiRequestError && sr.reason.isQuotaError) {
            quotaLimited = true;
          }
        }
      }
    }

    if (candidateIds.length === 0) {
      return { movies: [], quotaLimited };
    }

    const rawVideos = await fetchVideosByIds(candidateIds, apiKey);
    const hydrated: NollywoodMovieRecord[] = [];
    const seen = new Set<string>();

    for (const raw of rawVideos) {
      const record = hydrateYouTubeVideo(raw, channelMap, sourceMap, nowIso);
      if (record && !seen.has(record.videoId)) {
        seen.add(record.videoId);
        hydrated.push(record);
      }
    }

    // Sort newest first by default
    hydrated.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    return { movies: hydrated, quotaLimited };
  } catch (err) {
    if (err instanceof YouTubeApiRequestError) {
      return {
        movies: [],
        quotaLimited: err.isQuotaError,
        errorMessage: err.isQuotaError
          ? 'YouTube Data API daily quota reached. Serving cached Nollywood listings.'
          : err.message,
      };
    }
    return {
      movies: [],
      quotaLimited: false,
      errorMessage: err instanceof Error ? err.message : 'Failed to communicate with YouTube Data API.',
    };
  }
}

export async function verifyYouTubeVideoEmbeddable(videoId: string): Promise<{
  videoId: string;
  embeddable: boolean;
  title?: string;
  authorName?: string;
  reason?: string;
}> {
  if (!isValidYouTubeVideoId(videoId)) {
    return { videoId: String(videoId || ''), embeddable: false, reason: 'Invalid YouTube video ID.' };
  }

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey) {
    try {
      const items = await fetchVideosByIds([videoId], apiKey);
      const item = items[0];
      if (!item) {
        return { videoId, embeddable: false, reason: 'Video unavailable or removed from YouTube.' };
      }
      if (item.status?.privacyStatus !== 'public') {
        return { videoId, embeddable: false, reason: 'This video is private or unavailable.' };
      }
      if (!item.status?.embeddable) {
        return {
          videoId,
          embeddable: false,
          title: sanitizeText(item.snippet?.title, 180),
          authorName: sanitizeText(item.snippet?.channelTitle, 100),
          reason: 'The uploader restricted embedded playback for this video.',
        };
      }
      return {
        videoId,
        embeddable: true,
        title: sanitizeText(item.snippet?.title, 180),
        authorName: sanitizeText(item.snippet?.channelTitle, 100),
      };
    } catch {
      // Fall back to public oEmbed check
    }
  }

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(7000) });
    if (res.status === 401 || res.status === 403) {
      return {
        videoId,
        embeddable: false,
        reason: 'Embedding is disabled by the channel owner.',
      };
    }
    if (res.status === 404 || res.status === 400) {
      return {
        videoId,
        embeddable: false,
        reason: 'This video is unavailable or private on YouTube.',
      };
    }
    if (!res.ok) {
      return { videoId, embeddable: true };
    }
    const data = (await res.json()) as { title?: string; author_name?: string };
    return {
      videoId,
      embeddable: true,
      title: sanitizeText(data.title, 180),
      authorName: sanitizeText(data.author_name, 100),
    };
  } catch {
    return { videoId, embeddable: true };
  }
}

// --- Zero-Dependency Firestore REST & Service Account Auth (Vercel-Compatible) ---

interface FirestoreConfig {
  projectId: string;
  databaseId: string;
  clientEmail: string;
  privateKey: string;
  hasServiceAccount: boolean;
}

function getFirestoreServerConfig(): FirestoreConfig {
  const projectId = (process.env.FIREBASE_PROJECT_ID || 'cineverse-cf126').trim();
  const databaseId = (process.env.FIREBASE_DATABASE_ID || '(default)').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  return {
    projectId,
    databaseId,
    clientEmail,
    privateKey,
    hasServiceAccount: Boolean(projectId && clientEmail && privateKey),
  };
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleServiceAccountAccessToken(cfg: FirestoreConfig): Promise<string | null> {
  if (!cfg.hasServiceAccount) return null;
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
    return cachedAccessToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: cfg.clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    }),
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsignedJwt);
  const signature = base64UrlEncode(signer.sign(cfg.privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(10000),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed (${tokenRes.status})`);
  }

  const tokenData = (await tokenRes.json()) as { access_token: string; expires_in?: number };
  cachedAccessToken = {
    token: tokenData.access_token,
    expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
  };
  return cachedAccessToken.token;
}

type FirestoreFieldValue =
  | { stringValue: string }
  | { integerValue: string }
  | { booleanValue: boolean }
  | { timestampValue: string }
  | { arrayValue: { values?: FirestoreFieldValue[] } };

interface FirestoreDocumentPayload {
  name?: string;
  fields?: Record<string, FirestoreFieldValue>;
}

function toFirestoreFields(movie: NollywoodMovieRecord): Record<string, FirestoreFieldValue> {
  return {
    videoId: { stringValue: movie.videoId },
    title: { stringValue: movie.title },
    description: { stringValue: movie.description },
    channelId: { stringValue: movie.channelId },
    channelTitle: { stringValue: movie.channelTitle },
    publishedAt: { stringValue: movie.publishedAt },
    thumbnailUrl: { stringValue: movie.thumbnailUrl },
    thumbnailHighUrl: { stringValue: movie.thumbnailHighUrl },
    durationSeconds: { integerValue: String(Math.round(movie.durationSeconds)) },
    durationFormatted: { stringValue: movie.durationFormatted },
    viewCount: { integerValue: String(Math.round(movie.viewCount)) },
    likeCount: { integerValue: String(Math.round(movie.likeCount)) },
    categories: {
      arrayValue: {
        values: movie.categories.map((c) => ({ stringValue: c })),
      },
    },
    tags: {
      arrayValue: {
        values: movie.tags.map((t) => ({ stringValue: t })),
      },
    },
    embeddable: { booleanValue: movie.embeddable },
    privacyStatus: { stringValue: movie.privacyStatus },
    sourceType: { stringValue: movie.sourceType },
    updatedAt: { timestampValue: movie.updatedAt || new Date().toISOString() },
  };
}

function readStringField(fields: Record<string, FirestoreFieldValue>, key: string): string {
  const val = fields[key];
  if (!val) return '';
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return val.timestampValue;
  return '';
}

function readNumberField(fields: Record<string, FirestoreFieldValue>, key: string): number {
  const val = fields[key];
  if (!val) return 0;
  if ('integerValue' in val) return Number(val.integerValue) || 0;
  return 0;
}

function readBoolField(fields: Record<string, FirestoreFieldValue>, key: string): boolean {
  const val = fields[key];
  if (!val) return false;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  return false;
}

function readStringArrayField(fields: Record<string, FirestoreFieldValue>, key: string): string[] {
  const val = fields[key];
  if (!val || !('arrayValue' in val)) return [];
  return (val.arrayValue.values || [])
    .map((item) => ('stringValue' in item ? item.stringValue : ''))
    .filter(Boolean);
}

function fromFirestoreDocument(doc: FirestoreDocumentPayload): NollywoodMovieRecord | null {
  const fields = doc.fields;
  if (!fields) return null;
  const videoId = readStringField(fields, 'videoId');
  if (!YOUTUBE_VIDEO_ID_RE.test(videoId)) return null;

  const validCats = new Set<NollywoodCategory>([
    'latest',
    'popular',
    'drama',
    'comedy',
    'action',
    'romance',
  ]);
  const categories = readStringArrayField(fields, 'categories').filter((c): c is NollywoodCategory =>
    validCats.has(c as NollywoodCategory),
  );

  return {
    videoId,
    title: readStringField(fields, 'title'),
    description: readStringField(fields, 'description'),
    channelId: readStringField(fields, 'channelId'),
    channelTitle: readStringField(fields, 'channelTitle'),
    publishedAt: readStringField(fields, 'publishedAt'),
    thumbnailUrl: readStringField(fields, 'thumbnailUrl'),
    thumbnailHighUrl: readStringField(fields, 'thumbnailHighUrl'),
    durationSeconds: readNumberField(fields, 'durationSeconds'),
    durationFormatted: readStringField(fields, 'durationFormatted'),
    viewCount: readNumberField(fields, 'viewCount'),
    likeCount: readNumberField(fields, 'likeCount'),
    categories: categories.length > 0 ? categories : ['drama'],
    tags: readStringArrayField(fields, 'tags'),
    embeddable: readBoolField(fields, 'embeddable'),
    privacyStatus: readStringField(fields, 'privacyStatus') || 'public',
    sourceType:
      readStringField(fields, 'sourceType') === 'youtube_search' ? 'youtube_search' : 'channel_upload',
    updatedAt: readStringField(fields, 'updatedAt') || new Date().toISOString(),
  };
}

export async function fetchNollywoodFromFirestoreRest(): Promise<NollywoodMovieRecord[]> {
  const cfg = getFirestoreServerConfig();
  if (!cfg.projectId) return [];

  try {
    const token = await getGoogleServiceAccountAccessToken(cfg);
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.databaseId)}/documents:runQuery`;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'nollywood_movies' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'embeddable' },
              op: 'EQUAL',
              value: { booleanValue: true },
            },
          },
          limit: 60,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{ document?: FirestoreDocumentPayload }>;
    const movies: NollywoodMovieRecord[] = [];
    for (const row of rows) {
      if (row.document) {
        const parsed = fromFirestoreDocument(row.document);
        if (parsed && parsed.embeddable) movies.push(parsed);
      }
    }
    movies.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    return movies;
  } catch {
    return [];
  }
}

async function upsertMovieInFirestoreRest(
  movie: NollywoodMovieRecord,
  cfg: FirestoreConfig,
  token: string,
): Promise<boolean> {
  const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.databaseId)}/documents/nollywood_movies/${encodeURIComponent(movie.videoId)}`;
  const res = await fetch(docUrl, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: toFirestoreFields(movie),
    }),
    signal: AbortSignal.timeout(10000),
  });
  return res.ok;
}

function hasMetadataChanged(existing: NollywoodMovieRecord, incoming: NollywoodMovieRecord): boolean {
  if (existing.title !== incoming.title) return true;
  if (existing.description !== incoming.description) return true;
  if (existing.embeddable !== incoming.embeddable) return true;
  if (existing.privacyStatus !== incoming.privacyStatus) return true;
  if (existing.thumbnailUrl !== incoming.thumbnailUrl) return true;
  if (Math.abs(existing.viewCount - incoming.viewCount) >= 500) return true;
  if (existing.categories.join(',') !== incoming.categories.join(',')) return true;
  return false;
}

export async function syncNollywoodCatalog(): Promise<NollywoodSyncResult> {
  const syncedAt = new Date().toISOString();
  const hasApiKey = Boolean(process.env.YOUTUBE_API_KEY?.trim());
  const cfg = getFirestoreServerConfig();

  if (!hasApiKey) {
    return {
      ok: false,
      configured: false,
      firestoreConfigured: cfg.hasServiceAccount,
      quotaLimited: false,
      totalFetched: 0,
      createdCount: 0,
      updatedCount: 0,
      skippedUnchangedCount: 0,
      disabledCount: 0,
      syncedAt,
      message: 'YOUTUBE_API_KEY is not configured in server environment variables.',
    };
  }

  const fetched = await fetchNollywoodMoviesFromYouTubeApi({ includeCategorySearches: true });
  const existingList = await fetchNollywoodFromFirestoreRest();
  const existingMap = new Map(existingList.map((m) => [m.videoId, m]));

  // Refresh in-process warm cache whenever live API succeeds
  if (fetched.movies.length > 0) {
    memoryCache = {
      expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
      movies: fetched.movies,
      lastSyncedAt: syncedAt,
      quotaLimited: fetched.quotaLimited,
    };
  }

  if (!cfg.hasServiceAccount) {
    return {
      ok: fetched.movies.length > 0 || !fetched.errorMessage,
      configured: true,
      firestoreConfigured: false,
      quotaLimited: fetched.quotaLimited,
      totalFetched: fetched.movies.length,
      createdCount: 0,
      updatedCount: 0,
      skippedUnchangedCount: 0,
      disabledCount: 0,
      syncedAt,
      message:
        fetched.errorMessage ||
        'YouTube catalog refreshed in memory. Add FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to persist updates to Firestore.',
    };
  }

  let token: string | null = null;
  try {
    token = await getGoogleServiceAccountAccessToken(cfg);
  } catch (err) {
    return {
      ok: false,
      configured: true,
      firestoreConfigured: true,
      quotaLimited: fetched.quotaLimited,
      totalFetched: fetched.movies.length,
      createdCount: 0,
      updatedCount: 0,
      skippedUnchangedCount: 0,
      disabledCount: 0,
      syncedAt,
      message: err instanceof Error ? err.message : 'Failed to authenticate Firestore service account.',
    };
  }

  if (!token) {
    return {
      ok: false,
      configured: true,
      firestoreConfigured: false,
      quotaLimited: fetched.quotaLimited,
      totalFetched: fetched.movies.length,
      createdCount: 0,
      updatedCount: 0,
      skippedUnchangedCount: 0,
      disabledCount: 0,
      syncedAt,
      message: 'Service account token unavailable.',
    };
  }

  let createdCount = 0;
  let updatedCount = 0;
  let skippedUnchangedCount = 0;
  let disabledCount = 0;

  for (const movie of fetched.movies) {
    const prev = existingMap.get(movie.videoId);
    if (!prev) {
      const ok = await upsertMovieInFirestoreRest(movie, cfg, token);
      if (ok) createdCount += 1;
    } else if (hasMetadataChanged(prev, movie)) {
      const ok = await upsertMovieInFirestoreRest(movie, cfg, token);
      if (ok) updatedCount += 1;
    } else {
      skippedUnchangedCount += 1;
    }
  }

  // Re-verify existing cached items not in current batch to flag private/non-embeddable videos
  const fetchedSet = new Set(fetched.movies.map((m) => m.videoId));
  const missingIds = existingList
    .filter((m) => !fetchedSet.has(m.videoId))
    .slice(0, 50)
    .map((m) => m.videoId);

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (apiKey && missingIds.length > 0 && !fetched.quotaLimited) {
    try {
      const rawExisting = await fetchVideosByIds(missingIds, apiKey);
      const rawMap = new Map(rawExisting.map((v) => [v.id || '', v]));
      for (const id of missingIds) {
        const raw = rawMap.get(id);
        const prev = existingMap.get(id);
        if (!prev) continue;
        const stillPlayable =
          raw &&
          raw.status?.embeddable === true &&
          raw.status?.privacyStatus === 'public' &&
          raw.status?.uploadStatus === 'processed';
        if (!stillPlayable) {
          const ok = await upsertMovieInFirestoreRest(
            { ...prev, embeddable: false, privacyStatus: raw?.status?.privacyStatus || 'unavailable', updatedAt: syncedAt },
            cfg,
            token,
          );
          if (ok) disabledCount += 1;
        }
      }
    } catch {
      // Do not fail sync if cleanup verification hits quota
    }
  }

  return {
    ok: true,
    configured: true,
    firestoreConfigured: true,
    quotaLimited: fetched.quotaLimited,
    totalFetched: fetched.movies.length,
    createdCount,
    updatedCount,
    skippedUnchangedCount,
    disabledCount,
    syncedAt,
    message: fetched.errorMessage,
  };
}

export async function getNollywoodCatalog(options?: {
  searchQuery?: string;
  category?: NollywoodCategory | 'all';
}): Promise<NollywoodCatalogPayload> {
  const channels = getTrustedNollywoodChannels();
  const hasApiKey = Boolean(process.env.YOUTUBE_API_KEY?.trim());
  const cleanSearch = sanitizeText(options?.searchQuery, 90);
  const category = options?.category || 'all';

  let movies: NollywoodMovieRecord[] = [];
  let source: NollywoodCatalogPayload['source'] = 'unconfigured';
  let quotaLimited = false;
  let lastSyncedAt: string | null = null;
  let message: string | undefined;

  // Serve from Firestore cache first when no live search query or as fallback
  const firestoreMovies = await fetchNollywoodFromFirestoreRest();
  if (firestoreMovies.length > 0) {
    movies = firestoreMovies;
    source = 'firestore_cache';
    lastSyncedAt = firestoreMovies[0]?.updatedAt || null;
  }

  if (cleanSearch && hasApiKey) {
    const searchRes = await fetchNollywoodMoviesFromYouTubeApi({
      searchQuery: cleanSearch,
      includeCategorySearches: false,
    });
    if (searchRes.movies.length > 0) {
      movies = searchRes.movies;
      source = 'youtube_api';
      lastSyncedAt = new Date().toISOString();
    }
    quotaLimited = searchRes.quotaLimited;
    message = searchRes.errorMessage;
  } else if (hasApiKey) {
    const cacheValid = memoryCache && memoryCache.expiresAt > Date.now() && memoryCache.movies.length > 0;
    if (cacheValid && memoryCache) {
      movies = mergeDeduplicatedMovies(memoryCache.movies, firestoreMovies);
      source = 'youtube_api';
      lastSyncedAt = memoryCache.lastSyncedAt;
      quotaLimited = memoryCache.quotaLimited;
    } else {
      const liveRes = await fetchNollywoodMoviesFromYouTubeApi({ includeCategorySearches: true });
      quotaLimited = liveRes.quotaLimited;
      message = liveRes.errorMessage;
      if (liveRes.movies.length > 0) {
        lastSyncedAt = new Date().toISOString();
        memoryCache = {
          expiresAt: Date.now() + MEMORY_CACHE_TTL_MS,
          movies: liveRes.movies,
          lastSyncedAt,
          quotaLimited,
        };
        movies = mergeDeduplicatedMovies(liveRes.movies, firestoreMovies);
        source = 'youtube_api';
      }
    }
  } else if (firestoreMovies.length === 0) {
    message =
      'YouTube Data API v3 is not yet configured on the server. Add YOUTUBE_API_KEY in Vercel environment variables to fetch live Nollywood movies from authorized Nigerian channels.';
  }

  // Apply search/category filtering safely
  let filtered = movies.filter((m) => m.embeddable && YOUTUBE_VIDEO_ID_RE.test(m.videoId));

  if (cleanSearch) {
    const tokens = cleanSearch.toLowerCase().split(/\s+/).filter(Boolean);
    filtered = filtered.filter((m) => {
      const hay = `${m.title} ${m.channelTitle} ${m.description} ${m.tags.join(' ')}`.toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }

  if (category !== 'all') {
    if (category === 'popular') {
      filtered = [...filtered].sort((a, b) => b.viewCount - a.viewCount);
    } else if (category === 'latest') {
      filtered = [...filtered].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } else {
      filtered = filtered.filter((m) => m.categories.includes(category));
    }
  }

  return {
    configured: hasApiKey,
    source,
    quotaLimited,
    lastSyncedAt,
    channels,
    movies: filtered,
    message,
  };
}

function mergeDeduplicatedMovies(
  primary: NollywoodMovieRecord[],
  secondary: NollywoodMovieRecord[],
): NollywoodMovieRecord[] {
  const map = new Map<string, NollywoodMovieRecord>();
  for (const item of secondary) {
    if (item.embeddable) map.set(item.videoId, item);
  }
  for (const item of primary) {
    if (item.embeddable) map.set(item.videoId, item);
  }
  return Array.from(map.values()).sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
}
