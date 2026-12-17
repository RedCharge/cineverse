import {
  getNollywoodCatalog,
  isValidYouTubeVideoId,
  verifyYouTubeVideoEmbeddable,
  type NollywoodCategory,
} from '../_lib/nollywoodService.ts';

interface ApiRequest {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

const VALID_CATEGORIES = new Set<NollywoodCategory | 'all'>([
  'all',
  'latest',
  'popular',
  'drama',
  'comedy',
  'action',
  'romance',
]);

function readQueryParam(
  query: Record<string, string | string[] | undefined> | undefined,
  key: string,
): string {
  const raw = query?.[key];
  if (Array.isArray(raw)) return (raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  const action = readQueryParam(req.query, 'action');
  if (action === 'verify') {
    const videoId = readQueryParam(req.query, 'videoId');
    if (!isValidYouTubeVideoId(videoId)) {
      return res.status(400).json({ error: 'Invalid YouTube video ID.' });
    }
    const status = await verifyYouTubeVideoEmbeddable(videoId);
    return res.status(200).json(status);
  }

  const rawCategory = readQueryParam(req.query, 'category') || 'all';
  if (!VALID_CATEGORIES.has(rawCategory as NollywoodCategory | 'all')) {
    return res.status(400).json({ error: 'Invalid Nollywood category.' });
  }

  const searchQuery = readQueryParam(req.query, 'q').slice(0, 90);

  try {
    const payload = await getNollywoodCatalog({
      searchQuery,
      category: rawCategory as NollywoodCategory | 'all',
    });
    return res.status(200).json(payload);
  } catch {
    return res.status(500).json({
      configured: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
      source: 'unconfigured',
      quotaLimited: false,
      lastSyncedAt: null,
      channels: [],
      movies: [],
      message: 'Unable to load Nollywood catalog right now.',
    });
  }
}
