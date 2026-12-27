/** Local preview at http://localhost:8080/kauha/, the same sub-path GitHub Pages uses. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../docs', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
/** `replace` maps a path to other contents, so tests can use their own settings. */
export const serve = (port = 8080, replace = {}) => new Promise((ok) => {
  const s = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!path.startsWith('/kauha/')) return res.writeHead(302, { location: '/kauha/' }).end();
    const file = path.slice(6).endsWith('/') ? '/index.html' : path.slice(6);
    let body;
    try { body = replace[file] ?? await readFile(root + file); } catch { return res.writeHead(404).end('Not found'); }
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
  }).listen(port, () => ok(s));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) serve().then(() => console.log('http://localhost:8080/kauha/'));
