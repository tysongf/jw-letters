// Serves client/dist exactly like a static host would, applying the real client/public/_headers
// (CSP etc.), so the e2e suite fails on any Content-Security-Policy violation.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.txt': 'text/plain' };

export function startStaticServer(dist, port) {
  const root = resolve(dist);
  const headerFile = join(root, '_headers');
  const globalHeaders = {};
  if (existsSync(headerFile)) {
    let inGlobal = false;
    for (const line of readFileSync(headerFile, 'utf8').split('\n')) {
      if (/^\S/.test(line)) inGlobal = line.trim() === '/*';
      else if (inGlobal && line.includes(':')) { const i = line.indexOf(':'); globalHeaders[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
    }
  }
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404, globalHeaders).end('not found'); return; }
    res.writeHead(200, { ...globalHeaders, 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}
