'use strict';
/* Kleiner Webserver ohne Abhängigkeiten: liefert das Programm aus public/ aus.
   Dazu ein geschützter Speicher (/api/…): Stand, Belegdateien und ein Eingang für Belege und Korrekturen, die Claude im Auftrag des Nutzers ablegt.
   Zugriff nur mit dem Schlüssel aus der Umgebungsvariable APP_TOKEN (Kopfzeile „Authorization: Bearer …“); ohne APP_TOKEN ist der Speicher aus.
   Daten liegen in DATA_DIR (auf Railway ein eigenes Volume). */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), zlib = require('zlib');

const ROOT = path.join(__dirname, 'public');
const PORT = +process.env.PORT || 3000;
const TOKEN = String(process.env.APP_TOKEN || ''); const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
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

// ---------- geschützter Speicher ----------
const J = (res, status, obj) => send(res, status, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, JSON.stringify(obj));
function authed(req) { if (TOKEN.length < 16) return false; const m = String(req.headers.authorization || '').match(/^Bearer (.+)$/); if (!m) return false; const a = Buffer.from(m[1]), b = Buffer.from(TOKEN); return a.length === b.length && crypto.timingSafeEqual(a, b); }
function body(req, max) { return new Promise((res, rej) => { const parts = []; let n = 0; req.on('data', (c) => { n += c.length; if (n > max) { rej(new Error('zu groß')); req.destroy(); } else parts.push(c); }); req.on('end', () => res(Buffer.concat(parts))); req.on('error', rej); }); }
const dir = (...p) => { const d = path.join(DATA, ...p); fs.mkdirSync(d, { recursive: true }); return d; };
function writeAtomic(file, buf) { const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, file); }
function readMeta() { try { return JSON.parse(fs.readFileSync(path.join(dir(), 'meta.json'), 'utf8')); } catch (e) { return { rev: 0 }; } }
const safeId = (x) => /^[A-Za-z0-9._-]{1,120}$/.test(x) && !/^\.+$/.test(x);
async function api(req, res, p) {
  if (!TOKEN) return J(res, 503, { error: 'Server-Speicher ist nicht eingerichtet (APP_TOKEN fehlt).' });
  if (!authed(req)) return J(res, 401, { error: 'Schlüssel fehlt oder ist falsch.' });
  const m = req.method; const q = new URL(req.url, 'http://x').searchParams;
  try {
    if (p === '/api/ping') return J(res, 200, { ok: true, rev: readMeta().rev });
    if (p === '/api/state') {
      const meta = readMeta(); const f = path.join(dir(), 'state.json');
      if (m === 'GET') { if (!meta.rev || !fs.existsSync(f)) return J(res, 200, { rev: 0, state: null }); if (q.get('rev') && +q.get('rev') === meta.rev) return send(res, 204, { 'Cache-Control': 'no-store' }, ''); return send(res, 200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, `{"rev":${meta.rev},"by":${JSON.stringify(meta.by || '')},"state":${fs.readFileSync(f, 'utf8')}}`); }
      if (m === 'PUT') { const j = JSON.parse((await body(req, 20e6)).toString('utf8')); if (!j || !j.state || typeof j.state !== 'object') return J(res, 400, { error: 'state fehlt' });
        if (meta.rev && +j.baseRev !== meta.rev) return J(res, 409, { rev: meta.rev });
        if (meta.rev && fs.existsSync(f)) { const hd = dir('verlauf'); fs.copyFileSync(f, path.join(hd, `rev-${String(meta.rev).padStart(6, '0')}.json`)); const old = fs.readdirSync(hd).sort(); old.slice(0, Math.max(0, old.length - 40)).forEach((x) => fs.unlinkSync(path.join(hd, x))); }
        writeAtomic(f, JSON.stringify(j.state)); const nm = { rev: meta.rev + 1, by: String(j.by || 'programm').slice(0, 40), at: new Date().toISOString() }; writeAtomic(path.join(dir(), 'meta.json'), JSON.stringify(nm)); return J(res, 200, { rev: nm.rev }); }
    }
    let mm = p.match(/^\/api\/(files|inbox)(?:\/([^/]+))?$/);
    if (mm) { const kind = mm[1], id = mm[2]; const d = dir(kind);
      if (!id && m === 'GET') return J(res, 200, fs.readdirSync(d).filter((x) => !x.endsWith('.tmp')).sort().map((x) => ({ id: x, size: fs.statSync(path.join(d, x)).size })));
      if (!id || !safeId(id)) return J(res, 400, { error: 'ungültiger Name' }); const f = path.join(d, id);
      if (m === 'PUT') { writeAtomic(f, await body(req, 45e6)); return J(res, 200, { ok: true, id }); }
      if (m === 'GET') { if (!fs.existsSync(f)) return J(res, 404, { error: 'nicht da' }); const buf = fs.readFileSync(f); return send(res, 200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': buf.length }, buf); }
      if (m === 'DELETE') { if (fs.existsSync(f)) fs.unlinkSync(f); return J(res, 200, { ok: true }); }
    }
    return J(res, 404, { error: 'unbekannt' });
  } catch (e) { return J(res, 500, { error: String(e && e.message || e).slice(0, 200) }); }
}

http.createServer((req, res) => {
  const head = req.method === 'HEAD';
  if (/^\/api\//.test(req.url || '')) { let ap; try { ap = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return J(res, 400, { error: 'Ungültige Adresse' }); } return api(req, res, ap); }
  if (req.method !== 'GET' && !head) return send(res, 405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' }, 'Nicht erlaubt');
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { return send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Ungültige Adresse'); }
  if (p === '/healthz') return send(res, 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, 'ok', head);
  if (p === '/version.json') return send(res, 200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }, JSON.stringify(VERSION), head);
  if (p === '/version.js') return send(res, 200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-store' }, 'window.APP_VERSION=' + JSON.stringify(VERSION) + ';', head);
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
