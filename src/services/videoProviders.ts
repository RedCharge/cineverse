import type { MediaType } from '../types/cineverse';

export interface ValidatedPlaybackParams {
  mediaType: MediaType;
  tmdbId: number;
  seasonNumber: number;
  episodeNumber: number;
}

export interface VidFastTelemetry {
  currentTimeSeconds?: number;
  durationSeconds?: number;
  progressPercent?: number;
  eventName?: string;
}

export type StreamServerId = 'vidfast' | 'videasy';

export interface StreamServerOption {
  id: StreamServerId;
  label: string;
}

export interface ProviderSecurityProfile {
  id: StreamServerId;
  label: string;
  origin: string;
  /**
   * Strictest practical sandbox permissions that still allow HLS/EME video players
   * to run without exposing parent navigation or pop-ups:
   * - OMITS: allow-popups, allow-popups-to-escape-sandbox, allow-top-navigation,
   *          allow-top-navigation-by-user-activation, allow-modals
   * - TRADE-OFF: allow-scripts + allow-same-origin are required so VidFast/VidEasy
   *   players can run MSE/HLS scripts, DRM/EME, and storage on their own origin.
   *   Cross-origin isolation still prevents access to the host app DOM/storage.
   */
  sandbox: string;
  allow: string;
  referrerPolicy: React.HTMLAttributeReferrerPolicy;
  tradeOffNote: string;
}

export const STREAM_SERVERS: StreamServerOption[] = [
  { id: 'vidfast', label: 'VidFast' },
  { id: 'videasy', label: 'VidEasy' },
];

export const VIDFAST_ORIGIN = 'https://vidfast.vc';
export const VIDEASY_ORIGIN = 'https://vidnest.pro';
export const VIDEASY_TELEMETRY_ORIGIN = 'https://videasy.xyz';

export const ALLOWED_PROVIDER_ORIGINS: ReadonlySet<string> = new Set([
  VIDFAST_ORIGIN,
  VIDEASY_ORIGIN,
  VIDEASY_TELEMETRY_ORIGIN,
]);

export const SECURE_PLAYER_ALLOW =
  'autoplay; fullscreen; encrypted-media; picture-in-picture';

/** Backwards-compatible alias kept for existing imports */
export const VIDFAST_IFRAME_ALLOW = SECURE_PLAYER_ALLOW;

/**
 * Strictly omits allow-popups, allow-popups-to-escape-sandbox,
 * allow-top-navigation, allow-top-navigation-by-user-activation, and allow-modals.
 */
export const STRICT_PLAYER_SANDBOX =
  'allow-scripts allow-same-origin allow-forms allow-presentation';

/**
 * Configurable list of known unwanted advertising, popunder, and redirect domains.
 * Enforced for embed URL validation, link filtering, and postMessage sanitization.
 * Note: Browser Same-Origin Policy prevents parent JS from intercepting network
 * requests initiated internally inside a cross-origin provider iframe.
 */
export const BLOCKED_AD_DOMAINS: readonly string[] = [
  'doubleclick.net',
  'googlesyndication.com',
  'googleadservices.com',
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'adsterra.com',
  'adsterra.org',
  'exoclick.com',
  'juicyads.com',
  'trafficjunky.net',
  'hilltopads.net',
  'clickadu.com',
  'admaven.com',
  'monetag.com',
  'onclickalgo.com',
  'acscdn.com',
  'outbrain.com',
  'taboola.com',
  'revcontent.com',
  'mgid.com',
  'adcash.com',
  'pushame.com',
  'tsyndicate.com',
  'realsrv.com',
  'chaturbate.com',
  'stripchat.com',
];

