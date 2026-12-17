import { syncNollywoodCatalog } from '../_lib/nollywoodService.ts';

interface ApiRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method && req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (expectedSecret) {
    const rawAuth = req.headers?.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (authHeader !== `Bearer ${expectedSecret}`) {
      return res.status(401).json({ error: 'Unauthorized cron invocation.' });
    }
  }

  const startedAt = Date.now();
  try {
    const result = await syncNollywoodCatalog();
    const statusCode = result.configured ? 200 : 503;
    return res.status(statusCode).json({
      ...result,
      durationMs: Date.now() - startedAt,
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Cron synchronization failed.',
      durationMs: Date.now() - startedAt,
    });
  }
}
