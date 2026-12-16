/* Run the notebook locally, sync included, without Netlify:
 *
 *   node break/dev-server.mjs            then open http://localhost:8787/break/
 *
 * Serves the repository as static files and answers /api/break with the same
 * handler the Netlify function uses (and the calorie tracker's /api/sync with
 * its merge rules, so connected departments work), backed by memory (restarting the server
 * forgets the "server copy"; each browser keeps its own). localhost counts as
 * a secure page, so encryption and Touch ID unlock work here too. */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleBreakSync } from '../netlify/lib/break-sync.mjs';
import { memoryStore } from './test/memory-store.mjs';
import { mergeDocs } from '../netlify/lib/merge.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8787;
const store = memoryStore();
const calorie = new Map();   // the calorie tracker's /api/sync, same merge rules as its function
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml'
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/api/break') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const r = await handleBreakSync(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), store);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(Buffer.from(await r.arrayBuffer()));
    return;
  }
  if (url.pathname === '/api/sync') {
    const key = req.headers['x-sync-key'] || '';
    const send = (body, status = 200) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (!/^[a-f0-9]{64}$/.test(key)) return send({ error: 'Bad or missing sync key.' }, 400);
    if (req.method === 'GET') return send({ doc: calorie.get(key) || null, merge: 1 });
    if (req.method === 'PUT') {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const merged = mergeDocs(calorie.get(key), JSON.parse(Buffer.concat(chunks).toString()));
      calorie.set(key, merged);
      return send({ ok: true, savedAt: Date.now(), doc: merged, merge: 1 });
    }
    return send({ error: 'Method not allowed.' }, 405);
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  try {
    const data = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
}).listen(PORT, () => console.log(`Break Notebook: http://localhost:${PORT}/break/`));
