import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { NewsEvent } from '../app/hooks/useConflicts.ts';
import { chance, expectedMove, otherWars, traffic } from '../app/libs/conflicts.ts';

const week = (tankers: number) => [{ date: '2026-12-13', tankers: 99 }, { date: '2026-12-20', tankers }];

test('traffic compares the latest week with the usual number', () => {
  assert.deepEqual(traffic({ usual: 50, weeks: week(25) }), { now: 25, usual: 50, change: -50, state: 'Far fewer than usual' });
  const state = (tankers: number) => traffic({ usual: 100, weeks: week(tankers) }).state;
  assert.deepEqual([0, 80, 95, 110, 150].map(state), [
    'Almost no tankers',
    'Fewer than usual',
    'About as usual',
    'About as usual',
    'More than usual',
  ]);
});

test('the yearly swing is scaled to a number of trading days', () => {
  assert.equal(expectedMove(40, 252), 40);
  assert.equal(expectedMove(40, 63), 20);
  assert.equal(expectedMove(37.47).toFixed(1), '5.3');
});

test('chances are never rounded to impossible or certain', () => {
  assert.deepEqual([0.2, 1, 15.5, 99, 99.7].map(chance), ['<1%', '1%', '16%', '99%', '>99%']);
});

test('other wars are listed once, with their latest event', () => {
  const event = (group: string, date: string, extra: Partial<NewsEvent> = {}): NewsEvent => ({
    group, date, topic: '', conflict: null, war: true, oil: false, text: `${group} ${date}`, sources: [], ...extra,
  });
  const wars = otherWars([
    event('Sudan', '2026-12-26'),
    event('Sudan', '2026-12-28'),
    event('Mali', '2026-12-28'),
    event('Congo', '2026-12-29'),
    event('Iran', '2026-12-29', { conflict: 'iran' }),
    event('Elections', '2026-12-29', { war: false }),
    event('', '2026-12-29'),
  ]);
  assert.deepEqual(wars.map(({ name, count, latest }) => [name, count, latest.date]), [
    ['Congo', 1, '2026-12-29'],
    ['Sudan', 2, '2026-12-28'],
    ['Mali', 1, '2026-12-28'],
  ]);
});
