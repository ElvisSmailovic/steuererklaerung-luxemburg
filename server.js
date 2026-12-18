'use strict';
/* Kleiner Webserver ohne Abhängigkeiten: liefert das Programm aus public/ aus.
   Auf dem Server liegen nur Programmdateien – keine Steuerdaten. Die bleiben im Browser des Nutzers. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

const ROOT = path.join(__dirname, 'public');
const PORT = +process.env.PORT || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json; charset=utf-8' };
const COMPRESS = /^(text\/|application\/json|application\/manifest|image\/svg)/;

// Alle Dateien beim Start einlesen (rund 9 MB) – schnell und ohne Dateizugriffe pro Anfrage
const files = new Map();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    const buf = fs.readFileSync(p); const type = TYPES[path.extname(e.name).toLowerCase()] || 'application/octet-stream';
    files.set('/' + path.relative(ROOT, p).split(path.sep).join('/'), { buf, type, etag: '"' + crypto.createHash('sha1').update(buf).digest('hex').slice(0, 20) + '"', gz: COMPRESS.test(type) ? zlib.gzipSync(buf, { level: 9 }) : null });
  }
})(ROOT);

// Programmversion = Prüfsumme über alle ausgelieferten Dateien: ändert sich genau dann, wenn sich das Programm ändert
const h = crypto.createHash('sha256');
for (const k of [...files.keys()].sort()) { h.update(k); h.update(files.get(k).buf); }
const VERSION = { v: process.env.APP_VERSION || h.digest('hex').slice(0, 8), t: new Date().toISOString(), commit: (process.env.RAILWAY_GIT_COMMIT_SHA || '').slice(0, 7), msg: String(process.env.RAILWAY_GIT_COMMIT_MESSAGE || '').split('\n')[0].slice(0, 120) };

const FILELIST = JSON.stringify([...files.keys()].sort());
const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' data: https://fonts.gstatic.com", "img-src 'self' data: blob:", "connect-src 'self' data: blob: https://api.anthropic.com https://cdn.jsdelivr.net", "object-src 'none'", "base-uri 'self'", "form-action 'none'", "frame-ancestors 'none'"].join('; ');
const BASE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow', 'Strict-Transport-Security': 'max-age=31536000', 'Content-Security-Policy': CSP };

function send(res, status, headers, body, head) { res.writeHead(status, Object.assign({}, BASE, headers)); res.end(head ? undefined : body); }

http.createServer((req, res) => {
  const head = req.method === 'HEAD';
  if (req.method !== 'GET' && !head) return send(res, 405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' }, 'Nicht erlaubt');
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Ungültige Adresse'); }
  if (p === '/healthz') return send(res, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, 'ok', head);
  if (p === '/version.json') return send(res, 200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, JSON.stringify(VERSION), head);
  if (p === '/version.js') return send(res, 200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }, 'window.APP_VERSION=' + JSON.stringify(VERSION) + ';', head);
  /* Änderungen, die Claude für einen bestimmten gespeicherten Stand vorbereitet (Umgebungsvariable APP_PATCHES, nicht im Repository).
     Sie verweisen nur auf zufällige Eintrags-Kennungen und Beträge; angewendet werden sie im Browser des Nutzers, einmalig und mit Sicherung vorher. */
  if (p === '/patch.json') { let body = '[]'; try { const j = JSON.parse(process.env.APP_PATCHES || '[]'); if (Array.isArray(j)) body = JSON.stringify(j); } catch (e) { /* ungültig → nichts */ } return send(res, 200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, body, head); }
  if (p === '/files.json') return send(res, 200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, FILELIST, head);   // für den Offline-Speicher des Programms
  if (p === '/') p = '/index.html';
  const f = files.get(p);
  if (!f) return send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, 'Nicht gefunden', head);
  // no-cache = der Browser fragt bei jedem Laden nach, ob sich die Datei geändert hat (ETag) – Updates kommen sofort an
  const hd = { 'Content-Type': f.type, 'Cache-Control': 'no-cache', ETag: f.etag, Vary: 'Accept-Encoding' };
  if (req.headers['if-none-match'] === f.etag) return send(res, 304, hd, '', true);
  if (f.gz && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) { hd['Content-Encoding'] = 'gzip'; hd['Content-Length'] = f.gz.length; return send(res, 200, hd, f.gz, head); }
  hd['Content-Length'] = f.buf.length; send(res, 200, hd, f.buf, head);
}).listen(PORT, '0.0.0.0', () => console.log(`Steuererklärung-Assistent läuft auf Port ${PORT} · Version ${VERSION.v}${VERSION.commit ? ' · Commit ' + VERSION.commit : ''} · ${files.size} Dateien`));
