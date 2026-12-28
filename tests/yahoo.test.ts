import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { fetchHistory, fetchQuotes } from '../app/libs/yahoo.ts';

const realFetch = globalThis.fetch;
const realWarn = console.warn;

afterEach(() => {
  globalThis.fetch = realFetch;
  console.warn = realWarn;
});

const seconds = (time: string) => Date.parse(time) / 1000;

/** Yahoo's answer, with closes given as { "2026-12-23T05:00Z": 84.3 }. */
function yahooAnswers(symbols: Record<string, { price: number; changePct?: number; closes: Record<string, number | null> }>) {
  console.warn = () => {}; // about the instruments a test leaves out
  globalThis.fetch = async () =>
    Response.json({
      spark: {
        result: Object.entries(symbols).map(([symbol, { price, changePct, closes }]) => ({
          symbol,
          response: [
            {
              meta: {
                regularMarketPrice: price,
                regularMarketChangePercent: changePct,
                regularMarketTime: seconds('2026-12-28T12:00Z'),
                exchangeTimezoneName: 'America/New_York',
              },
              timestamp: Object.keys(closes).map(seconds),
              indicators: { quote: [{ close: Object.values(closes) }] },
            },
          ],
        })),
      },
    });
}

test("the day change is Yahoo's own, not the jump to the next futures contract", async () => {
  // The history still ends with the February contract at $91; the price is March's.
  yahooAnswers({
    'CL=F': { price: 80.8, changePct: 1, closes: { '2026-12-24T05:00Z': 80 } },
    'BZ=F': { price: 88, changePct: -1, closes: { '2026-12-24T05:00Z': 91 } },
  });
  const { quotes } = await fetchQuotes();
  const brent = quotes.find((quote) => quote.key === 'brent');
  assert.equal(brent?.change_pct, -1);
  assert.equal(brent?.change, -0.8889);
  assert.equal(brent?.as_of, '2026-12-28T12:00:00.000Z');
});

test('history has one row per trading day and carries prices over holidays', async () => {
  yahooAnswers({
    'CL=F': { price: 82, closes: { '2026-12-22T05:00Z': 80, '2026-12-23T05:00Z': null, '2026-12-24T05:00Z': 81, '2026-12-24T18:00Z': 82 } },
    'BZ=F': { price: 90, closes: { '2026-12-23T05:00Z': 89, '2026-12-24T05:00Z': 90 } },
  });
  const { rows } = await fetchHistory('1M');
  assert.deepEqual(rows, [
    { date: '2026-12-23', wti: 80, brent: 89, spread: 9 },
    { date: '2026-12-24', wti: 82, brent: 90, spread: 8 },
  ]);
});

test('without a crude price there is no answer, so that the backup is used', async () => {
  yahooAnswers({ 'CL=F': { price: 80, closes: { '2026-12-24T05:00Z': 80 } } });
  await assert.rejects(fetchQuotes(), /no prices for BZ=F/);
  globalThis.fetch = async () => new Response('', { status: 429 });
  await assert.rejects(fetchQuotes(), /HTTP 429/);
});
