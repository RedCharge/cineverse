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

export type StreamServerId = 'videasy' | 'vidsrc' | 'vidfast' | 'vidbolt';

export interface StreamServerOption {
  id: StreamServerId;
  label: string;
}

export const STREAM_SERVERS: StreamServerOption[] = [
  { id: 'videasy', label: 'Videasy (Fast)' },
  { id: 'vidsrc', label: 'VidSrc (HD)' },
  { id: 'vidfast', label: 'VidFast' },
  { id: 'vidbolt', label: 'VidBolt' },
];

export function getServerLabel(server: StreamServerId): string {
  return STREAM_SERVERS.find((s) => s.id === server)?.label ?? 'Videasy';
}

export const VIDEASY_ORIGIN = 'https://vidnest.pro';
export const VIDSRC_ORIGIN = 'https://vidsrc.sh';
export const VIDFAST_ORIGIN = 'https://vidfast.pro';
export const VIDBOLT_ORIGIN = 'https://vidbolt.pro';
export const VIDFAST_IFRAME_ALLOW =
  'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share';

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
  const origin =
    server === 'videasy'
      ? VIDEASY_ORIGIN
      : server === 'vidsrc'
      ? VIDSRC_ORIGIN
      : server === 'vidbolt'
      ? VIDBOLT_ORIGIN
      : VIDFAST_ORIGIN;

  const rawUrl =
    server === 'vidsrc'
      ? mediaType === 'tv'
        ? `${origin}/embed/tv?tmdb=${tmdbId}&season=${seasonNumber}&episode=${episodeNumber}`
        : `${origin}/embed/movie?tmdb=${tmdbId}`
      : mediaType === 'tv'
      ? `${origin}/tv/${tmdbId}/${seasonNumber}/${episodeNumber}`
      : `${origin}/movie/${tmdbId}`;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.origin !== origin) {
      return { ok: false, error: 'Playback URL failed HTTPS origin validation.' };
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
  return buildServerEmbedUrl('videasy', input);
}

/**
 * Parses optional postMessage progress updates from streaming servers.
 */
export function parseVidFastMessage(event: MessageEvent): VidFastTelemetry | null {
  if (
    event.origin !== VIDFAST_ORIGIN &&
    event.origin !== VIDEASY_ORIGIN &&
    event.origin !== VIDSRC_ORIGIN &&
    event.origin !== VIDBOLT_ORIGIN &&
    event.origin !== 'https://vidbolt.xyz' &&
    event.origin !== 'https://videasy.xyz' &&
    event.origin !== 'https://vidsrc.me'
  ) {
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
  const payload =
    raw.data && typeof raw.data === 'object'
      ? (raw.data as Record<string, unknown>)
      : raw;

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
