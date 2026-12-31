import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../server.mjs';

async function serve(t, load) {
  const app = createApp(load).listen(0, '127.0.0.1');
  t.after(() => app.close());
  await once(app, 'listening');
  return (path, options) => fetch(`http://127.0.0.1:${app.address().port}${path}`, options);
}
const route = '/api/recap?login=octocat&year=2024';

test('serves the cover and assets, not the Node source', async t => {
  const get = await serve(t);
  assert.match(await (await get('/')).text(), /<title>Commit Replay/);
  assert.equal((await get('/tape.svg')).headers.get('Content-Type'), 'image/svg+xml');
  assert.equal((await get('/server.mjs')).status, 404);
  assert.equal((await get(route, { method: 'POST' })).status, 405);
});

test('invalid inputs never request a calendar', async t => {
  const load = t.mock.fn();
  const get = await serve(t, load);
  for (const query of ['year=2024', 'login=someone', 'login=me&year=2007', 'login=me&year=9999', 'login=me%2Fyou&year=2025']) {
    assert.equal((await get(`/api/recap?${query}`)).status, 400);
  }
  assert.equal(load.mock.callCount(), 0);
});

test('coalesces requests and caches by case-insensitive name and year', async t => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const load = t.mock.fn(async (name, year) => {
    if (year === 2023) return [];
    await gate;
    return [{ date: '2024-01-01', count: 11 }];
  });
  const get = await serve(t, load);
  const first = get(route);
  const second = get(route.replace('octocat', 'Octocat'));
  const empty = await get(route.replace('2024', '2023'));
  release();
  assert.deepEqual(await empty.json(), { summary: null });
  for (const response of await Promise.all([first, second, get(route)])) {
    assert.equal((await response.json()).summary.total, 11);
  }
  assert.equal(load.mock.callCount(), 2);
});

test('failed requests can be retried and do not return upstream messages', async t => {
  let calls = 0;
  const get = await serve(t, async () => {
    if (++calls === 1) throw Object.assign(new Error('internal details'), { status: 429 });
    return [];
  });
  const failed = await get(route);
  assert.equal(failed.status, 429);
  assert.doesNotMatch(await failed.text(), /internal details/);
  assert.equal((await get(route)).status, 200);
});

test('starting the server through a symlink still starts a listener', { timeout: 5000 }, async t => {
  const { spawn } = await import('node:child_process');
  const { mkdtemp, rm, symlink } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'replay-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const entry = join(dir, 'server.mjs');
  await symlink(new URL('../server.mjs', import.meta.url), entry);
  const child = spawn(process.execPath, [entry], { env: { PORT: '0' } });
  t.after(() => child.kill());
  const first = await Promise.race([once(child.stdout, 'data'), once(child, 'exit')]);
  assert.match(String(first[0]), /Commit Replay: http:/);
});
