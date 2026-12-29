import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { getJson } from '@/app/libs/api';

export interface Quote {
  key: string;
  ticker: string;
  name: string;
  unit: string;
  price: number | null;
  change: number | null;
  change_pct: number | null;
  as_of: string;
  spark: { date: string; value: number | null }[];
}

export interface HistoryRow {
  date: string;
  wti?: number | null;
  brent?: number | null;
  spread?: number | null;
  natgas?: number | null;
  heating_oil?: number | null;
  gasoline?: number | null;
  dxy?: number | null;
  gold?: number | null;
  spx?: number | null;
  ovx?: number | null;
}

export type HistoryRange = '1M' | '3M' | '6M' | '1Y' | '5Y';

/**
 * Live quotes for crude benchmarks and related markets; polls every 60 s, in a
 * hidden tab only with `inBackground`.
 */
export function useQuotes({ enabled = true, inBackground = false } = {}) {
  return useQuery({
    queryKey: ['market', 'quotes'],
    queryFn: () =>
      getJson<{ quotes: Quote[]; fetched_at: string; source?: 'snapshot' }>('/api/market/quotes'),
    refetchInterval: 60_000,
    refetchIntervalInBackground: inBackground,
    staleTime: 30_000,
    enabled,
  });
}

/** Daily closes for all tracked instruments over a range; refreshes every 5 min. */
export function useHistory(range: HistoryRange) {
  return useQuery({
    queryKey: ['market', 'history', range],
    queryFn: () =>
      getJson<{ range: HistoryRange; rows: HistoryRow[]; fetched_at: string; source?: 'snapshot' }>(
        `/api/market/history?range=${range}`
      ),
    refetchInterval: 5 * 60_000,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
}

export interface Tanker {
  mmsi: number;
  name: string;
  lat: number;
  lng: number;
  sog: number | null; // speed over ground, knots
  cog: number | null; // course over ground, degrees
  destination: string;
  ship_type: number;
  time: string;
}

/** Latest AIS snapshot of tankers near the main oil chokepoints. */
export function useTankers() {
  return useQuery({
    queryKey: ['market', 'tankers'],
    queryFn: () => getJson<{ fetched_at: string; vessels: Tanker[] }>('/api/market/tankers'),
    refetchInterval: 10 * 60_000,
    staleTime: 5 * 60_000,
    retry: false,
  });
}
