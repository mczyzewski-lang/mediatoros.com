// Minimal static server for the built site (dist/). No dependencies.
// Used by `npm start`, e.g. on Railway, which provides PORT.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) file = root;
  if (file === root || path.endsWith('/')) file = join(root, 'index.html');
  try {
    const body = await readFile(file);
    const hashed = path.startsWith('/assets/');
    res.writeHead(200, {
      'Content-Type': types[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    // Routing is in the URL hash, so any unknown path gets the app shell.
    const body = await readFile(join(root, 'index.html'));
    res.writeHead(extname(path) ? 404 : 200, { 'Content-Type': types['.html'], 'Cache-Control': 'no-cache' });
    res.end(body);
  }
}).listen(port, '0.0.0.0', () => console.log(`MediatorOS is served on port ${port}`));