export const PROVIDER_SECURITY_PROFILES: Record<StreamServerId, ProviderSecurityProfile> = {
  vidfast: {
    id: 'vidfast',
    label: 'VidFast',
    origin: VIDFAST_ORIGIN,
    sandbox: STRICT_PLAYER_SANDBOX,
    allow: SECURE_PLAYER_ALLOW,
    referrerPolicy: 'origin',
    tradeOffNote:
      'Sandboxed without popups or top-navigation. Requires allow-scripts and allow-same-origin for MSE/HLS streaming; internal player overlays may still appear inside the frame.',
  },
  videasy: {
    id: 'videasy',
    label: 'VidEasy',
    origin: VIDEASY_ORIGIN,
    sandbox: STRICT_PLAYER_SANDBOX,
    allow: SECURE_PLAYER_ALLOW,
    referrerPolicy: 'no-referrer',
    tradeOffNote:
      'Sandboxed without popups or top-navigation with no-referrer policy. Requires allow-scripts and allow-same-origin for HLS playback; internal player ads cannot be stripped cross-origin.',
  },
};

export function getProviderSecurityProfile(server: StreamServerId): ProviderSecurityProfile {
  return PROVIDER_SECURITY_PROFILES[server] || PROVIDER_SECURITY_PROFILES.vidfast;
}

export function isBlockedAdDomain(urlOrHost: string): boolean {
  if (!urlOrHost || typeof urlOrHost !== 'string') return false;
  let hostname = urlOrHost.trim().toLowerCase();
  try {
    if (hostname.includes('://')) {
      hostname = new URL(hostname).hostname.toLowerCase();
    } else {
      hostname = hostname.split('/')[0].split(':')[0];
    }
  } catch {
    return false;
  }
  if (!hostname) return false;
  return BLOCKED_AD_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
}

export function isAllowedProviderEmbedUrl(
  rawUrl: string,
  expectedServer?: StreamServerId,
): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (isBlockedAdDomain(parsed.hostname)) return false;
    if (expectedServer) {
      const profile = getProviderSecurityProfile(expectedServer);
      return parsed.origin === profile.origin;
    }
    return parsed.origin === VIDFAST_ORIGIN || parsed.origin === VIDEASY_ORIGIN;
  } catch {
    return false;
  }
}

const MAX_TMDB_ID = 999_999_999;
const MAX_SEASON = 200;
const MAX_EPISODE = 5000;

export function parsePositiveInt(value: unknown, max = MAX_TMDB_ID): number | null {
  if (typeof value === 'number') {
    if (Number.isInteger(value) && value >= 1 && value <= max) return value;
    return null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= max) return parsed;
  }
  return null;
}

export function validatePlaybackParams(input: {
  mediaType: unknown;
  tmdbId: unknown;
  seasonNumber?: unknown;
  episodeNumber?: unknown;
}): { ok: true; data: ValidatedPlaybackParams } | { ok: false; error: string } {
  if (input.mediaType !== 'movie' && input.mediaType !== 'tv') {
    return { ok: false, error: 'Invalid media type. Expected "movie" or "tv".' };
  }

  const tmdbId = parsePositiveInt(input.tmdbId, MAX_TMDB_ID);
  if (!tmdbId) {
    return { ok: false, error: 'A valid numeric TMDB ID is required for playback.' };
  }

  if (input.mediaType === 'movie') {
    return {
      ok: true,
      data: {
        mediaType: 'movie',
        tmdbId,
        seasonNumber: 0,
        episodeNumber: 0,
      },
    };
  }

  const seasonNumber = parsePositiveInt(input.seasonNumber ?? 1, MAX_SEASON);
  if (!seasonNumber) {
    return { ok: false, error: 'Please select a valid season number (1 or higher).' };
  }

  const episodeNumber = parsePositiveInt(input.episodeNumber ?? 1, MAX_EPISODE);
  if (!episodeNumber) {
    return { ok: false, error: 'Please select a valid episode number (1 or higher).' };
  }

  return {
    ok: true,
    data: {
      mediaType: 'tv',
      tmdbId,
      seasonNumber,
      episodeNumber,
    },
  };
}

