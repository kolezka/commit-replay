import { createServer } from 'node:http';
import { readdir, readFile, realpath } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getCalendar } from './calendar.mjs';
import { recap, validLogin } from './public/recap.js';

const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain' };
const root = fileURLToPath(new URL('./public/', import.meta.url));
const assets = new Map();
for (const name of await readdir(root, { recursive: true })) {
  const type = types[extname(name)];
  if (type) assets.set('/' + name.replaceAll('\\', '/'), { type, body: await readFile(join(root, name)) });
}

export function createApp(load = getCalendar) {
  const cache = new Map();
  const pending = new Map();
  async function lookup(login, year) {
    const key = `${login.toLowerCase()}/${year}/${new Date().toISOString().slice(0, 10)}`;
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.result;
    if (pending.has(key)) return pending.get(key);
    if (pending.size >= 8) throw Object.assign(new Error('Busy'), { status: 429 });
    const request = load(login, year).then(recap);
    pending.set(key, request);
    try {
      const result = await request;
      if (cache.size >= 256) cache.delete(cache.keys().next().value);
      cache.set(key, { result, expires: Date.now() + 300_000 });
      return result;
    } finally {
      pending.delete(key);
    }
  }
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    if (!req.url.startsWith('/')) return res.writeHead(400).end();
    const { pathname, searchParams } = new URL('http://localhost' + req.url);
    if (pathname !== '/api/recap') {
      const asset = assets.get(pathname === '/' ? '/index.html' : pathname);
      if (!asset) return res.writeHead(404).end();
      return res.writeHead(200, { 'Content-Type': asset.type }).end(asset.body);
    }
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Robots-Tag', 'noindex');
    res.setHeader('Cache-Control', 'no-store');
    const login = searchParams.get('login');
    const year = Number(searchParams.get('year'));
    if (!validLogin(login) || !Number.isInteger(year) || year < 2008 || year > new Date().getUTCFullYear()) {
      return res.writeHead(400).end('{"error":"Invalid GitHub username or year"}');
    }
    try {
      const summary = await lookup(login, year);
      res.end(JSON.stringify({ summary }));
    } catch (error) {
      const status = [404, 429, 502].includes(error.status) ? error.status : 502;
      res.writeHead(status).end('{"error":"Calendar unavailable"}');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const server = createApp();
  server.listen(port, host, () => console.log(`Commit Replay: http://${host}:${server.address().port}`));
}
