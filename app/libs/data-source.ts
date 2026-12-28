/**
 * Where the API routes get their data:
 *
 * - FASTAPI_URL set: proxy to that FastAPI server.
 * - DATA_BASE_URL set: read the JSON files that the scheduled GitHub Actions
 *   jobs publish, from that URL. Prices come live from Yahoo Finance (yahoo.ts),
 *   with the published snapshot as the fallback.
 * - Neither set: the same in production builds, with this repo's `data` branch,
 *   so a deploy needs no settings. `next dev` proxies to FastAPI on localhost:8000.
 *
 * Server-only: never import this from a client component.
 */

const PUBLISHED_DATA_URL =
  'https://raw.githubusercontent.com/NamanSharma2112/CrudeOilPrediction/data';

const FASTAPI_URL = process.env.FASTAPI_URL || 'http://localhost:8000';

export function isStaticDataMode(): boolean {
  if (process.env.FASTAPI_URL) return false;
  return Boolean(process.env.DATA_BASE_URL) || process.env.NODE_ENV === 'production';
}

export class DataFileError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const NOT_YET = 'This appears here after the next daily update.';

const cache = new Map<string, { value: Promise<unknown>; expires: number }>();

/**
 * Share one result between all visitors for `seconds`, then load it again.
 * Next.js' own fetch cache hands out the expired copy once more, so the first
 * visitor after a quiet night would see yesterday's prices.
 */
export function cached<T>(key: string, seconds: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { value, expires: Date.now() + seconds * 1000 });
  value.catch(() => cache.delete(key));
  return value;
}

/** Read one generated JSON file, at most once every `seconds`. */
export function readDataFile<T>(name: string, seconds: number): Promise<T> {
  return cached(name, seconds, async () => {
    const base = (process.env.DATA_BASE_URL || PUBLISHED_DATA_URL).replace(/\/+$/, '');
    const headers: Record<string, string> = {};
    // Needed only when the repository is private: a fine-grained token with
    // read-only "Contents" access to this repository.
    if (process.env.DATA_READ_TOKEN) {
      headers.Authorization = `token ${process.env.DATA_READ_TOKEN}`;
    }

    const res = await fetch(`${base}/${name}`, { headers, cache: 'no-store' });
    if (!res.ok) {
      throw new DataFileError(
        res.status === 404 ? NOT_YET : `Could not load ${name} (HTTP ${res.status}).`,
        res.status === 404 ? 503 : 502
      );
    }
    return (await res.json()) as T;
  });
}

/** Answer a request with what the local FastAPI server says. */
export async function proxyToBackend(path: string): Promise<Response> {
  try {
    const response = await fetch(`${FASTAPI_URL}${path}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return Response.json(data);
    return Response.json(
      { message: data.detail || `Backend error: ${response.status}` },
      { status: response.status }
    );
  } catch (error) {
    console.error(`[API] No answer from ${FASTAPI_URL}${path}:`, error);
    return Response.json(
      { message: 'The data backend is unreachable. Is FastAPI running on port 8000?' },
      { status: 502 }
    );
  }
}

/** Answer a request with data, or with the reason there is none. */
export async function respondWith(load: () => Promise<unknown>): Promise<Response> {
  try {
    return Response.json(await load());
  } catch (error) {
    const status = error instanceof DataFileError ? error.status : 502;
    return Response.json({ message: (error as Error).message }, { status });
  }
}