export function buildServerEmbedUrl(
  server: StreamServerId,
  input: {
    mediaType: MediaType;
    tmdbId: number;
    seasonNumber?: number;
    episodeNumber?: number;
  },
): { ok: true; embedUrl: string; params: ValidatedPlaybackParams; server: StreamServerId } | { ok: false; error: string } {
  const validation = validatePlaybackParams(input);
  if (validation.ok === false) {
    return { ok: false, error: validation.error };
  }

  const { mediaType, tmdbId, seasonNumber, episodeNumber } = validation.data;
  const profile = getProviderSecurityProfile(server);
  const origin = profile.origin;
  const rawUrl =
    mediaType === 'tv'
      ? `${origin}/tv/${tmdbId}/${seasonNumber}/${episodeNumber}`
      : `${origin}/movie/${tmdbId}`;

  try {
    const parsed = new URL(rawUrl);
    if (!isAllowedProviderEmbedUrl(parsed.toString(), server)) {
      return { ok: false, error: 'Playback URL failed HTTPS origin & domain validation.' };
    }
    return {
      ok: true,
      embedUrl: parsed.toString(),
      params: validation.data,
      server,
    };
  } catch {
    return { ok: false, error: 'Unable to construct playback URL.' };
  }
}

export function buildVidFastEmbedUrl(input: {
  mediaType: MediaType;
  tmdbId: number;
  seasonNumber?: number;
  episodeNumber?: number;
}): { ok: true; embedUrl: string; params: ValidatedPlaybackParams } | { ok: false; error: string } {
  return buildServerEmbedUrl('vidfast', input);
}

const SUSPICIOUS_MESSAGE_KEYS = [
  'redirect',
  'redirectUrl',
  'openUrl',
  'popup',
  'topLocation',
  'navigate',
  'location',
];

function containsBlockedDomainInObject(obj: Record<string, unknown>): boolean {
  for (const [key, val] of Object.entries(obj)) {
    if (SUSPICIOUS_MESSAGE_KEYS.includes(key)) {
      return true;
    }
    if (typeof val === 'string' && val.includes('://') && isBlockedAdDomain(val)) {
      return true;
    }
  }
  return false;
}

/**
 * Parses optional postMessage progress updates from VidFast or VidEasy.
 * Rejects untrusted origins, redirect payloads, or blocked advertising URLs.
 */
export function parseVidFastMessage(event: MessageEvent): VidFastTelemetry | null {
  if (!ALLOWED_PROVIDER_ORIGINS.has(event.origin)) {
    return null;
  }

  let rawData: unknown = event.data;
  if (typeof rawData === 'string') {
    try {
      rawData = JSON.parse(rawData);
    } catch {
      return null;
    }
  }
  if (!rawData || typeof rawData !== 'object') return null;

  const raw = rawData as Record<string, unknown>;
  if (containsBlockedDomainInObject(raw)) return null;

  const payload =
    raw.data && typeof raw.data === 'object'
      ? (raw.data as Record<string, unknown>)
      : raw;
  if (containsBlockedDomainInObject(payload)) return null;

  const currentTime =
    typeof payload.currentTime === 'number' && Number.isFinite(payload.currentTime)
      ? payload.currentTime
      : typeof payload.time === 'number' && Number.isFinite(payload.time)
      ? payload.time
      : undefined;

  const duration =
    typeof payload.duration === 'number' && Number.isFinite(payload.duration) && payload.duration > 0
      ? payload.duration
      : undefined;

  let progressPercent: number | undefined;
  if (currentTime !== undefined && duration !== undefined) {
    progressPercent = Math.min(100, Math.max(0, Math.round((currentTime / duration) * 100)));
  }

  const eventName =
    typeof raw.event === 'string'
      ? raw.event
      : typeof raw.type === 'string'
      ? raw.type
      : undefined;

  if (
    eventName &&
    /redirect|popup|navigate|open/i.test(eventName)
  ) {
    return null;
  }

  if (currentTime === undefined && duration === undefined && !eventName) {
    return null;
  }

  return {
    currentTimeSeconds: currentTime,
    durationSeconds: duration,
    progressPercent,
    eventName,
  };
}
