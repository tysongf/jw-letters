// Serves `client/dist` locally using the exact headers defined in `client/public/_headers`
// (including the strict Content-Security-Policy) so E2E tests catch any CSP violation.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain',
};

function parseGlobalHeaders(headersFilePath) {
  const headers = {};
  if (!existsSync(headersFilePath)) {
    return headers;
  }

  let insideGlobalBlock = false;
  for (const line of readFileSync(headersFilePath, 'utf8').split('\n')) {
    if (/^\S/.test(line)) {
      insideGlobalBlock = line.trim() === '/*';
    } else if (insideGlobalBlock && line.includes(':')) {
      const colonIndex = line.indexOf(':');
      const headerName = line.slice(0, colonIndex).trim();
      const headerValue = line.slice(colonIndex + 1).trim();
      headers[headerName] = headerValue;
    }
  }
  return headers;
}

export function startStaticServer(distDirectory, port) {
  const rootDirectory = resolve(distDirectory);
  const globalHeaders = parseGlobalHeaders(join(rootDirectory, '_headers'));

  const server = createServer((request, response) => {
    const requestPath = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const resolvedFilePath = normalize(join(rootDirectory, requestPath === '/' ? 'index.html' : requestPath));

    if (
      !resolvedFilePath.startsWith(rootDirectory) ||
      !existsSync(resolvedFilePath) ||
      statSync(resolvedFilePath).isDirectory()
    ) {
      response.writeHead(404, globalHeaders).end('not found');
      return;
    }

    const contentType = MIME_TYPES[extname(resolvedFilePath)] ?? 'application/octet-stream';
    response.writeHead(200, { ...globalHeaders, 'Content-Type': contentType }).end(readFileSync(resolvedFilePath));
  });

  return new Promise((resolveServer) => server.listen(port, '127.0.0.1', () => resolveServer(server)));
}
