// The model sheet's server: the repo root as static files plus the review state.
// Run: node assets-next/serve.mjs   (PORT env overrides 5190)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..');
// REVIEW_FILE points a test run at a throwaway file, so it cannot touch the real review.
const reviewFile = process.env.REVIEW_FILE ? path.resolve(process.env.REVIEW_FILE) : path.join(here, 'review.json');
const lineupDir = path.join(here, 'renders', '_lineup');
const port = Number(process.env.PORT) || 5190;
const host = '127.0.0.1';
const SHEET = '/assets-next/sheet/';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
};

const STATUSES = new Set(['approved', 'changes', 'rejected']);
const NOTE_LIMIT = 4000;
const BODY_LIMIT = 64 * 1024;

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}

function sendJson(res, status, value) {
  send(res, status, JSON.stringify(value), { 'Content-Type': MIME['.json'] });
}

function readReview() {
  try {
    const value = JSON.parse(fs.readFileSync(reviewFile, 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function writeReview(review) {
  const tmp = `${reviewFile}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(review, null, 1)}\n`);
  fs.renameSync(tmp, reviewFile);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/** PUT body: { id, status?: 'approved' | 'changes' | 'rejected' | null, note?: string }. Merges one model's entry. */
async function putReview(req, res) {
  let patch;
  try {
    patch = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: 'The body must be JSON: { id, status, note }.' });
  }
  if (!patch || typeof patch.id !== 'string' || !/^[\w-]{1,80}$/.test(patch.id)) {
    return sendJson(res, 400, { error: 'id must be a model id.' });
  }
  if (patch.status != null && !STATUSES.has(patch.status)) {
    return sendJson(res, 400, { error: 'status must be approved, changes, rejected or null.' });
  }
  if (patch.note != null && typeof patch.note !== 'string') {
    return sendJson(res, 400, { error: 'note must be text.' });
  }
  const review = readReview();
  const entry = { ...(review[patch.id] || {}) };
  if ('status' in patch) {
    if (patch.status) entry.status = patch.status;
    else delete entry.status;
  }
  if ('note' in patch) entry.note = (patch.note || '').slice(0, NOTE_LIMIT);
  entry.updated = new Date().toISOString();
  if (!entry.status && !entry.note) delete review[patch.id];
  else review[patch.id] = entry;
  writeReview(review);
  return sendJson(res, 200, review);
}

function listLineups() {
  try {
    return fs
      .readdirSync(lineupDir)
      .filter((name) => /\.(png|jpe?g|webp)$/i.test(name))
      .sort()
      .map((name) => {
        const stat = fs.statSync(path.join(lineupDir, name));
        return { name: name.replace(/\.[^.]+$/, ''), path: `renders/_lineup/${name}`, bytes: stat.size, modified: stat.mtimeMs };
      });
  } catch {
    return [];
  }
}

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return send(res, 400, 'Bad path');
  }
  if (rel.includes('\0') || rel.split('/').some((part) => part.startsWith('.') && part.length > 0)) {
    return send(res, 404, 'Not found');
  }
  let file = path.resolve(repo, `.${path.posix.normalize(rel)}`);
  if (file !== repo && !file.startsWith(repo + path.sep)) return send(res, 404, 'Not found');
  let stat;
  try {
    stat = fs.statSync(file);
    if (stat.isDirectory()) {
      if (!pathname.endsWith('/')) return send(res, 302, '', { Location: `${pathname}/` });
      file = path.join(file, 'index.html');
      stat = fs.statSync(file);
    }
    // A symlink must not lead out of the repo either.
    const real = fs.realpathSync(file);
    if (real !== repo && !real.startsWith(repo + path.sep)) return send(res, 404, 'Not found');
  } catch {
    return send(res, 404, 'Not found');
  }
  const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (req.method === 'HEAD') return res.end();
  const stream = fs.createReadStream(file);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${host}:${port}`);
  const { pathname } = url;
  if (pathname === '/api/review') {
    if (req.method === 'GET') return sendJson(res, 200, readReview());
    if (req.method === 'PUT') {
      return void putReview(req, res).catch((error) => sendJson(res, 400, { error: String(error.message || error) }));
    }
    return send(res, 405, 'Method not allowed', { Allow: 'GET, PUT' });
  }
  if (pathname === '/api/lineups') {
    if (req.method === 'GET') return sendJson(res, 200, listLineups());
    return send(res, 405, 'Method not allowed', { Allow: 'GET' });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
  if (pathname === '/' || pathname === '/assets-next' || pathname === '/assets-next/') return send(res, 302, '', { Location: SHEET });
  if (pathname === '/favicon.ico') return send(res, 204, '');
  return serveStatic(req, res, pathname);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') console.error(`Port ${port} is in use. Start with another: PORT=5191 node assets-next/serve.mjs`);
  else console.error(error);
  process.exit(1);
});

server.listen(port, host, () => {
  console.log(`Model sheet: http://${host}:${port}${SHEET}`);
});
