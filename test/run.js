'use strict';
/* Regressionstest der Online-Version: startet den Server lokal und spielt die wichtigsten Abläufe im Browser durch.
   Aufruf:  npm test        (braucht Playwright:  npm i --no-save playwright && npx playwright install chromium)
   Alle Testdaten sind erfunden (Haushalt „Muster“). */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
let chromium; try { ({ chromium } = require(process.env.PLAYWRIGHT || 'playwright')); } catch (e) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const ROOT = path.join(__dirname, '..'), FX = path.join(__dirname, 'fixtures'), OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const PORT = 3900 + Math.floor(Math.random() * 90), URL = `http://127.0.0.1:${PORT}/`;
let fails = 0; const ok = (c, m, x) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (x !== undefined ? '  → ' + (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 260) : '')); if (!c) fails++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv = null;
async function server(version) {
  if (srv) { srv.kill(); await new Promise((r) => srv.once('exit', r)); }
  srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT) }, version ? { APP_VERSION: version } : {}), stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { const up = await new Promise((r) => http.get(URL + 'healthz', (x) => { x.resume(); r(x.statusCode === 200); }).on('error', () => r(false))); if (up) return; await sleep(100); }
  throw new Error('Server startet nicht');
}
(async () => {
  await server('v1');
  const b = await chromium.launch(process.env.CHROME_PATH || fs.existsSync('/usr/bin/google-chrome') ? { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {});
  const errs = [];
  const watch = (p) => { p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_(NAME_NOT_RESOLVED|TUNNEL|PROXY|CONNECTION|INTERNET)|version\.json/.test(m.text() + ' ' + (m.location().url || ''))) errs.push('CONSOLE ' + m.text().slice(0, 220) + ' @' + (m.location().url || '')); }); };
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage(); watch(p);
  const st = () => p.evaluate(() => { const s = APP.state(); return { step: WIZ.current().k, nom: s.hh.A && s.hh.A.nom, items: s.items.length, docs: s.docs.map((d) => d.name + ':' + d.status), ver: Updater.version.v, tag: (document.getElementById('verTag') || {}).textContent, backups: Updater.backups(), n0701: (s.forms && JSON.stringify(s.forms).length) || 0, raw: localStorage.getItem('lux-steuer-2025').length }; });
  const jump = (k) => p.evaluate((k) => { const i = WIZ.steps().findIndex((x) => x.k === k); document.querySelector('[data-jump="' + i + '"]').click(); }, k);

  // ---------- 1) Seite lädt, Version sichtbar ----------
  await p.goto(URL); await p.waitForTimeout(1200); let s = await st();
  ok(s.ver === 'v1' && /Version v1/.test(s.tag) && s.step === 'start', '1 Seite lädt vom Server, Version wird angezeigt', s.tag);
  ok(await p.evaluate(() => document.querySelectorAll('#f100 .fpage img').length === 20 && document.querySelector('#f100 .fpage img').naturalWidth > 500), '1b Formularseiten (Bilder) vom Server geladen');

  // ---------- 2) Geführter Ablauf: Vorjahr → Lohn → Prüfen → PDF speichern ----------
  await p.click('#wNext'); await p.waitForTimeout(300); await p.click('[data-ans="yes"]'); await p.waitForTimeout(200);
  await p.setInputFiles('#prevIn', [path.join(FX, 'Erklaerung_2024.pdf'), path.join(FX, 'Anlage190_2024.pdf')]); await p.waitForTimeout(3500); s = await st();
  ok(s.nom === 'Muster' && s.items >= 9 && s.docs.every((d) => /fertig/.test(d)), '2a Vorjahreserklärung + Anlage übernommen', { items: s.items, docs: s.docs });
  await jump('salary'); await p.waitForTimeout(300); await p.setInputFiles('#fileIn', path.join(FX, 'cert_A.pdf')); await p.waitForTimeout(3500); s = await st();
  ok(s.docs.some((d) => /cert_A\.pdf:fertig/.test(d)), '2b Lohnbescheinigung ausgelesen (ohne KI)', s.docs);
  await jump('save'); await p.waitForTimeout(400); await p.click('[data-act="savePdf"]'); await p.waitForTimeout(400);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-savei="0"]')]); const pdfPath = path.join(OUT, 'vordruck100.pdf'); await dl.saveAs(pdfPath);
  const PDFLib = require(path.join(ROOT, 'public/vendor/pdf-lib.min.js')); const form = (await PDFLib.PDFDocument.load(fs.readFileSync(pdfPath))).getForm();
  const fv = (n) => { try { return form.getTextField(n).getText(); } catch (e) { return null; } };
  ok(fv('A.0101') === 'Muster' && /^\d{13}$/.test(fv('F.0105') || '') && +fv('N.0701') > 1000 && +fv('T.2038') > 1000, '2c Ausgefülltes PDF gespeichert, Eingabe- und Summenfelder stimmen', { nom: fv('A.0101'), brut: fv('N.0701'), zvE: fv('T.2038'), datei: dl.suggestedFilename() });
  await p.evaluate(() => { const c = document.querySelector('[data-closedlg]'); if (c) c.click(); }); await p.waitForTimeout(200);

  // Handeingaben: links im Assistenten und rechts im Formular
  await jump('hh'); await p.waitForTimeout(300);
  await p.evaluate(() => { const el = document.querySelector('[data-bind="hh.A.tel"]') || document.querySelector('[data-bind^="hh.A."]'); el.focus(); el.value = '621 000 111'; el.dispatchEvent(new Event('input', { bubbles: true })); el.blur(); });
  await p.evaluate(() => { const el = document.querySelector('#f100 input.ff:not(.fro):not([type=checkbox]):not([type=radio])'); el.focus(); el.value = 'Handeingabe'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); });
  await p.waitForTimeout(300); const manual = await p.evaluate(() => document.querySelectorAll('#f100 .fman').length); const before = await p.evaluate(() => localStorage.getItem('lux-steuer-2025'));
  ok(manual >= 1 && /621 000 111/.test(before) && /Handeingabe/.test(before), '2d Handeingaben (Assistent + Formular) sind gespeichert');

  // ---------- 3) UPDATE: neue Programmversion auf dem Server, Daten bleiben ----------
  await server('v2');
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
  await p.waitForTimeout(1800);                                  // kurz nichts tun = „fertig getippt“
  const nav = p.waitForEvent('load', { timeout: 15000 }); await p.evaluate(() => { Updater.check(); }); await nav; await p.waitForTimeout(1200); s = await st();
  const after = await p.evaluate(() => localStorage.getItem('lux-steuer-2025'));
  const same = (a, c) => { const x = JSON.parse(a), y = JSON.parse(c); delete x.updated; delete y.updated; return JSON.stringify(x) === JSON.stringify(y); };
  ok(s.ver === 'v2' && /Version v2/.test(s.tag), '3a Neue Version wurde von selbst geladen', s.tag);
  ok(same(before, after) && s.nom === 'Muster' && s.step === 'hh', '3b Alle Angaben nach dem Update unverändert (gleicher Schritt, gleiche Werte)', { items: s.items, step: s.step });
  ok(await p.evaluate(() => document.querySelectorAll('#f100 .fman').length >= 1 && Array.from(document.querySelectorAll('#f100 input.ff')).some((e) => e.value === 'Handeingabe')), '3c Handeingabe im Formular nach dem Update noch da');
  ok(s.backups.length === 1 && s.backups[0].ver === 'v1' && /Update/.test(s.backups[0].why), '3d Sicherung vor dem Update automatisch angelegt', s.backups[0]);
  ok(await p.evaluate(() => !!document.getElementById('updToast')), '3e Hinweis „Programm aktualisiert“ erscheint');

  // ---------- 4) Update kommt, während getippt wird: nicht mittendrin neu laden ----------
  await server('v3');
  await p.evaluate(() => { const el = document.querySelector('[data-bind="hh.A.tel"]') || document.querySelector('[data-bind^="hh.A."]'); el.focus(); });
  await p.keyboard.type('9'); await p.evaluate(() => Updater.check()); await p.waitForTimeout(2600);
  ok(await p.evaluate(() => Updater.version.v === 'v2' && !!document.getElementById('updBar')), '4a Beim Tippen: kein Neuladen, stattdessen Hinweisleiste');
  const nav2 = p.waitForEvent('load', { timeout: 15000 }); await p.click('#updBar button'); await nav2; await p.waitForTimeout(1000); s = await st();
  const tel = await p.evaluate(() => APP.state().hh.A.tel);
  ok(s.ver === 'v3' && tel.length === 12 && tel.replace('9', '') === '621 000 111', '4b „Jetzt aktualisieren“: Version v3, gerade getippte Ziffer übernommen', tel);
  ok(s.backups.length === 2 && s.backups[0].ver === 'v2', '4c Zweite Sicherung angelegt', s.backups.map((x) => x.ver));

  // ---------- 5) Sicherung wiederherstellen ----------
  await p.evaluate(() => { const x = APP.state(); x.hh.A.nom = 'Kaputt'; x.items = []; APP.setState(x); }); await p.waitForTimeout(300);
  await p.click('#openSettings'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => /Programmversion/.test(document.querySelector('#side').innerText) && document.querySelectorAll('[data-restore]').length === 2), '5a Einstellungen zeigen Version und Sicherungen');
  await p.click('[data-restore="0"]'); await p.click('[data-restore="0"]'); await p.waitForTimeout(500); s = await st();
  ok(s.nom === 'Muster' && s.items >= 9 && s.backups.length === 3, '5b Wiederherstellen bringt den Stand zurück (und sichert den Stand davor)', { nom: s.nom, items: s.items, backups: s.backups.length });

  // ---------- 6) Projektdatei sichern und in frischem Browser laden (Umzug auf anderes Gerät / aus der alten Einzeldatei) ----------
  await p.click('#openSettings'); await p.waitForTimeout(200);
  const [dl2] = await Promise.all([p.waitForEvent('download'), p.click('#exportJson')]); const jsonPath = path.join(OUT, 'projekt.json'); await dl2.saveAs(jsonPath);
  const ctx2 = await b.newContext({ viewport: { width: 950, height: 900 } }); const q = await ctx2.newPage(); watch(q); await q.goto(URL); await q.waitForTimeout(1000);
  ok(await q.evaluate(() => APP.state().items.length === 0), '6a Frischer Browser startet leer');
  await q.setInputFiles('#importJson', jsonPath); await q.waitForTimeout(800);
  ok(await q.evaluate(() => APP.state().hh.A.nom === 'Muster' && APP.state().items.length >= 9 && /Projektdatei geladen/.test((document.querySelector('.flash') || {}).innerText || '')), '6b Projektdatei geladen – alles übernommen');
  // alte, unvollständige und kaputte Stände dürfen das Programm nicht zum Absturz bringen
  for (const [name, raw] of [['Stand ohne neue Felder', JSON.stringify({ v: 1, hh: { A: { nom: 'Alt' } }, items: [{ id: 'a', type: 'salary', person: 'A', data: { brut: 50000 } }], docs: [{ id: 'd', name: 'x.pdf', status: 'liest …', step: 'salary' }] })], ['kaputter Stand', '{"v":1,"hh":null,"items":"x","wiz":7'], ['falsche Typen', JSON.stringify({ v: 1, hh: 5, items: {}, docs: null, wiz: null, settings: null })]]) {
    await q.evaluate((raw) => localStorage.setItem('lux-steuer-2025', raw), raw); await q.reload(); await q.waitForTimeout(900);
    const r = await q.evaluate(() => ({ ok: !!document.querySelector('.wstep h1') && Array.isArray(APP.state().items), nom: APP.state().hh.A.nom || '', doc: (APP.state().docs[0] || {}).status || '' }));
    ok(r.ok && (name !== 'Stand ohne neue Felder' || (r.nom === 'Alt' && r.doc === 'Fehler')), '6c Robust gegen: ' + name, r);
  }
  await ctx2.close();

  // ---------- 7) Datei ins Fenster ziehen (Kurzcheck) ----------
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(900);
  await p.evaluate(async (b64) => { const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'Erklaerung_2024.pdf', { type: 'application/pdf' })); for (const t of ['dragenter', 'dragover', 'drop']) document.body.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt })); }, fs.readFileSync(path.join(FX, 'Erklaerung_2024.pdf')).toString('base64'));
  await p.waitForTimeout(3500); s = await st();
  ok(s.step === 'prev' && s.nom === 'Muster', '7 Hineingezogene Vorjahreserklärung wird übernommen', s.docs);

  // ---------- 8) Server: Kopfzeilen und Schutz ----------
  const get = (u, h) => new Promise((r) => http.get(URL + u, { headers: h || {} }, (x) => { let n = 0; x.on('data', (c) => { n += c.length; }); x.on('end', () => r({ s: x.statusCode, h: x.headers, n })); }));
  const idx = await get(''); const again = await get('', { 'If-None-Match': idx.h.etag }); const trav = await get('%2e%2e/server.js'); const pk = await get('package.json');
  ok(idx.s === 200 && idx.h['cache-control'] === 'no-cache' && /frame-ancestors 'none'/.test(idx.h['content-security-policy']) && /noindex/.test(idx.h['x-robots-tag']), '8a Sicherheits-Kopfzeilen gesetzt, kein Zwischenspeichern ohne Rückfrage');
  ok(again.s === 304 && trav.s === 404 && pk.s === 404, '8b Unveränderte Datei → 304; nichts außerhalb von public/ erreichbar', { again: again.s, trav: trav.s, pk: pk.s });

  console.log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); if (errs.length) fails++;
  await b.close(); srv.kill();
  console.log(fails ? fails + ' FEHLGESCHLAGEN' : 'ALLE TESTS BESTANDEN'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e); if (srv) srv.kill(); process.exit(2); });
