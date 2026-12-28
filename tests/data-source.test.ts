import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { NOT_YET, cached, isStaticDataMode, readDataFile, respondWith } from '../app/libs/data-source.ts';

const realFetch = globalThis.fetch;
const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const name of ['FASTAPI_URL', 'DATA_BASE_URL', 'DATA_READ_TOKEN', 'NODE_ENV']) delete env[name];
});

test('a deployed site reads the published files without any settings', () => {
  assert.equal(isStaticDataMode(), false);
  env.NODE_ENV = 'production';
  assert.equal(isStaticDataMode(), true);
  env.FASTAPI_URL = 'http://localhost:8000';
  assert.equal(isStaticDataMode(), false);
});

test('visitors share one result until it expires', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  let loads = 0;
  const load = async () => ++loads;
  assert.deepEqual(await Promise.all([cached('shared', 60, load), cached('shared', 60, load)]), [1, 1]);
  t.mock.timers.tick(61_000);
  assert.equal(await cached('shared', 60, load), 2);
});

test('a failure is not kept', async () => {
  await assert.rejects(cached('flaky', 60, async () => { throw new Error('down'); }));
  assert.equal(await cached('flaky', 60, async () => 'up'), 'up');
});

test('reads a file from the set address, with the token if there is one', async () => {
  Object.assign(env, { DATA_BASE_URL: 'https://example.com/data/', DATA_READ_TOKEN: 'abc' });
  let request: unknown;
  globalThis.fetch = async (url, init) => {
    request = [url, (init?.headers as Record<string, string>).Authorization];
    return Response.json({ ok: true });
  };
  assert.deepEqual(await readDataFile('one.json', 60), { ok: true });
  assert.deepEqual(request, ['https://example.com/data/one.json', 'token abc']);
});

test('says when a file is not there yet, and when it cannot be loaded', async () => {
  globalThis.fetch = async () => new Response('', { status: 404 });
  const missing = await respondWith(() => readDataFile('two.json', 60));
  assert.deepEqual([missing.status, await missing.json()], [503, { message: NOT_YET }]);
  globalThis.fetch = async () => new Response('', { status: 500 });
  assert.equal((await respondWith(() => readDataFile('three.json', 60))).status, 502);
});
