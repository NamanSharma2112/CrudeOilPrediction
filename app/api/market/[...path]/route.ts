/**
 * GET /api/market/quotes
 * GET /api/market/history?range=1M|3M|6M|1Y|5Y
 * GET /api/market/tankers   (live AIS tanker positions, when configured)
 *
 * Deployed: prices come live from Yahoo Finance. If that fails, and for tankers,
 * serves the files written by .github/workflows/market.yml. Locally: proxies to
 * FastAPI's /market/* routes.
 */

import type { HistoryRange } from '@/app/hooks/useMarket';
import { cached, DataFileError, FASTAPI_URL, readDataFile, isStaticDataMode } from '@/app/libs/data-source';
import { fetchHistory, fetchQuotes } from '@/app/libs/yahoo';

const RANGES = ['1M', '3M', '6M', '1Y', '5Y'];

/** Live prices, or the published snapshot when Yahoo can't be reached. */
function livePrices(snapshot: string, seconds: number, fetchLive: () => Promise<unknown>) {
  return cached(`live ${snapshot}`, seconds, () =>
    fetchLive().catch((error) => {
      console.warn(`[API /market] Live prices failed, serving ${snapshot}:`, error);
      return readDataFile(snapshot, 300);
    })
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const url = new URL(request.url);

  if (isStaticDataMode()) {
    const route = path.join('/');
    try {
      if (route === 'quotes') {
        return Response.json(await livePrices('market.json', 60, fetchQuotes));
      }
      if (route === 'history') {
        const range = url.searchParams.get('range') ?? '1Y';
        if (!RANGES.includes(range)) {
          return Response.json({ message: `range must be one of ${RANGES.join(', ')}.` }, { status: 400 });
        }
        return Response.json(
          await livePrices(`history-${range}.json`, 300, () => fetchHistory(range as HistoryRange))
        );
      }
      if (route === 'tankers') {
        return Response.json(await readDataFile('tankers.json', 300));
      }
      return Response.json({ message: 'Not found' }, { status: 404 });
    } catch (error) {
      const status = error instanceof DataFileError ? error.status : 502;
      return Response.json({ message: (error as Error).message }, { status });
    }
  }

  try {
    const response = await fetch(`${FASTAPI_URL}/market/${path.join('/')}${url.search}`, {
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return Response.json(
        { message: data.detail || `Backend error: ${response.status}` },
        { status: response.status }
      );
    }
    return Response.json(data);
  } catch (error) {
    console.error('[API /market] Proxy error:', error);
    return Response.json(
      { message: 'Market data backend unreachable. Is FastAPI running on port 8000?' },
      { status: 502 }
    );
  }
}
