import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertStore, checkAlerts, parseAlerts, type PriceAlert } from '../app/libs/alerts.ts';

const NOW = new Date('2026-12-28T12:00:00Z');
const rise: PriceAlert = { id: 'rise', crude: 'wti', target: 85, rising: true };
const fall: PriceAlert = { id: 'fall', crude: 'wti', target: 75, rising: false };
const reached = (alerts: PriceAlert[]) => alerts.filter((a) => a.reached).map((a) => a.id);

test('an alert goes off when the price gets to its target or beyond', () => {
  assert.deepEqual(reached(checkAlerts([rise, fall], { wti: 80 }, NOW)), []);
  assert.deepEqual(reached(checkAlerts([rise, fall], { wti: 85 }, NOW)), ['rise']);
  assert.deepEqual(reached(checkAlerts([rise, fall], { wti: 74.2 }, NOW)), ['fall']);
  assert.deepEqual(checkAlerts([rise], { wti: 90 }, NOW)[0].reached, { price: 90, at: '2026-12-28T12:00:00.000Z' });
});

test('an alert goes off once, and only for its own crude', () => {
  const once = checkAlerts([rise], { wti: 90 }, NOW);
  assert.equal(checkAlerts(once, { wti: 95 }, NOW), once);
  const waiting = [rise];
  assert.equal(checkAlerts(waiting, { brent: 90 }, NOW), waiting);
  assert.equal(checkAlerts(waiting, {}, NOW), waiting);
});

test('damaged storage counts as no alerts', () => {
  assert.deepEqual(parseAlerts('{oops'), []);
  assert.deepEqual(parseAlerts('{"id":1}'), []);
  assert.deepEqual(parseAlerts(JSON.stringify([rise])), [rise]);
});

test('alerts still work where the browser refuses storage', () => {
  // Node has no localStorage to use here, like a browser that blocks it.
  let told = 0;
  Object.assign(globalThis, { window: { addEventListener() {}, removeEventListener() {} } });
  const stop = alertStore.subscribe(() => told++);
  alertStore.write([rise]);
  assert.deepEqual(parseAlerts(alertStore.read()), [rise]);
  stop();
  alertStore.write([]);
  assert.equal(told, 1);
});
