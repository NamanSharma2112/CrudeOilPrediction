import { useQuery } from '@tanstack/react-query';
import { getJson } from '@/app/libs/api';

/** What the daily job publishes; see build_files in backend/forecasting.py. */

export type Crude = 'wti' | 'brent';

export interface Forecast {
  recent: { date: string; price: number }[];
  base_date: string;
  base_price: number;
  /** The next five trading days. The lists below have one value for each. */
  dates: string[];
  forecast: number[];
  lower: number[];
  upper: number[];
}

export interface Accuracy {
  from: string;
  to: string;
  forecasts: number;
  models: { name: string; error_pct: number; direction_pct: number | null }[];
  /** How likely the model's gain over "no change" is to be a coincidence. */
  luck: number;
  /** Whether the model passed the test. If not, the forecast is the latest price. */
  published: boolean;
  range_share: number;
  range_hit_rate: number;
}

export interface PastForecast {
  date: string;
  actual: number;
  forecast: number;
  lower: number;
  upper: number;
  /** False: not a forecast from that time, but the one this method would have made. */
  published: boolean;
}

export interface MonthlyMove {
  year: number;
  month: number;
  move_pct: number;
}

export interface InventoryWeek {
  date: string;
  stocks: number;
  low: number;
  average: number;
  high: number;
}

const QUARTER_HOUR = 15 * 60_000;

/** One of the files the scheduled jobs publish. */
export function usePublished<T>(name: string) {
  return useQuery({
    queryKey: ['published', name],
    queryFn: () => getJson<T & { generated_at: string }>(`/api/data/${name}`),
    staleTime: QUARTER_HOUR,
    refetchInterval: QUARTER_HOUR,
    retry: 1,
  });
}

export function useForecasts() {
  return usePublished<{
    forecasts: Record<Crude, Forecast>;
    accuracy: Record<Crude, Accuracy>;
    past: Record<Crude, PastForecast[]>;
  }>('forecasts');
}

export function useSeasonality() {
  return usePublished<{ until: string; monthly_moves: Record<Crude, MonthlyMove[]> }>('seasonality');
}

export function useInventories() {
  return usePublished<{ weeks: InventoryWeek[] }>('inventories');
}
