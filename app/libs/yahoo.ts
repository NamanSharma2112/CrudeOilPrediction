/**
 * Live prices from Yahoo Finance for the deployed site, in the same shape as
 * FastAPI's /market/quotes and /market/history (backend/market.py).
 *
 * Server-only: never import this from a client component.
 */

import type { HistoryRange, HistoryRow, Quote } from '@/app/hooks/useMarket';

// Keep in step with INSTRUMENTS in backend/market.py.
const INSTRUMENTS = [
  { key: 'wti', ticker: 'CL=F', name: 'WTI Crude', unit: '$/bbl' },
  { key: 'brent', ticker: 'BZ=F', name: 'Brent Crude', unit: '$/bbl' },
  { key: 'natgas', ticker: 'NG=F', name: 'Natural Gas', unit: '$/MMBtu' },
  { key: 'heating_oil', ticker: 'HO=F', name: 'Heating Oil', unit: '$/gal' },
  { key: 'gasoline', ticker: 'RB=F', name: 'RBOB Gasoline', unit: '$/gal' },
  { key: 'dxy', ticker: 'DX-Y.NYB', name: 'US Dollar Index', unit: 'index' },
  { key: 'gold', ticker: 'GC=F', name: 'Gold', unit: '$/oz' },
  { key: 'spx', ticker: '^GSPC', name: 'S&P 500', unit: 'index' },
  // The swing over a year that options on US oil are priced for.
  { key: 'ovx', ticker: '^OVX', name: 'Oil Volatility Index', unit: '%' },
] as const;

const YAHOO_RANGE: Record<HistoryRange, string> = {
  '1M': '1mo',
  '3M': '3mo',
  '6M': '6mo',
  '1Y': '1y',
  '5Y': '5y',
};

interface Chart {
  meta: {
    regularMarketPrice: number;
    regularMarketChangePercent?: number;
    regularMarketTime: number;
    exchangeTimezoneName: string;
  };
  timestamp?: number[];
  indicators: { quote: { close?: (number | null)[] }[] };
}

const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** Daily prices of every instrument, by ticker, in one request. */
async function fetchCharts(range: string): Promise<Map<string, Chart>> {
  const symbols = INSTRUMENTS.map(({ ticker }) => encodeURIComponent(ticker)).join(',');
  const res = await fetch(
    `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${symbols}&range=${range}&interval=1d`,
    {
      headers: { 'User-Agent': 'Mozilla/5.0' }, // Yahoo refuses requests without one
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!res.ok) throw new Error(`Yahoo Finance answered HTTP ${res.status}`);

  const body: { spark: { result: { symbol: string; response: Chart[] }[] } } = await res.json();
  const charts = new Map(
    body.spark.result
      .filter(({ response }) => response[0]?.timestamp)
      .map(({ symbol, response }) => [symbol, response[0]])
  );
  const missing = INSTRUMENTS.filter(({ ticker }) => !charts.has(ticker)).map(({ ticker }) => ticker);
  if (missing.includes('CL=F') || missing.includes('BZ=F')) {
    throw new Error(`Yahoo Finance sent no prices for ${missing.join(', ')}`);
  }
  if (missing.length) console.warn(`[yahoo] No prices for ${missing.join(', ')}`);
  return charts;
}

/** Closing prices by trading date, oldest first. The last one is the latest price. */
function dailyCloses(chart: Chart): Map<string, number> {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: chart.meta.exchangeTimezoneName });
  const closes = new Map<string, number>();
  chart.timestamp?.forEach((time, i) => {
    const close = chart.indicators.quote[0]?.close?.[i];
    if (close != null) closes.set(day.format(time * 1000), round(close));
  });
  return closes;
}

export async function fetchQuotes(): Promise<{ quotes: Quote[]; fetched_at: string }> {
  const charts = await fetchCharts('3mo');
  const quotes = INSTRUMENTS.flatMap(({ key, ticker, name, unit }) => {
    const chart = charts.get(ticker);
    if (!chart) return [];
    const { regularMarketPrice: price, regularMarketChangePercent: changePct, regularMarketTime } = chart.meta;
    return {
      key,
      ticker,
      name,
      unit,
      price: round(price),
      // Yahoo's own day change compares prices of the same futures contract.
      // Comparing the last two closes here would show a false move whenever
      // the price switches to the next contract.
      change: changePct == null ? null : round(price - price / (1 + changePct / 100)),
      change_pct: changePct ?? null,
      as_of: new Date(regularMarketTime * 1000).toISOString(),
      spark: [...dailyCloses(chart)].slice(-30).map(([date, value]) => ({ date, value })),
    };
  });
  return { quotes, fetched_at: new Date().toISOString() };
}

export async function fetchHistory(
  range: HistoryRange
): Promise<{ range: HistoryRange; rows: HistoryRow[]; fetched_at: string }> {
  const charts = await fetchCharts(YAHOO_RANGE[range]);
  const byDate = new Map<string, Partial<HistoryRow>>();
  for (const { key, ticker } of INSTRUMENTS) {
    const chart = charts.get(ticker);
    if (!chart) continue;
    for (const [date, value] of dailyCloses(chart)) {
      byDate.set(date, { ...byDate.get(date), [key]: value });
    }
  }

  // Markets close on different holidays: carry the last price forward, and
  // start once both crudes have one.
  const rows: HistoryRow[] = [];
  let latest: Partial<HistoryRow> = {};
  for (const date of [...byDate.keys()].sort()) {
    latest = { ...latest, ...byDate.get(date) };
    if (latest.wti != null && latest.brent != null) {
      rows.push({ ...latest, date, spread: round(latest.brent - latest.wti) });
    }
  }
  return { range, rows, fetched_at: new Date().toISOString() };
}
