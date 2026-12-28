/**
 * GET /api/data/forecasts    forecast, accuracy and past forecasts
 * GET /api/data/seasonality  price moves per calendar month
 * GET /api/data/inventories  US crude inventories against their five-year range
 *
 * Deployed: the files written by .github/workflows/forecast.yml every weekday.
 * Locally: proxies to FastAPI, which computes the same.
 */

import { DataFileError, isStaticDataMode, NOT_YET, proxyToBackend, readDataFile, respondWith } from '@/app/libs/data-source';

const FILES = ['forecasts', 'seasonality', 'inventories'];

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!FILES.includes(name)) return Response.json({ message: 'Not found' }, { status: 404 });
  if (!isStaticDataMode()) return proxyToBackend(`/${name}`);

  return respondWith(async () => {
    const file = await readDataFile<object>(`${name}.json`, 900);
    // The model used until December 2026 published another format under this name.
    if (name === 'forecasts' && !('accuracy' in file)) throw new DataFileError(NOT_YET, 503);
    return file;
  });
}
