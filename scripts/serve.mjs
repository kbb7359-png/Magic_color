import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';

const root = resolve(process.env.MAGIC_DIST || 'dist');
const prefix = process.env.MAGIC_PREFIX || '/magic_color/';
const port = Number(process.env.MAGIC_PORT || 4173);
const host = '127.0.0.1';
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === prefix.slice(0, -1)) {
      res.writeHead(308, { Location: prefix });
      return res.end();
    }
    if (!url.pathname.startsWith(prefix)) throw new Error('URL hors du site');
    const path = resolve(root, decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html');
    if (!path.startsWith(root + sep) || !(await stat(path)).isFile()) throw new Error('Fichier introuvable');
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    if (req.method === 'HEAD') return res.end();
    createReadStream(path).pipe(res);
  } catch {
    res.writeHead(404).end('Fichier introuvable');
  }
}).listen(port, host, () => console.log(`http://${host}:${port}${prefix}`));
