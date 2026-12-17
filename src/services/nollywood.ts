import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  NollywoodCatalogResponse,
  NollywoodCategory,
  NollywoodChannelInfo,
  NollywoodMovieItem,
  NollywoodVerifyResponse,
} from '../types/cineverse';

const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export const NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK: NollywoodChannelInfo[] = [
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

export function isValidYouTubeVideoId(videoId: string | null | undefined): videoId is string {
  return typeof videoId === 'string' && YOUTUBE_VIDEO_ID_RE.test(videoId.trim());
}

export function buildOfficialYouTubeEmbedUrl(videoId: string, autoplay = true): string {
  const safeId = isValidYouTubeVideoId(videoId) ? videoId.trim() : '';
  if (!safeId) return '';
  const params = new URLSearchParams({
    autoplay: autoplay ? '1' : '0',
    rel: '0',
    playsinline: '1',
    enablejsapi: '1',
  });
  return `https://www.youtube.com/embed/${safeId}?${params.toString()}`;
}

export function buildYouTubeWatchUrl(videoId: string): string {
  const safeId = isValidYouTubeVideoId(videoId) ? videoId.trim() : '';
  return safeId ? `https://www.youtube.com/watch?v=${safeId}` : 'https://www.youtube.com';
}

export function buildYouTubeChannelUrl(channelId: string): string {
  return /^UC[A-Za-z0-9_-]{20,26}$/.test(channelId)
    ? `https://www.youtube.com/channel/${channelId}`
    : 'https://www.youtube.com';
}

export function formatNollywoodUploadDate(isoDate: string): string {
  if (!isoDate) return 'Recent';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Recent';
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatYouTubeViews(views: number): string {
  if (!Number.isFinite(views) || views <= 0) return '';
  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1).replace(/\.0$/, '')}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1).replace(/\.0$/, '')}K views`;
  return `${Math.round(views)} views`;
}

export async function fetchNollywoodFromFirestore(): Promise<NollywoodMovieItem[]> {
  try {
    const q = query(
      collection(db, 'nollywood_movies'),
      where('embeddable', '==', true),
      limit(60),
    );
    const snap = await getDocs(q);
    const items: NollywoodMovieItem[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<NollywoodMovieItem>;
      if (!isValidYouTubeVideoId(data.videoId) || data.embeddable !== true) return;
      items.push({
        videoId: data.videoId,
        title: String(data.title || ''),
        description: String(data.description || ''),
        channelId: String(data.channelId || ''),
        channelTitle: String(data.channelTitle || 'Nollywood Official'),
        publishedAt: String(data.publishedAt || ''),
        thumbnailUrl:
          String(data.thumbnailUrl || '') || `https://i.ytimg.com/vi/${data.videoId}/hqdefault.jpg`,
        thumbnailHighUrl:
          String(data.thumbnailHighUrl || '') ||
          `https://i.ytimg.com/vi/${data.videoId}/hqdefault.jpg`,
        durationSeconds: Number(data.durationSeconds || 0),
        durationFormatted: String(data.durationFormatted || ''),
        viewCount: Number(data.viewCount || 0),
        likeCount: Number(data.likeCount || 0),
        categories: Array.isArray(data.categories) ? data.categories : ['drama'],
        tags: Array.isArray(data.tags) ? data.tags : [],
        embeddable: true,
        privacyStatus: String(data.privacyStatus || 'public'),
        sourceType: data.sourceType === 'youtube_search' ? 'youtube_search' : 'channel_upload',
        updatedAt:
          typeof data.updatedAt === 'string'
            ? data.updatedAt
            : new Date().toISOString(),
      });
    });
    return items.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, 'nollywood_movies');
    } catch {
      return [];
    }
  }
}

export async function fetchNollywoodCatalog(params?: {
  searchQuery?: string;
  category?: NollywoodCategory | 'all';
}): Promise<NollywoodCatalogResponse> {
  const url = new URL('/api/nollywood/catalog', window.location.origin);
  if (params?.searchQuery?.trim()) {
    url.searchParams.set('q', params.searchQuery.trim());
  }
  if (params?.category && params.category !== 'all') {
    url.searchParams.set('category', params.category);
  }

  let serverPayload: NollywoodCatalogResponse | null = null;
  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      serverPayload = (await response.json()) as NollywoodCatalogResponse;
    }
  } catch {
    serverPayload = null;
  }

  // Fallback or merge with Firestore synced catalog if server returned empty
  if (!serverPayload || serverPayload.movies.length === 0) {
    const cached = await fetchNollywoodFromFirestore();
    if (cached.length > 0) {
      const qLower = params?.searchQuery?.trim().toLowerCase() || '';
      const cat = params?.category || 'all';
      const filtered = cached.filter((m) => {
        if (qLower) {
          const hay = `${m.title} ${m.channelTitle} ${m.description}`.toLowerCase();
          if (!hay.includes(qLower)) return false;
        }
        if (cat !== 'all' && cat !== 'popular' && cat !== 'latest') {
          return m.categories.includes(cat);
        }
        return true;
      });
      if (cat === 'popular') {
        filtered.sort((a, b) => b.viewCount - a.viewCount);
      }
      return {
        configured: serverPayload?.configured ?? false,
        source: 'firestore_cache',
        quotaLimited: serverPayload?.quotaLimited ?? false,
        lastSyncedAt: cached[0]?.updatedAt || null,
        channels:
          serverPayload?.channels && serverPayload.channels.length > 0
            ? serverPayload.channels
            : NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK,
        movies: filtered,
        message: serverPayload?.message,
      };
    }
  }

  if (serverPayload) {
    return {
      ...serverPayload,
      channels:
        serverPayload.channels.length > 0
          ? serverPayload.channels
          : NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK,
    };
  }

  return {
    configured: false,
    source: 'unconfigured',
    quotaLimited: false,
    lastSyncedAt: null,
    channels: NOLLYWOOD_TRUSTED_CHANNELS_FALLBACK,
    movies: [],
    message: 'Unable to reach Nollywood catalog endpoint. Ensure server routes are running.',
  };
}

export async function verifyYouTubeVideoAvailability(
  videoId: string,
): Promise<NollywoodVerifyResponse> {
  if (!isValidYouTubeVideoId(videoId)) {
    return { videoId: '', embeddable: false, reason: 'Invalid YouTube video ID.' };
  }
  try {
    const res = await fetch(
      `/api/nollywood/catalog?action=verify&videoId=${encodeURIComponent(videoId)}`,
      { headers: { Accept: 'application/json' } },
    );
    if (!res.ok) {
      return { videoId, embeddable: true };
    }
    return (await res.json()) as NollywoodVerifyResponse;
  } catch {
    return { videoId, embeddable: true };
  }
}
