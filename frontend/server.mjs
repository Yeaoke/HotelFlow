import http from 'node:http';
import https from 'node:https';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { isRoomImagePath } from './src/hotel.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json' };
const imageTypes = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const port = Number(process.env.PORT || 5173);
const backend = new URL(process.env.HOTELFLOW_BACKEND_URL || 'http://127.0.0.1:8080');
const transport = backend.protocol === 'https:' ? https : http;
const apiPath = /^\/(rooms|auth|reservations|admin)(\/|$)/;

function proxyRequest(req, res, url) {
  const headers = {};
  for (const name of ['host', 'origin', 'accept', 'authorization', 'content-type', 'content-length']) {
    if (req.headers[name] !== undefined) headers[name] = req.headers[name];
  }
  const upstream = transport.request(backend, {
    method: req.method,
    path: url.pathname + url.search,
    headers,
    timeout: 15000
  }, response => {
    res.writeHead(response.statusCode, response.headers);
    response.on('error', () => res.destroy());
    response.pipe(res);
  });
  upstream.on('timeout', () => upstream.destroy(new Error('Backend response timed out')));
  upstream.on('error', () => {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ message: 'Сервер HotelFlow недоступен. Проверьте запуск backend.' }));
  });
  res.on('close', () => {
    if (!res.writableFinished) upstream.destroy();
  });
  req.pipe(upstream);
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (apiPath.test(url.pathname)) {
      proxyRequest(req, res, url);
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    if (isRoomImagePath(pathname)) {
      const directory = await realpath(path.resolve(root, '../room-images'));
      const file = await realpath(path.join(directory, path.basename(pathname)));
      if (path.dirname(file) !== directory) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const content = await readFile(file);
      res.writeHead(200, {
        'Content-Type': imageTypes[path.extname(pathname).toLowerCase()],
        'X-Content-Type-Options': 'nosniff'
      });
      res.end(content);
      return;
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(root, file);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !['index.html', 'config.js', 'agreement.html'].includes(relative) && !relative.startsWith('src' + path.sep)) {
      res.writeHead(404); res.end('Not found'); return;
    }
    const content = await readFile(file);
    res.writeHead(200, { 'Content-Type': (types[path.extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end(content);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`HotelFlow: http://localhost:${port}`));
