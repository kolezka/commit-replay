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
const root = 'https://replay.raqz.link/';

test('serves the cover and assets, not the Node source', async t => {
  const get = await serve(t);
  assert.equal((await get('/')).status, 200);
  assert.equal((await get('/tape.svg')).headers.get('Content-Type'), 'image/svg+xml');
  assert.equal((await get('/server.mjs')).status, 404);
  assert.equal((await get(route, { method: 'POST' })).status, 405);
});

test('the cover identifies the site and preview before JavaScript runs', async t => {
  const get = await serve(t);
  const [head] = (await (await get('/')).text()).split('</head>');
  assert.match(head, /<title>Commit Replay[^<]*GitHub Year in Review/);
  for (const tag of [
    `link rel="canonical" href="${root}"`,
    'meta property="og:type" content="website"',
    `meta property="og:url" content="${root}"`,
    'meta property="og:title" content="Commit Replay',
    `meta property="og:image" content="${root}share.png"`,
    'meta name="twitter:card" content="summary_large_image"',
    `meta name="twitter:image" content="${root}share.png"`,
  ]) assert.ok(head.includes(`<${tag}`), `Missing ${tag}`);
  const json = head.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
  assert.ok(json, 'Missing JSON-LD');
  const site = JSON.parse(json[1]);
  assert.deepEqual([site['@type'], site.name, site.url], ['WebSite', 'Commit Replay', root]);
});

test('the shared preview is a 1200 by 630 PNG', async t => {
  const get = await serve(t);
  const image = await get('/share.png');
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('Content-Type'), 'image/png');
  const png = Buffer.from(await image.arrayBuffer());
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

test('crawlers discover only the cover and must not index recaps', async t => {
  const get = await serve(t, async () => []);
  const robots = await get('/robots.txt');
  assert.equal(robots.status, 200);
  assert.ok((await robots.text()).split(/\r?\n/).includes(`Sitemap: ${root}sitemap.xml`));
  const sitemap = await get('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('Content-Type'), /^application\/xml\b/);
  const locations = (await sitemap.text()).matchAll(/<loc>(.*?)<\/loc>/gs);
  assert.deepEqual(Array.from(locations, match => match[1].trim()), [root]);
  assert.equal((await get(route)).headers.get('X-Robots-Tag'), 'noindex');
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
