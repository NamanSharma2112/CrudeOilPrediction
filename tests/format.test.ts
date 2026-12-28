import assert from 'node:assert/strict';
import { test } from 'node:test';
import { day, fullDay, signedPercent, usd, weekday } from '../app/libs/format.ts';

test('shows a trading day as that day in every time zone', () => {
  const zone = process.env.TZ;
  for (const tz of ['Pacific/Honolulu', 'UTC', 'Asia/Kolkata', 'Pacific/Auckland']) {
    process.env.TZ = tz;
    assert.equal(day('2026-12-28'), 'Dec 28', tz);
    assert.equal(weekday('2026-12-28'), 'Mon, Dec 28', tz);
    assert.equal(fullDay('2027-01-04'), 'Jan 4, 2027', tz);
  }
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

test('writes prices and changes', () => {
  assert.equal(usd(84.2), '$84.20');
  assert.equal(usd(-37.63), '-$37.63');
  assert.deepEqual([3.45, 0, -3.2].map(signedPercent), ['+3.5%', '0.0%', '-3.2%']);
});
