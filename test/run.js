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
  const launchOpt = process.env.CHROME_PATH || fs.existsSync('/usr/bin/google-chrome') ? { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {};
  const b = await chromium.launch(launchOpt);
  const errs = [];
  const watch = (p) => { p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|ERR_(NAME_NOT_RESOLVED|TUNNEL|PROXY|CONNECTION|INTERNET)|version\.json/.test(m.text() + ' ' + (m.location().url || ''))) errs.push('CONSOLE ' + m.text().slice(0, 220) + ' @' + (m.location().url || '')); }); };
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage(); watch(p);
  const st = () => p.evaluate(() => { const s = APP.state(); return { step: WIZ.current().k, nom: s.hh.A && s.hh.A.nom, items: s.items.length, docs: s.docs.map((d) => d.name + ':' + d.status), ver: Updater.version.v, tag: (document.getElementById('verTag') || {}).textContent, backups: Updater.backups(), n0701: (s.forms && JSON.stringify(s.forms).length) || 0, raw: localStorage.getItem('lux-steuer-2025').length }; });
  const jump = (k) => p.evaluate((k) => { const i = WIZ.steps().findIndex((x) => x.k === k); document.querySelector('[data-jump="' + i + '"]').click(); }, k);

  // ---------- 1) Seite lädt, Version sichtbar ----------
  await p.goto(URL); await p.waitForTimeout(1200); let s = await st();
  ok(s.ver === 'v1' && /Version v1/.test(s.tag) && s.step === 'hh' && (await p.evaluate(() => WIZ.steps().length)) === 12 && (await p.$('#prevIn')) && (await p.$('label.prevzone')), '1 Seite lädt vom Server, Version wird angezeigt; erster Schritt enthält Vorjahr und Familie (12 Schritte)', s.tag);
  ok(await p.evaluate(() => document.querySelectorAll('#f100 .fpage img').length === 20 && document.querySelector('#f100 .fpage img').naturalWidth > 500), '1b Formularseiten (Bilder) vom Server geladen');

  // ---------- 2) Geführter Ablauf: Vorjahr → Lohn → Prüfen → PDF speichern ----------
  await p.setInputFiles('#prevIn', [path.join(FX, 'Erklaerung_2024.pdf'), path.join(FX, 'Anlage190_2024.pdf')]); await p.waitForTimeout(3500); s = await st();
  ok(s.nom === 'Muster' && s.items >= 9 && s.docs.every((d) => /fertig/.test(d)), '2a Vorjahreserklärung + Anlage übernommen', { items: s.items, docs: s.docs });
  await jump('salary'); await p.waitForTimeout(300); await p.setInputFiles('#fileIn', path.join(FX, 'cert_A.pdf')); await p.waitForTimeout(3500); s = await st();
  ok(s.docs.some((d) => /cert_A\.pdf:fertig/.test(d)), '2b Lohnbescheinigung ausgelesen (ohne KI)', s.docs);
  await jump('save'); await p.waitForTimeout(400); await p.click('[data-act="savePdf"]'); await p.waitForTimeout(400);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-savei="0"]')]); const pdfPath = path.join(OUT, 'vordruck100.pdf'); await dl.saveAs(pdfPath);
  const PDFLib = require(path.join(ROOT, 'public/vendor/pdf-lib.min.js')); const form = (await PDFLib.PDFDocument.load(fs.readFileSync(pdfPath))).getForm();
  const fv = (n) => { try { return form.getTextField(n).getText(); } catch (e) { return null; } };
  ok(fv('A.0101') === 'Muster' && /^\d{13}$/.test(fv('F.0105') || '') && +fv('N.0701') > 1000 && +fv('T.2038') > 1000, '2c Ausgefülltes PDF gespeichert, Eingabe- und Summenfelder stimmen', { nom: fv('A.0101'), brut: fv('N.0701'), zvE: fv('T.2038'), datei: dl.suggestedFilename() });
  const sel = (n) => { try { return (form.getDropdown(n).getSelected() || [])[0] || ''; } catch (e) { return null; } };
  ok(fv('A.0117') && fv('A.0118') === fv('A.0116') && fv('A.0119') === fv('A.0117') && fv('A.0122') === fv('A.0120') && fv('A.0123') === fv('A.0121') && sel('A.0125') === sel('A.0124') && /LUXEMBOURG/i.test(sel('A.0125')), '2c2 Verheiratet: gleiche Anschrift auch in der Spalte des Ehepartners', { strasse: fv('A.0118') + ' ' + fv('A.0119'), ort: fv('A.0122') + ' ' + fv('A.0123'), land: sel('A.0125') });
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
  ok(s.ver === 'v2' && /Version v2/.test(s.tag) && await p.evaluate(() => !!navigator.serviceWorker.controller), '3a Neue Version wurde von selbst geladen (Offline-Speicher aktiv, liefert trotzdem die neue Version)', s.tag);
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
  ok(s.step === 'hh' && s.nom === 'Muster', '7 Hineingezogene Vorjahreserklärung wird übernommen', s.docs);

  // ---------- 8) Server: Kopfzeilen und Schutz ----------
  const get = (u, h) => new Promise((r) => http.get(URL + u, { headers: h || {} }, (x) => { let n = 0; x.on('data', (c) => { n += c.length; }); x.on('end', () => r({ s: x.statusCode, h: x.headers, n })); }));
  const idx = await get(''); const again = await get('', { 'If-None-Match': idx.h.etag }); const trav = await get('%2e%2e/server.js'); const pk = await get('package.json');
  ok(idx.s === 200 && idx.h['cache-control'] === 'no-cache' && /frame-ancestors 'none'/.test(idx.h['content-security-policy']) && /noindex/.test(idx.h['x-robots-tag']), '8a Sicherheits-Kopfzeilen gesetzt, kein Zwischenspeichern ohne Rückfrage');
  ok(again.s === 304 && trav.s === 404 && pk.s === 404, '8b Unveränderte Datei → 304; nichts außerhalb von public/ erreichbar', { again: again.s, trav: trav.s, pk: pk.s });

  // ---------- 10) Jahres-Lohnbescheinigung: alle Formen werden ohne KI gelesen ----------
  const certs = await require('./certs.js').makeCerts(OUT);
  const ctx3 = await b.newContext({ viewport: { width: 1500, height: 950 } }); const c = await ctx3.newPage(); watch(c); await c.goto(URL); await c.waitForTimeout(800);
  const fresh = async (state) => { await c.evaluate(() => localStorage.clear()); await c.reload(); await c.waitForTimeout(700); if (state) await c.evaluate((s) => { const x = APP.state(); Object.assign(x.hh, s.hh); x.items = s.items || []; APP.setState(x); }, state); };
  const up = async (step, file) => { const n0 = await c.evaluate(() => APP.state().docs.length); await c.evaluate((k) => { const i = WIZ.steps().findIndex((x) => x.k === k); document.querySelector('[data-jump="' + i + '"]').click(); }, step); await c.waitForTimeout(250); await c.setInputFiles('#fileIn', file); await c.waitForFunction((n) => APP.state().docs.length > n && APP.state().docs.every((d) => !/^(liest|OCR)/.test(d.status)), n0, { timeout: 20000 }); await c.waitForTimeout(300); };
  const sal = () => c.evaluate(() => { const s = APP.state(); const r = APP.compute(); const sc = Object.keys(r.out)[0]; return { items: s.items.filter((i) => i.type === 'salary').map((i) => Object.assign({ person: i.person, tpl: !!i.prevYear }, i.data)), docs: s.docs.map((d) => ({ sum: d.summary || '', warn: (d.warnings || []).join(' '), st: d.status })), A: s.hh.A, B: s.hh.B, f701: r.out[sc].cases['N.0701'], f702: r.out[sc].cases['N.0702'] }; });
  const eq = (o, exp) => !!o && Object.entries(exp).every(([k, v]) => (typeof v === 'number' ? Math.abs((o[k] || 0) - v) < 0.01 : o[k] === v));
  const OFF = { brut: 52000, cotis: 5900, rts: 6500, fd: 990, regCompl: 1200, heuresSupp: 800, nuitDim: 300, autresExo: 1000, cis: 120, co2: 60 };
  await fresh(); await up('salary', certs.overlay); let w = await sal();
  ok(w.items.length === 1 && eq(w.items[0], { person: 'A', brut: 73500, cotis: 8100, rts: 11000, fd: 396, heuresSupp: 300, nuitDim: 200, autresExo: 500, cis: 120, co2: 60 }) && /rechnerisch geprüft/.test(w.docs[0].sum) && w.A.nom === 'Muster' && w.A.matricule === '1980010112345', '10a Nur Beträge als Text, Formular als Bild (wie KeyPaye): alle Felder gelesen, rechnerisch geprüft, Person erkannt', w.items[0]);
  await up('salary', certs.staat); w = await sal();
  ok(w.items.length === 2 && eq(w.items[1], { person: 'B', brut: 46000, cotis: 5200, rts: 3900 }) && /zweiten Person/.test(w.docs[1].warn) && w.B.matricule === '1982020212345', '10b Beschriftete Bescheinigung (wie Staat): gelesen, zweite Person erkannt, Hinweis auf fehlenden Partner', { item: w.items[1], warn: w.docs[1].warn.slice(0, 60) });
  const pair = { hh: { regime: 'married', collective: true, etatCivil: 'marie', A: { nom: 'Muster', prenom: 'Max' }, B: { nom: 'Muster', prenom: 'Mia' } }, items: [{ id: 't1', type: 'salary', person: 'A', prevYear: 2024, status: 'review', data: { employer: 'Arbeitgeber (Vorjahr)', lieu: 'Luxembourg' } }, { id: 't2', type: 'salary', person: 'B', prevYear: 2024, status: 'review', data: { employer: 'Arbeitgeber (Vorjahr)' } }] };
  await fresh(pair); await up('salary', certs.staat); await up('salary', certs.overlay); w = await sal();
  const iA = w.items.find((i) => i.person === 'A'), iB = w.items.find((i) => i.person === 'B');
  ok(w.items.length === 2 && iA && iB && !iA.tpl && !iB.tpl && iA.brut === 73500 && iA.lieu === 'Luxembourg' && iB.brut === 46000 && w.f701 === 73500 && w.f702 === 46000, '10c Ehepaar mit gleichem Nachnamen: richtig zugeordnet, Vorjahres-Vorlagen ersetzt, Vordruck-Felder 701/702 gefüllt', { A: iA && iA.brut, B: iB && iB.brut, f701: w.f701, f702: w.f702 });
  await fresh(); await up('ins', certs.f); w = await sal();
  ok(w.items.length === 1 && eq(w.items[0], OFF) && w.items[0].employer === 'BEISPIEL S.A.', '10d Amtliches Modell 160 französisch, im falschen Schritt hochgeladen: trotzdem als Lohn gelesen', w.items[0]);
  await fresh(); await up('salary', certs.d); w = await sal();
  ok(w.items.length === 1 && eq(w.items[0], OFF), '10e Amtliches Modell 160 deutsch', w.items[0]);
  await fresh(); await up('salary', certs.felder); w = await sal();
  ok(w.items.length === 1 && eq(w.items[0], OFF) && w.A.matricule === '1980010112345', '10f Amtliches Modell 160 als ausgefülltes Formular (Formularfelder)', w.items[0]);
  await c.setInputFiles('#fileIn', certs.felder); await c.waitForTimeout(2500); w = await sal();
  ok(w.items.length === 1 && w.docs.length === 1 && eq(w.items[0], OFF), '10g Dieselbe Datei zweimal: der Beleg wird ersetzt, nichts doppelt', { docs: w.docs.length, items: w.items.length });
  const kopie = path.join(OUT, 'kopie_andere_datei.pdf'); fs.copyFileSync(certs.felder, kopie); fs.appendFileSync(kopie, '\n'); await up('salary', kopie); w = await sal();
  ok(w.items.length === 1 && w.docs.length === 2 && /bereits erfasst/.test(w.docs[1].warn), '10h Dieselbe Bescheinigung als andere Datei: nicht doppelt übernommen, Hinweis', w.docs[1].warn.slice(0, 70));
  // ---------- 11) Sitzungsgelder (Bescheinigung der Gemeinde): gelesen, geprüft, Vordruck Seite 6 Abschnitt D ----------
  const cs = () => c.evaluate(() => { const s = APP.state(); const r = APP.compute(); const cc = r.out[Object.keys(r.out)[0]].cases; const stp = (k) => { const i = WIZ.steps().findIndex((x) => x.k === k); return ((document.querySelector('[data-jump="' + i + '"]') || {}).className || '').replace(/stp|cur/g, '').trim(); };
    return { items: s.items.map((i) => Object.assign({ type: i.type, person: i.person, st: i.status, tpl: !!i.prevYear }, i.data)), docs: s.docs.filter((d) => !d.prev).map((d) => ({ name: d.name, st: d.status, verified: !!d.verified, kept: !!d.kept, sum: d.summary || '' })), c: { f701: cc['N.0701'], f702: cc['N.0702'], f705: cc['N.0705'], f1901: cc['N.1901'], f621: cc['N.0621'], f625: cc['N.0625'], f648: cc['T.0648'] }, salary: stp('salary'), self: stp('self'), box: (document.querySelector('.openbox, .okbox') || {}).innerText || '', flash: (document.querySelector('.flash') || {}).innerText || '' }; });
  await fresh({ hh: pair.hh, items: [] }); await up('salary', certs.jetons); let j = await cs(); const ji = j.items.find((i) => i.type === 'jetons');
  ok(j.items.length === 1 && ji && ji.person === 'A' && ji.st === 'ok' && eq(ji, { brut: 480, frais: 105 }) && /Musterdorf/.test(ji.payeur) && j.docs[0].verified && /rechnerisch geprüft/.test(j.docs[0].sum) && j.c.f621 === 480 && j.c.f625 === 105 && j.c.f648 === 375 && j.self === 'done', '11a Sitzungsgelder: im Schritt Lohn hochgeladen, als Sitzungsgelder gelesen, Brutto − Pauschale = steuerpflichtig geprüft, Felder 621/625 gefüllt, Schritt Nebenjob erledigt', { item: ji, f: j.c, self: j.self });

  // ---------- 12) Stand einer älteren Programmversion: unvollständig gelesene Belege → klarer Hinweis, erneutes Hochladen ersetzt alles ----------
  const sz = (f) => fs.statSync(f).size; const bn = (f) => path.basename(f);
  const legacy = () => ({ hh: pair.hh, items: [{ id: 'j1', type: 'salary', person: 'A', status: 'review', docId: 'dB', data: { employer: 'Irgendwas S.A.', lieu: 'Luxembourg', fd: 500, cotis: 111, rts: 222, cis: 33 } }, { id: 't2', type: 'salary', person: 'B', prevYear: 2024, status: 'review', docId: 'dP', data: { employer: 'Arbeitgeber (Vorjahr)' } }],
    docs: [{ id: 'dP', name: 'Erklaerung_2024.pdf', prev: true, prevYear: 2024, status: 'fertig', step: 'prev' }, { id: 'dA', name: bn(certs.overlay), size: sz(certs.overlay), status: 'fertig', offline: true, step: 'salary', docType: 'Lohnbescheinigung (ohne KI erkannt)', summary: 'Keine Beträge automatisch gefunden' }, { id: 'dB', name: bn(certs.staat), size: sz(certs.staat), status: 'fertig', offline: true, step: 'salary', docType: 'Lohnbescheinigung (ohne KI erkannt)', summary: '5 Beträge über Textsuche gefunden' }] });
  const load = async (state) => { await c.evaluate(() => localStorage.clear()); await c.reload(); await c.waitForTimeout(600); await c.evaluate((st) => { const x = APP.state(); Object.assign(x.hh, st.hh); x.items = st.items; x.docs = st.docs; APP.setState(x); const i = WIZ.steps().findIndex((y) => y.k === 'salary'); document.querySelector('[data-jump="' + i + '"]').click(); }, state); await c.waitForTimeout(400); };
  const reup = async (files, n) => { await c.setInputFiles('#fileIn', files); await c.waitForFunction((n) => { const d = APP.state().docs; return d.filter((x) => x.verified).length >= n && d.every((x) => !/^(liest|OCR)/.test(x.status)); }, n, { timeout: 20000 }); await c.waitForTimeout(500); };
  await load(legacy()); j = await cs();
  ok(j.c.f701 === undefined && j.c.f705 === undefined && j.c.f1901 === undefined && j.salary === 'review' && (j.box.match(/älteren Programmversion/g) || []).length === 2 && /noch einmal in dieses Fenster/.test(j.box), '12a Alter Stand: halber Eintrag ohne Brutto rechnet nicht mit; der Schritt sagt, welche Dateien noch einmal hereingezogen werden müssen', { f: j.c, box: j.box.slice(0, 120) });
  for (const order of [[certs.staat, certs.overlay], [certs.overlay, certs.staat]]) {
    await load(legacy()); await reup([order[0]], 1); await reup([order[1]], 2); j = await cs(); const a = j.items.find((i) => i.person === 'A'), bb = j.items.find((i) => i.person === 'B');
    ok(j.items.length === 2 && j.docs.length === 2 && j.docs.every((d) => d.verified && d.kept) && a && bb && a.st === 'ok' && bb.st === 'ok' && a.brut === 73500 && a.rts === 11000 && a.cis === 120 && a.lieu === 'Luxembourg' && a.employer !== 'Irgendwas S.A.' && bb.brut === 46000 && j.c.f701 === 73500 && j.c.f702 === 46000 && j.c.f705 === undefined && j.c.f1901 === 11000 && j.salary === 'done' && /Schritt erledigt/.test(j.box), '12b Gleiche Dateien noch einmal hochgeladen (' + order.map(bn).join(' → ') + '): alter Stand ersetzt, nichts doppelt, Felder 701/702 gefüllt, Schritt grün', { n: j.items.length, docs: j.docs.length, A: a && [a.brut, a.rts, a.lieu, a.st], B: bb && [bb.brut, bb.st], f: j.c, salary: j.salary });
  }
  // Beleg entfernen: aus der Vorjahres-Vorlage entstandene Einträge werden wieder zur Vorlage
  await c.evaluate((n) => { const d = APP.state().docs.find((x) => x.name === n); document.querySelector('[data-deldoc="' + d.id + '"]').click(); }, bn(certs.staat)); await c.waitForTimeout(400); j = await cs(); let tb = j.items.find((i) => i.person === 'B');
  ok(j.items.length === 2 && tb && tb.tpl && !tb.brut && j.c.f702 === undefined && j.c.f701 === 73500 && j.salary === 'review' && /fehlt noch/.test(j.box), '12c Beleg entfernt: Eintrag wird wieder zur Vorjahres-Vorlage, der Schritt nennt, was fehlt', { B: tb, box: j.box.slice(0, 90) });

  // ---------- 13) Dateien liegen auf dem Gerät: „Neu auslesen“ ohne Dateiauswahl, nach einem Update von selbst ----------
  await c.evaluate(() => { const s = APP.state(); const it = s.items.find((i) => i.person === 'A'); delete it.data.brut; it.status = 'review'; APP.setState(s); }); await c.waitForTimeout(300);
  let chooser = false; c.once('filechooser', () => { chooser = true; });
  await c.evaluate((n) => { const d = APP.state().docs.find((x) => x.name === n); document.querySelector('[data-redo="' + d.id + '"]').click(); }, bn(certs.overlay));
  await c.waitForFunction(() => { const s = APP.state(); const it = s.items.find((i) => i.person === 'A'); return it && it.data.brut === 73500 && s.docs.every((x) => !/^(liest|OCR)/.test(x.status)); }, null, { timeout: 15000 }).catch(() => {}); j = await cs();
  ok(!chooser && j.c.f701 === 73500 && j.items.filter((i) => i.type === 'salary').length === 2, '13a „Neu auslesen“ nimmt die auf dem Gerät gespeicherte Datei – keine erneute Auswahl nötig', { chooser, f701: j.c.f701 });
  // Zustand „von älterer Version unvollständig gelesen, Datei vorhanden“ → Neustart (= Update) liest von selbst neu
  await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => !x.prev); d.reader = 1; d.verified = false; d.summary = 'alt'; const it = s.items.find((i) => i.docId === d.id); delete it.data.brut; it.status = 'review'; delete it.r; localStorage.setItem('lux-steuer-2025', JSON.stringify(s)); });
  await c.reload(); await c.waitForFunction(() => window.APP && APP.state().docs.some((x) => x.verified), null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(500); j = await cs();
  ok(j.c.f701 === 73500 && j.docs[0].verified && /neu gelesen/.test(j.flash), '13b Nach einem Update werden unvollständig gelesene Belege von selbst neu gelesen (Datei liegt auf dem Gerät)', { f701: j.c.f701, flash: j.flash.slice(0, 80) });
  await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => !x.prev); d.reader = 1; d.verified = false; d.summary = 'alt'; const it = s.items.find((i) => i.docId === d.id); it.data.brut = 70000; it.edited = true; it.status = 'review'; localStorage.setItem('lux-steuer-2025', JSON.stringify(s)); });
  await c.reload(); await c.waitForTimeout(4200); j = await cs();
  ok(j.c.f701 === 70000, '13c Von Hand geänderte Einträge bleiben beim automatischen Neulesen unberührt', { f701: j.c.f701 });
  // ---------- 14) Stand der Zwischenversion: Belege schon rechnerisch geprüft, Einträge standen aber noch auf „prüfen“ → heilt sich beim Laden selbst ----------
  await load({ hh: pair.hh, items: [{ id: 'a1', type: 'salary', person: 'A', status: 'review', docId: 'nA', data: { employer: 'BEISPIEL', brut: 73500, cotis: 8100, rts: 11000 } }, { id: 'b1', type: 'salary', person: 'B', status: 'review', docId: 'nB', data: { employer: 'BEISPIELAMT', brut: 46000, cotis: 5200, rts: 3900 } }, { id: 'x1', type: 'salary', person: 'A', status: 'review', docId: 'oJ', data: { employer: 'Administration communale', rts: 0, lieu: 'Luxembourg' } }],
    docs: [{ id: 'nA', name: 'a.pdf', size: 10, status: 'fertig', offline: true, step: 'salary', docType: 'Jahres-Lohnbescheinigung', summary: 'Gelesen und rechnerisch geprüft: Brutto 73.500,00 €.' }, { id: 'nB', name: 'b.pdf', size: 11, status: 'fertig', offline: true, step: 'salary', docType: 'Jahres-Lohnbescheinigung', summary: 'Gelesen und rechnerisch geprüft: Brutto 46.000,00 €.' }, { id: 'oJ', name: 'c.pdf', size: 12, status: 'fertig', offline: true, step: 'salary', docType: 'Lohnbescheinigung (ohne KI erkannt)', summary: '1 Beträge über Textsuche gefunden.' }] });
  j = await cs(); const sa = j.items.filter((i) => i.type === 'salary');
  ok(sa.length === 2 && sa.every((i) => i.st === 'ok') && sa.find((i) => i.person === 'A').lieu === 'Luxembourg' && j.c.f701 === 73500 && j.c.f702 === 46000 && j.c.f705 === undefined && j.salary === 'done', '14 Zwischenversion: geprüfte Einträge werden beim Laden von selbst grün, der Rest einer Fehllesung verschwindet', { items: sa.map((i) => i.person + ':' + i.st), f: j.c, salary: j.salary });
  // ---------- 15) Vermietung: Anlage des Vorjahres, Zinsbescheinigung der Bank und Mietaufstellung ergeben EIN richtig gefülltes Mietobjekt ----------
  const hh2 = JSON.parse(JSON.stringify(pair.hh)); hh2.A.matricule = '1980010112345'; hh2.B.matricule = '1982020212345';
  const rs = () => c.evaluate(() => { const s = APP.state(); const r = APP.compute(); const o = r.out[Object.keys(r.out)[0]]; const its = s.items.filter((i) => i.type === 'rental'); const it = its[0] || { data: {} }; const rt = (o.rentals || []).find((x) => x.it && x.it.id === it.id); const c190 = rt ? TaxEngine.cases190(rt.it, s, rt.R) : (its[0] ? TaxEngine.cases190(it, s, TaxEngine.rental(it)) : {});      /* Mietobjekt nur aus dem Vorjahr: steht nicht in der Erklärung – die Zuordnung der festen Angaben wird direkt geprüft */ const view = (s.annex && s.annex[it.id] && s.annex[it.id].v) || {}; const stp = (k) => { const i = WIZ.steps().findIndex((x) => x.k === k); return ((document.querySelector('[data-jump="' + i + '"]') || {}).className || '').replace(/stp|cur/g, '').trim(); };
    return { n: its.length, id: it.id, d: it.data, tpl: !!it.prevYear, st: it.status, stale: (it.stale || []).slice().sort().join(','), shareA: it.shareA, net: rt && rt.R.net, c: c190, L: [o.cases['N.1001'], o.cases['N.1002']], view: { loyers: view['A.p2218'], taux: view['A.p3352'], kueche: view['A.p3360'], netto: view['A.p4443'] }, docs: s.docs.filter((d) => !d.prev).map((d) => d.step + ':' + d.status + ':' + (d.verified ? 'geprüft' : 'offen')), prevDocs: s.docs.filter((d) => d.prev).length, other: s.items.filter((i) => ['homeLoan', 'consumerLoan'].includes(i.type)).length, step: WIZ.current().k, rent: stp('rent'), box: Array.from(document.querySelectorAll('.openbox, .okbox, .notebox')).map((e) => e.innerText).join(' | ') }; });
  const drop = async (files, cond, arg) => { const sel = '#fileIn'; await c.setInputFiles(sel, files); await c.waitForFunction(cond, arg, { timeout: 20000 }).catch(() => {}); await c.waitForFunction(() => APP.state().docs.every((d) => !/^(liest|OCR)/.test(d.status)), null, { timeout: 20000 }); await c.waitForTimeout(600); };
  const toRent = async () => { await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'rent'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400); };
  await fresh({ hh: hh2, items: [] }); await toRent(); await drop(certs.annex, () => APP.state().items.some((i) => i.type === 'rental')); let v = await rs();
  ok(v.n === 1 && v.tpl && v.d.amortRate === 2 && v.d.amort2Rate === 10 && v.d.amort2Base === 6000 && v.d.tauxFraction === true && v.d.impotFoncier === 40 && v.d.autresF === undefined && v.d.entretienTotal === undefined && v.d.form && v.d.form['A.p2200'] === '40000' && v.shareA === 50 && /impotFoncier/.test(v.stale) && /loyers/.test(v.stale) && v.c['A.p3354'] === 4000 && v.c['A.p3360'] === 600 && v.c['A.p3352'] === 0.02 && v.c['A.0102'] === '2' && v.c['A.p1100'] === '5' && v.c['A.p1101'] === "Rue de l'Exemple" && v.c['A.113'] === 'Max Muster' && v.c['F.1'] === '00123456789' && v.c['A.p2202'] === '150000',
    '15a Anlage 190/210 des Vorjahres: Satz 0,02 = 2 %, zweite Abschreibung (Küche), Kaufblock, Eigentümer, Etage, Aktennummer übernommen; Grundsteuer aus freier Zeile; Reparaturen nicht', { rate: [v.d.amortRate, v.d.amort2Rate], afa: [v.c['A.p3354'], v.c['A.p3360']], stale: v.stale });
  { const nr = await c.evaluate(() => { const o = APP.compute().out; const r = o[Object.keys(o)[0]]; return { n: (r.rentals || []).length, ref: APP.isRef(APP.state().items.find((i) => i.type === 'rental')) }; }); ok(nr.n === 0 && nr.ref, '15a2 Nur die Vorjahres-Anlage: Mietobjekt steht noch nicht in der Erklärung 2025 (keine Vorjahreswerte), nur als Kontrolle', nr); }
  await drop([certs.pret, certs.mieten], () => APP.state().docs.filter((d) => d.verified).length >= 2); v = await rs(); await toRent(); const vb = await rs();
  ok(v.n === 1 && v.other === 0 && v.docs.length === 2 && v.docs.every((d) => d === 'rent:fertig:geprüft') && v.d.loyers === 13200 && v.d.garages === 1200 && v.d.gerance === 842.4 && v.d.interets === 4800.1 && v.d.dette === 144000.25 && v.d.banque === 'BCEE' && v.d.mois === 12 && v.stale === 'impotFoncier' && !v.tpl && v.st === 'ok' && vb.rent === 'done' && /Schritt erledigt/.test(vb.box) && Math.abs(v.net - 4157.5) < 0.005 && v.L[0] === 2078.75 && v.L[1] === 2078.75 && /Grundsteuer[^\n]*40,00[^\n]*nicht in der Erklärung/.test(vb.box) && /passt nicht zum Kaufpreis-Block/.test(vb.box) && /18\.000,00/.test(vb.box) && +vb.view.loyers === 13200 && Math.abs(+vb.view.netto - 4157.5) < 0.005,
    '15b Zinsbescheinigung + Mietaufstellung (im Schritt „Vorjahr“ abgelegt): dem Mietobjekt zugeordnet, kein zweites Objekt, kein Kredit-Eintrag; Netto und Seite L stimmen; Schritt wird von selbst grün, Grundsteuer des Vorjahres steht als Hinweis da und nicht in der Erklärung; Abweichung zu Feld 208 als Hinweis', { d: [v.d.loyers, v.d.garages, v.d.gerance, v.d.interets, v.d.dette], net: v.net, L: v.L, view: vb.view, docs: v.docs, box: vb.box.slice(0, 90) });
  await c.evaluate((id) => { if (!document.querySelector('[data-ip="' + id + '"][data-f="data.amortBase"]')) document.querySelector('[data-toggle="' + id + '"]').click(); }, v.id); await c.waitForTimeout(300);
  await c.evaluate((id) => { const el = document.querySelector('[data-ip="' + id + '"][data-f="data.amortBase"]'); el.value = '182000'; el.dispatchEvent(new Event('input', { bubbles: true })); }, v.id); await c.waitForTimeout(500); await toRent(); v = await rs();
  ok(v.d.amortBase == 182000 && v.st === 'ok' && v.rent === 'done' && !/passt nicht zum Kaufpreis-Block/.test(v.box) && Math.abs(v.c['A.p3354'] - 3640) < 0.005, '15c Eigene Änderung (AfA-Basis an Feld 208 angepasst): Schritt bleibt grün, Hinweis verschwindet', { st: v.st, rent: v.rent, afa: v.c['A.p3354'] });
  await c.evaluate(() => { const d = APP.state().docs.find((x) => /Zinsbescheinigung/.test(x.docType || '')); document.querySelector('[data-deldoc="' + d.id + '"]').click(); }); await c.waitForTimeout(400); v = await rs();
  ok(v.n === 1 && v.d.interets === 5000 && v.d.dette === 150000.5 && v.d.loyers === 13200 && v.tpl && /interets/.test(v.stale), '15d Zinsbescheinigung entfernt: Zinsen und Restschuld stehen wieder auf dem Vorjahreswert und sind als offen markiert', { d: [v.d.interets, v.d.dette], stale: v.stale });
  // Stand einer älteren Programmversion: Satz als 0,02 (hundertfach zu niedrig), Grundsteuer als „Sonstige“, zweites Mietobjekt aus der Mietaufstellung, Zinsbescheinigung ohne Ergebnis
  await load({ hh: hh2, items: [{ id: 'r1', type: 'rental', person: 'AB', shareA: 50, prevYear: '2024', status: 'review', docId: 'pv', data: { adresse: "5 Rue de l'Exemple", cp: '9999', localite: 'Musterdorf', acheve: '2017-06-01', mois: 12, amortBase: 200000, amortRate: 0.02, loyers: 12000, garages: 1200, banque: 'BCEE', dette: 150000.5, interets: 5000, gerance: 700, autresF: 40, quotePart: 100 } }, { id: 'r2', type: 'rental', person: 'A', status: 'review', docId: 'oM', data: { loyers: 1200 } }],
    docs: [{ id: 'pv', name: bn(certs.annex), size: sz(certs.annex), prev: true, prevYear: '2024', status: 'fertig', step: 'prev', docType: 'Anlage 190/210 2024 (ausgefülltes PDF)' }, { id: 'oM', name: bn(certs.mieten), size: sz(certs.mieten), status: 'fertig', offline: true, step: 'rent', docType: 'Vermietetes Objekt (190/210) (ohne KI erkannt)', summary: '2 Beträge über Textsuche gefunden.' }, { id: 'oP', name: bn(certs.pret), size: sz(certs.pret), status: 'fertig', offline: true, step: 'rent', docType: 'Vermietetes Objekt (190/210) (ohne KI erkannt)', summary: 'Keine Beträge automatisch gefunden' }] });
  v = await rs(); const healed = v.d.amortRate === 2 && v.d.tauxFraction === true && Math.abs(v.c['A.p3354'] - 4000) < 0.005;
  await toRent(); const hint = /Anlage 190\/210 des Vorjahres/.test((await rs()).box);
  ok(hint, '15e0 Alter Stand: der Schritt sagt, dass die Anlage des Vorjahres noch einmal hereingezogen werden muss (Kaufpreis-Block usw.)'); await drop(certs.annex, () => APP.state().items.some((i) => i.type === 'rental' && i.data.amort2Base)); await drop([certs.mieten, certs.pret], () => APP.state().docs.filter((d) => d.verified).length >= 2); v = await rs();
  ok(healed && v.n === 1 && v.prevDocs === 1 && v.docs.length === 2 && v.docs.every((d) => /geprüft/.test(d)) && v.d.loyers === 13200 && v.d.interets === 4800.1 && v.d.amort2Base === 6000 && v.d.impotFoncier === 40 && v.d.autresF === undefined && v.stale === 'impotFoncier' && Math.abs(v.net - 4157.5) < 0.005 && v.L[0] === 2078.75 && v.L[1] === 2078.75,
    '15e Alter Stand: Abschreibungssatz heilt sich beim Laden; nach erneutem Hereinziehen der drei Dateien ein Mietobjekt mit richtigen Werten, nichts doppelt', { healed, n: v.n, docs: v.docs, d: [v.d.loyers, v.d.interets, v.d.impotFoncier, v.d.autresF], net: v.net, L: v.L });
  // Belege, die eine ältere Version gelesen hat und deren Datei nicht auf dem Gerät liegt: beim Start aus dem gespeicherten Text neu gelesen
  await c.evaluate(() => { const s = APP.state(); const it = s.items.find((i) => i.type === 'rental'); s.docs.filter((d) => !d.prev).forEach((d) => { d.verified = false; d.reader = 1; d.kept = false; d.summary = 'alt'; }); Object.assign(it.data, { loyers: 12000, interets: 5000, dette: 150000.5, gerance: 700 }); it.patches = {}; it.stale = ['loyers', 'garages', 'interets', 'dette', 'gerance', 'impotFoncier']; it.prevYear = '2024'; it.status = 'review'; localStorage.setItem('lux-steuer-2025', JSON.stringify(s)); });
  await c.reload(); await c.waitForFunction(() => window.APP && APP.state().docs.filter((d) => d.verified).length >= 2, null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(600); v = await rs();
  ok(v.n === 1 && v.d.loyers === 13200 && v.d.interets === 4800.1 && v.d.dette === 144000.25 && v.d.gerance === 842.4 && v.stale === 'impotFoncier' && v.docs.every((d) => /geprüft/.test(d)), '15f Nach einem Update: Zinsbescheinigung und Mietaufstellung werden aus dem gespeicherten Text von selbst neu gelesen (ohne Datei)', { d: [v.d.loyers, v.d.interets, v.d.gerance], docs: v.docs });
  // ---------- 17) Ein Stapel in einer Datei: jede Seite wird für sich gelesen; Liste „Was fehlt noch?“ ----------
  await c.evaluate(() => { const s = APP.state(); s.children = [{ nom: 'Muster', prenom: 'Lea', household: true, attributaire: 'A' }]; APP.setState(s); }); await toRent();
  await drop(certs.stapel, () => APP.state().docs.some((d) => /Belege in einer Datei/.test(d.docType || ''))); v = await rs();
  const st17 = await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => /Belege in einer Datei/.test(x.docType || '')); const r = APP.compute(); const cc = r.out[Object.keys(r.out)[0]].cases; return { type: d.docType, sum: d.summary, warn: (d.warnings || []).join(' | '), ep: s.items.filter((i) => i.type === 'epargneLogement').map((i) => i.person + ':' + i.data.montant + ':' + i.status).sort().join(' '), f: [cc['N.1532'], cc['N.1537'], cc['T.1549'], cc['N.1551']], chip: (document.querySelector('.openchip') || {}).innerText || '' }; });
  ok(v.d.impotFoncier === 41 && v.stale === '' && /^3 Belege/.test(st17.type) && /Seite 4 wurde nicht erkannt/.test(st17.warn) && st17.ep === 'A:1360.61:ok A:729.12:ok' && st17.f[2] === 2089.73 && st17.f[3] === 2016 && /Fehlt noch: \d+/.test(st17.chip), '17a Stapel als ein PDF: Grundsteuer dem Mietobjekt zugeordnet, zwei Bausparauszüge (eigener und Kind) rechnerisch geprüft, unbekannte Seite benannt; Höchstbetrag für den Haushalt (3 × 672 €, beide Erwachsene über 40)', { type: st17.type, ep: st17.ep, f: st17.f, warn: st17.warn.slice(0, 60), chip: st17.chip });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'check'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  const chk = await c.evaluate(() => ({ open: (document.querySelector('.openbox') || {}).innerText || '', assume: (document.querySelector('.notebox') || {}).innerText || '' }));
  ok(/Fehlt noch \/ offen/.test(chk.open) && /Frage noch nicht beantwortet/.test(chk.open) && /Seite 4 wurde nicht erkannt/.test(chk.open) && /keine Reparaturen 2025 erfasst/.test(chk.assume) && /Nebenkosten-Vorauszahlungen/.test(chk.assume) && /Bausparbeiträge \(2 Verträge\)/.test(chk.assume), '17b Schritt „Prüfen“: vollständige Liste, was fehlt (unbeantwortete Fragen, nicht erkannte Seiten) und was angenommen wurde (Reparaturen, Nebenkosten, Bausparen)', { open: chk.open.slice(0, 110), assume: chk.assume.slice(0, 110) });
  // ---------- 16) Abschreibungssatz taggenau nach Reglement / Rundschreiben L.I.R. 106/2 (Beispiele 7 und 8) ----------
  const rates = await c.evaluate(() => [['2019-06-30', '2020-03-01'], ['2019-06-30', '2021-03-01'], ['2017-07-06', '2015-11-19'], ['2020-06-30', '2021-07-01'], ['2019-01-01', '2018-01-01'], ['2019-01-02', '2018-01-01']].map(([a, b]) => TaxEngine.suggestAmortRate(a, b).rate).join(','));
  ok(rates === '6,2,2,4,2,6', '16 Abschreibungssatz 2025: erworben vor 2021 und Fertigstellung am 1.1.2025 unter 6 Jahre → 6 %, sonst 2 %; erworben 2021–2022 unter 5 Jahre → 4 %', rates);
  // ---------- 18) Eigenheim: Hausnummer aus den Belegen, ein Höchstbetrag für alle Kredite, bestätigte Vorlagen bleiben nicht gelb ----------
  await load({ hh: Object.assign({}, hh2, { adresse: { rue: "Rue de l'Exemple", cp: '9999', localite: 'Musterdorf' } }), items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } },
      { id: 'h1', type: 'homeLoan', person: 'A', prevYear: '2024', status: 'ok', data: { banque: 'Bank', dette: 560000, interets: 10406.06, habitation: 'Eigenheim', rue: "rue de l'Exemple", localite: 'Musterdorf', annee: 2012 } }, { id: 'h2', type: 'homeLoan', person: 'AB', shareA: 50, status: 'review', data: { banque: 'Bank', dette: 25000, interets: 940.62 } }, { id: 'h3', type: 'homeLoan', person: 'AB', shareA: 50, status: 'review', data: { banque: 'Bank', dette: 26000, interets: 982.24 } }],
    docs: [{ id: 'dx', name: 'beleg.pdf', size: 5, status: 'fertig', step: 'salary', verified: true, reader: 9, text: "Monsieur Max Muster\n5, rue de l'Exemple\nL-9999 Musterdorf\nTotal 12,00" }] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'home'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  const hm = () => c.evaluate(() => { const s = APP.state(); const cc = APP.compute().out.AB.cases; const i = WIZ.steps().findIndex((x) => x.k === 'home'); return { no: s.hh.adresse.numero, f: [cc['A.1049'], cc['N.1021'], cc['N.1022']], tpl: !!s.items.find((x) => x.id === 'h1').prevYear, cls: document.querySelector('[data-jump="' + i + '"]').className.replace(/stp|cur/g, '').trim(), btn: document.querySelectorAll('.okbtn').length, box: (document.querySelector('.openbox') || {}).innerText || '' }; });
  let h18 = await hm();
  ok(h18.no === '5' && h18.f[0] === '5' && h18.f[1] === -4000 && (h18.f[2] === undefined || h18.f[2] === null) && !h18.tpl && h18.cls === 'review' && h18.btn === 2 && /Wofür ist er\?/.test(h18.box), '18a Hausnummer aus einem Beleg gelernt (Feld 1049); drei Kredite, ein Höchstbetrag (2 Personen × 2.000 €) in Feld 1021; früher bestätigte Vorlage gilt als bestätigt; für die zwei neuen Kredite fragt der Schritt nach dem Zweck', h18);
  await c.evaluate(() => document.querySelector('.okbtn').click()); await c.waitForTimeout(300); await c.evaluate(() => document.querySelector('.okbtn').click()); await c.waitForTimeout(300); h18 = await hm();
  ok(h18.cls === 'done' && h18.btn === 0, '18b „Geprüft ✓“ steht direkt in der Kopfzeile jedes offenen Eintrags – zwei Klicks, Schritt Eigenheim grün', { cls: h18.cls });
  // 18c/18d: Haushaltsanschrift ohne Straße; die Nummer steht nur in einem Beleg, dessen Text eine ältere Version nicht gespeichert hat
  await load({ hh: hh2, items: [{ id: 'h1', type: 'homeLoan', person: 'A', prevYear: '2024', status: 'review', data: { banque: 'Bank', dette: 150000.5, interets: 5000, habitation: 'Eigenheim', rue: "rue de l'Exemple", localite: 'Musterdorf', annee: 2012 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'home'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  await drop(certs.pret, () => APP.state().docs.some((d) => d.verified)); const no18 = () => c.evaluate(() => { const s = APP.state(); const h = s.items.find((x) => x.type === 'homeLoan' && x.data.rue); return { no: h && h.data.numero, f: APP.compute().out.AB.cases['A.1049'], text: s.docs.filter((d) => d.text).length, kept: s.docs.filter((d) => d.kept).length }; });
  let n18 = await no18(); ok(n18.no === '5' && n18.f === '5', '18c Hausnummer aus dem gerade gelesenen Beleg, auch wenn die Haushaltsanschrift keine Straße hat (Feld 1049)', n18);
  await c.evaluate(() => { const s = APP.state(); s.docs.forEach((d) => { delete d.text; }); s.items.forEach((i) => { if (i.data) delete i.data.numero; }); APP.setState(s); }); await c.waitForTimeout(300); await c.reload(); await c.waitForFunction(() => APP.state().docs.some((d) => d.text), null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(500); n18 = await no18();
  ok(n18.kept >= 1 && n18.text >= 1 && n18.no === '5' && n18.f === '5', '18d Beleg ohne gespeicherten Text (ältere Version): Text wird beim Start aus der aufbewahrten Datei nachgetragen, die Hausnummer steht in Feld 1049', n18);
  // 18e: Feld im Formular von Hand geleert (z. B. eine falsche Nummer gelöscht) → der Wert aus dem Assistenten kommt zurück, statt dass das Feld für immer leer bleibt
  await c.evaluate(() => { const s = APP.state(); const k = 'AB'; s.forms = s.forms || {}; s.forms[k] = s.forms[k] || { v: {}, manual: {}, auto: {} }; s.forms[k].v['A.1049'] = ''; s.forms[k].manual['A.1049'] = true; APP.setState(s); FormSync(); }); await c.waitForTimeout(900);
  const m18 = await c.evaluate(() => { const s = APP.state(); const k = 'AB'; return { v: s.forms[k].v['A.1049'], man: !!s.forms[k].manual['A.1049'], keys: Object.keys(s.forms) }; });
  ok(m18.v === '5' && !m18.man, '18e Im Formular geleertes Feld 1049 wird wieder automatisch gefüllt', m18);
  // ---------- 19) Kauf vom Plan: Aktkosten des Notars in Feld 206, AfA-Basis = Feld 208 ----------
  await load({ hh: hh2, items: [{ id: 'r9', type: 'rental', person: 'AB', shareA: 50, status: 'ok', r: 9, data: { adresse: "5 Rue de l'Exemple", cp: '9999', localite: 'Musterdorf', acheve: '2017-06-01', mois: 12, loyers: 14400, amortBase: 187000, amortRate: 2, form: { 'A.p2200': '40000', 'A.p2202': '150000', 'A.p2203': '25000', 'A.p2204': '7000' } } }], docs: [] });
  await toRent(); const v19 = () => c.evaluate(() => { const s = APP.state(); const it = s.items.find((x) => x.id === 'r9'); const R = TaxEngine.rental(it); const cc = TaxEngine.cases190(it, s, R); return { base: it.data.amortBase, acte: it.data.fraisActe, f206: cc['A.p2206'], f207: cc['A.p2207'], afa: cc['A.p3354'], note: (document.querySelector('.notebox') || {}).innerText || '' }; });
  let a19 = await v19();
  ok(a19.base === 182000 && a19.acte === 5000 && a19.f206 === 5000 && a19.f207 === undefined && a19.afa === 3640 && /Aktkosten des Notars in Feld 206/.test(a19.note) && !/passt nicht zum Kaufpreis-Block/.test(a19.note), '19a Kauf vom Plan: Differenz zwischen alter AfA-Basis und Feld 208 = Aktkosten → Feld 206; AfA-Basis = Feld 208, weil beim Kauf nichts gebaut war; als Annahme ausgewiesen', { base: a19.base, f206: a19.f206, afa: a19.afa });
  await c.evaluate(() => { if (!document.querySelector('[data-ip="r9"][data-f="data.amortBase"]')) document.querySelector('[data-toggle="r9"]').click(); }); await c.waitForTimeout(300);
  await c.evaluate(() => { const el = document.querySelector('[data-ip="r9"][data-f="data.amortBase"]'); el.value = '187000'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await c.waitForTimeout(400); await c.reload(); await c.waitForTimeout(1500); a19 = await v19();
  await load({ hh: hh2, items: [{ id: 'r9', type: 'rental', person: 'AB', shareA: 50, status: 'ok', r: 9, data: { adresse: "5 Rue de l'Exemple", cp: '9999', localite: 'Musterdorf', acheve: '2017-06-01', mois: 12, loyers: 14400, amortBase: 182000, amortRate: 2, form: { 'A.p2200': '40000', 'A.p2202': '150000', 'A.p2203': '25000', 'A.p2204': '7000' } } }], docs: [] });
  await toRent(); const c19 = await v19();
  ok(c19.f206 === undefined && /Feld 206 der Anlage \(gezahlte Aktkosten des Notars\) ist leer/.test(c19.note), '19c Aktkosten nicht ableitbar (AfA-Basis = Feld 208): Hinweis nennt das fehlende Feld 206 und wo man es einträgt', { f206: c19.f206, note: c19.note.slice(0, 160) });
  ok(a19.base == 187000 && a19.f206 === 5000, '19b Eigene AfA-Basis bleibt bestehen (das Programm setzt sie nicht wieder zurück)', { base: a19.base });
  // ---------- 20) Kapitalerträge: Dividendenliste je Wertpapier → Einordnung nach Sitzstaat, Vordruck 100 Seite 9 und 19, Anlage 180 ----------
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'cap'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.div, () => APP.state().docs.some((d) => d.verified));
  const cp = () => c.evaluate(() => { const s = APP.state(); const r = APP.compute().out.AB; const cc = r.cases; const i = WIZ.steps().findIndex((x) => x.k === 'cap'); const its = s.items.filter((x) => x.type === 'capital'); const by = {}; its.forEach((x) => { by[x.data.noIsin ? 'unk' : x.data.kind] = [x.data.gross, x.data.whtForeign, x.status]; });
    return { ver: s.docs.some((d) => d.verified), by, f: ['N.0903', 'N.0907', 'N.0911', 'T.0923', 'N.0927', 'N.0931', 'N.0935', 'N.1907'].map((k) => cc[k]), cls: document.querySelector('[data-jump="' + i + '"]').className.replace(/stp|cur/g, '').trim(), box: (document.querySelector('.openbox') || {}).innerText || '', note: (document.querySelector('.notebox') || {}).innerText || '', s180: TaxEngine.cases180(s, 'AB') }; });
  let k20 = await cp();
  ok(k20.ver && JSON.stringify(k20.by) === JSON.stringify({ dtt_div: [337, 45, 'review'], dtt_other: [200, 0, 'ok'], lux_fund: [100, undefined, 'ok'], nondtt: [50, 0, 'ok'], unk: [40, 0, 'review'] }), '20a Dividendenliste gelesen und rechnerisch geprüft; nach ISIN-Staat aufgeteilt (Abkommen/50 %, Fonds, Luxemburger Fonds, ohne Abkommen, ohne ISIN); Quellensteuer je Wertpapier auf 15 % begrenzt', k20.by);
  ok(JSON.stringify(k20.f) === JSON.stringify([388.5, 50, 100, 538.5, 50, 488.5, 0, 45]), '20b Vordruck 100: Feld 903 (50 % der Aktien + Fonds voll), 907, 911, Pauschale 50 € bei Zusammenveranlagung, Freibetrag, ausländische Steuer in Feld 1907', k20.f);
  ok(k20.cls === 'review' && /ohne ISIN/.test(k20.box) && /Ohne Nummer AG/.test(k20.box) && /Luecke SpA/.test(k20.box) && /Bruttobetrag/.test(k20.box) && /Insel Ltd \(BM\)/.test(k20.note) && /Anlage 180/.test(k20.note), '20c Schritt bleibt gelb und sagt genau, was fehlt (Wertpapier ohne ISIN, fehlender Bruttobetrag); Annahmen sind ausgewiesen', { cls: k20.cls, box: k20.box.slice(0, 120) });
  { const sh = k20.s180; const row = (n) => [sh[0]['A.p1c1l' + n], sh[0]['A.p1c2l' + n], sh[0]['N.p1c3l' + n], sh[0]['N.p1c4l' + n], sh[0]['S.p1c7l' + n], sh[0]['N.p1c8l' + n], sh[0]['N.p1c9l' + n]].join('|'); const all = [1, 2, 3, 4, 5, 6, 7].map(row);
    ok(sh.length === 1 && all.includes('Allemagne|dividendes|100|50|903|26.38|15') && all.includes('Irlande|fonds (OPC, ETF)|200||903||') && all.includes('Bermudes|sans convention|50||907||') && !sh[0]['A.p1c1l8'], '20d Anlage 180: eine Zeile je Staat und Ertragsart, 50 %-Befreiung, einbehaltene und anrechenbare Steuer, Zielfeld', all); }
  await c.evaluate(() => { document.querySelectorAll('.okbtn').forEach((b) => b.click()); }); await c.waitForTimeout(300); await c.evaluate(() => { document.querySelectorAll('.okbtn').forEach((b) => b.click()); }); await c.waitForTimeout(400); k20 = await cp();
  ok(k20.cls === 'done', '20e Nach „Geprüft ✓“ bei den beiden offenen Einträgen ist der Schritt erledigt', k20.cls);
  { const fc = await c.evaluate(() => { const r = TaxEngine.foreignCredit({ bh: 750, rh: 5000, bf: 0, rf: 0, bn: 0, rn: 0, lx: 500 }, 1500, 0.1745); return [Math.round(r.i * 100) / 100, Math.round(r.d * 10) / 10]; });
    ok(fc[0] === 174.11 && fc[1] === 287.9, '20f Anrechnung ausländischer Steuer rechnet das Beispiel 2 des Rundschreibens L.I.R. 115/8 nach (anrechenbar 174,11; abziehbar 287,95)', fc); }
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'save'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400); await c.click('[data-act="savePdf"]'); await c.waitForTimeout(500);
  { const labels = await c.$$eval('.dlg-l li span', (els) => els.map((e) => e.textContent)); const k = labels.findIndex((l) => /Anlage 180/.test(l)); let saved = '';
    if (k >= 0) { const btn = (await c.$$('[data-savei]'))[k]; await btn.click(); await c.waitForFunction((b) => /Gespeichert|Fehler|Abgebrochen/.test(b.textContent), btn, { timeout: 20000 }).catch(() => {}); saved = await btn.textContent(); }
    ok(k >= 0 && /Gespeichert \(\d+ Felder\)/.test(saved), '20g Beim Speichern wird die Anlage 180 als eigene PDF-Datei erzeugt', { labels, saved }); await c.evaluate(() => { const x = document.querySelector('[data-closedlg]'); if (x) x.click(); }); }
  // 20h: Stand einer älteren Version – dieselbe Liste hatte nur einen Eintrag ohne Bruttoertrag ergeben, den der Nutzer schon bestätigt hat → wird beim Start von selbst neu gelesen
  await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => /dividenden/.test(x.name)); s.items = s.items.filter((i) => i.type !== 'capital'); s.items.push({ id: 'old1', type: 'capital', person: 'A', status: 'ok', docId: d.id, data: { broker: 'Bank', kind: 'dtt_div', whtForeign: 18.12 } }); d.verified = false; d.reader = 6; d.summary = '1 Beträge über Textsuche gefunden.'; APP.setState(s); }); await c.waitForTimeout(300); await c.reload();
  await c.waitForFunction(() => APP.state().items.filter((i) => i.type === 'capital' && i.data.rows).length >= 4, null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(400);
  { const h = await c.evaluate(() => { const s = APP.state(); return { old: s.items.some((i) => i.id === 'old1'), n: s.items.filter((i) => i.type === 'capital').length, f: APP.compute().out.AB.cases['N.0903'] }; }); ok(!h.old && h.n === 5 && h.f === 388.5, '20h Unbrauchbarer Eintrag einer älteren Version (ohne Bruttoertrag) wird beim Start durch die neu gelesene Liste ersetzt', h); }
  // ---------- 21) Versicherungen & Konsumkredite: Bescheinigung des Versicherers (mehrere Seiten), Steuerbescheinigung Autokredit, 2025 neu aufgenommener Bankkredit ----------
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop([certs.vers, certs.auto, certs.neu], () => APP.state().docs.length >= 3);
  const iv = () => c.evaluate(() => { const s = APP.state(); const cc = APP.compute().out.AB.cases; const cls = (k) => { const i = WIZ.steps().findIndex((x) => x.k === k); return document.querySelector('[data-jump="' + i + '"]').className.replace(/stp|cur/g, '').trim(); }; const its = s.items.filter((x) => x.type !== 'salary').map((x) => [x.type, x.person, x.status, x.data.montant || x.data.prime || x.data.interets, x.data.relation || x.data.risque || x.data.debut || ''].join('|'));
    return { its, f: ['N.1506', 'N.1511', 'N.1527', 'T.1468', 'T.1469', 'N.1471'].map((k) => cc[k]), ins: cls('ins'), vors: cls('vors'), home: s.items.some((x) => x.type === 'homeLoan'), box: (document.querySelector('.openbox') || {}).innerText || '', ver: s.docs.map((d) => !!d.verified) }; });
  let k21 = await iv();
  ok(k21.its.includes('prevoyance|A|ok|1700|2017-12-01') && k21.its.includes('prevoyance|A|ok|1500|2014-12-01') && k21.its.includes('insurance|A|ok|157.28|Risiko-Leben · Vertrag 00/333333') && k21.its.includes('insurance|A|ok|450|Mixte Dix · Vertrag 00/444444') && k21.its.includes('insurance|AB|ok|600|Solde restant · Vertrag 00/555555'), '21a Bescheinigung des Versicherers: Altersvorsorge (111bis) je Vertrag, Prämienliste je Vertrag mit Summenprobe, Person laut Namen auf der Seite', k21.its);
  ok(k21.its.includes('consumerLoan|A|ok|200|voiture exemple') && k21.its.includes('consumerLoan|AB|review|500|') && !k21.home, '21b Steuerbescheinigung Autokredit (Kapital + Zinsen = fälliger Betrag) geprüft; neuer Bankkredit im Schritt Versicherungen wird Konsumkredit, nicht Eigenheim', k21.its.filter((x) => /consumer/.test(x)));
  ok(JSON.stringify(k21.f) === JSON.stringify([1700, 1500, 3200, 1357.28, 550, 1344]) && k21.vors === 'done' && k21.ins === 'review' && /Wofür ist er\?/.test(k21.box), '21c Vordruck 100 Seite 14/15: Altersvorsorge 3.200 €, Prämien + Zinsen je Spalte, Höchstbetrag; Vorsorge-Schritt grün, Versicherungs-Schritt fragt nur noch nach dem Zweck des Bankkredits', { f: k21.f, ins: k21.ins, vors: k21.vors });
  // 21d: Stand einer älteren Version – der neue Bankkredit aus dem Schritt Versicherungen stand als Eigenheim-Kredit da → wird beim Start von selbst richtig einsortiert
  await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => /neukredit/.test(x.name)); s.items = s.items.filter((i) => i.docId !== d.id); s.items.push({ id: 'oldh', type: 'homeLoan', person: 'AB', shareA: 50, status: 'review', docId: d.id, data: { banque: 'Bank', dette: 13000, interets: 500 } }); d.reader = 7; d.offline = true; d.verified = false; APP.setState(s); }); await c.waitForTimeout(300); await c.reload();
  await c.waitForFunction(() => !APP.state().items.some((i) => i.id === 'oldh'), null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(400);
  { const h = await c.evaluate(() => { const s = APP.state(); return { home: s.items.filter((i) => i.type === 'homeLoan').length, cons: s.items.filter((i) => i.type === 'consumerLoan').map((i) => i.data.interets).sort() }; }); ok(h.home === 0 && JSON.stringify(h.cons) === '[200,500]', '21d Bankkredit, den eine ältere Version als Eigenheim-Kredit eingetragen hatte, wird beim Start als Konsumkredit einsortiert', h); }
  // 21e/21f: Zweck per Klick; und ein von einer älteren Version bestätigter „Eigenheim-Kredit“ aus dem Schritt Versicherungen wird beim Laden zum Konsumkredit
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  await c.evaluate(() => { const b = document.querySelector('.openbox [data-purpose$="|Auto"]'); if (b) b.click(); }); await c.waitForTimeout(400);
  { const h = await c.evaluate(() => { const s = APP.state(); const i = WIZ.steps().findIndex((x) => x.k === 'ins'); const it = s.items.find((x) => x.type === 'consumerLoan' && x.data.interets === 500); return { rel: it && it.data.relation, st: it && it.status, cls: document.querySelector('[data-jump="' + i + '"]').className.replace(/stp|cur/g, '').trim(), f: APP.compute().out.AB.cases['A.1402'] + '/' + APP.compute().out.AB.cases['A.1407'] }; });
    ok(h.rel === 'Auto' && h.st === 'ok' && h.cls === 'done' && /Auto/.test(h.f), '21e Frage „Wofür ist der Kredit?“: ein Klick auf „Auto“ trägt den Zweck ein, der Schritt wird grün', h); }
  await c.evaluate(() => { const s = APP.state(); const d = s.docs.find((x) => /neukredit/.test(x.name)); s.items = s.items.filter((i) => i.docId !== d.id); s.items.push({ id: 'oldh2', type: 'homeLoan', person: 'AB', shareA: 50, status: 'ok', docId: d.id, data: { banque: 'Bank', dette: 13000, interets: 500 } }); APP.setState(s); }); await c.waitForTimeout(300); await c.reload(); await c.waitForTimeout(1500);
  { const h = await c.evaluate(() => { const s = APP.state(); const it = s.items.find((x) => x.id === 'oldh2'); return { type: it && it.type, st: it && it.status, cr: it && it.data.creancier, home: s.items.filter((i) => i.type === 'homeLoan').length }; });
    ok(h.type === 'consumerLoan' && h.st === 'review' && h.cr === 'Bank' && h.home === 0, '21f Bestätigter „Eigenheim-Kredit“ einer älteren Version, dessen Beleg im Schritt Versicherungen hochgeladen wurde, wird beim Laden zum Konsumkredit mit Rückfrage', h); }
  // ---------- 22) Prämienrechnungen neben der Steuerbescheinigung; Vorjahres-Vorlagen werden ersetzt statt doppelt gezählt ----------
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } },
      { id: 'tv1', type: 'insurance', person: 'A', prevYear: '2024', status: 'review', data: { compagnie: 'Bâloise Vie', risque: 'Leben', prime: 450 } }, { id: 'tv2', type: 'insurance', person: 'A', prevYear: '2024', status: 'review', data: { compagnie: 'Baloise', risque: 'Leben', prime: 1700 } }, { id: 'tv3', type: 'prevoyance', person: 'A', prevYear: '2024', status: 'review', data: { compagnie: 'Baloise', debut: '2014-12-01', montant: 1400 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.praem, () => APP.state().docs.length >= 1);
  const pv = () => c.evaluate(() => { const s = APP.state(); const cc = APP.compute().out.AB.cases; return { its: s.items.filter((x) => x.type === 'insurance' || x.type === 'prevoyance').map((x) => [x.type, x.person, x.prevYear ? 'Vorlage' : x.status, x.data.montant || x.data.prime, x.data.no || '', x.data.src || ''].join('|')).sort(), f: [cc['N.1527'], cc['N.1528']], note: (document.querySelector('.notebox') || {}).innerText || '' }; });
  let k22 = await pv();
  ok(k22.its.includes('prevoyance|B|ok|1500|00/777777|avis') && k22.its.includes('insurance|B|ok|157.89|00/888888|avis') && k22.its.includes('insurance|A|ok|157.28|00/333333|avis') && /Prämienrechnungen, nicht aus einer Steuerbescheinigung/.test(k22.note), '22a Prämienrechnungen: Betrag und Vertrag gelesen, lebenslanger Vertrag als Altersvorsorge, Person laut Anschrift; als Annahme ausgewiesen', k22.its);
  await drop(certs.vers, () => APP.state().docs.length >= 2); k22 = await pv();
  ok(!k22.its.some((x) => /00\/333333\|avis/.test(x)) && k22.its.includes('insurance|A|ok|157.28|00/333333|') && k22.its.filter((x) => /Vorlage/.test(x)).length === 0 && k22.its.filter((x) => /^insurance\|A\|ok\|450\|/.test(x)).length === 1 && k22.its.includes('prevoyance|A|ok|1700|00/111111|') && k22.its.includes('prevoyance|A|ok|1500|00/222222|') && JSON.stringify(k22.f) === '[3200,1500]', '22b Steuerbescheinigung ersetzt die Prämienrechnung desselben Vertrags und die Vorjahres-Vorlagen (auch die als Versicherung geführte Altersvorsorge) – nichts zählt doppelt', k22);
  await drop(certs.praem, () => APP.state().docs.length >= 2); k22 = await pv();
  ok(!k22.its.some((x) => /00\/333333\|avis/.test(x)) && k22.its.filter((x) => /00\/777777/.test(x)).length === 1, '22c Prämienrechnungen erneut hochgeladen: der bescheinigte Vertrag wird nicht noch einmal angelegt', k22.its);
  { const f = await c.evaluate(() => { const cc = APP.compute().out.AB.cases; return ['A.1503', 'N.1506', 'N.1507', 'A.1508', 'N.1511', 'N.1512', 'N.1527', 'N.1528'].map((k) => cc[k]); });
    ok(JSON.stringify(f) === JSON.stringify(['Baloise · 00/222222 + 00/777777', 1500, 1500, 'Baloise · Vertrag 00/111111', 1700, null, 3200, 1500]), '22e Drei Altersvorsorge-Verträge passen in die zwei Formularzeilen: Verträge mit gleichem Beginn teilen sich eine Zeile, jede Person in ihrer Spalte', f); }
  // 22d: bereits bestätigter Eintrag aus der Vorjahreserklärung, der die Altersvorsorge als Versicherung führte, neben der Bescheinigung 2025 → beim Laden entfernt
  await c.evaluate(() => { const s = APP.state(); s.docs.push({ id: 'pvj0', name: 'Erklaerung_2024.pdf', size: 1, prev: true, prevYear: '2024', status: 'fertig', step: 'prev' }); s.items.push({ id: 'tv9', type: 'insurance', person: 'A', status: 'ok', docId: 'pvj0', data: { compagnie: 'Baloise', risque: 'Leben', prime: 1700 } }); APP.setState(s); }); await c.waitForTimeout(300); await c.reload(); await c.waitForTimeout(1500);
  { const h = await c.evaluate(() => { const s = APP.state(); return { tv9: s.items.some((x) => x.id === 'tv9'), pv: s.items.filter((x) => x.type === 'prevoyance' && x.data.montant === 1700).length }; }); ok(!h.tv9 && h.pv === 1, '22d Bestätigter Vorjahres-Eintrag „Versicherung 1.700“ neben der Altersvorsorge-Bescheinigung über 1.700 desselben Versicherers wird beim Laden entfernt', h); }
  // ---------- 23) Konsumkredit: Vorlage aus dem Vorjahr und Bescheinigung 2025 desselben Kredits zählen nicht doppelt ----------
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'kt', type: 'consumerLoan', person: 'A', prevYear: '2024', status: 'review', data: { creancier: 'Autohaus Beispiel finacial Services', relation: 'Prêt voiture', interets: 289.43 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop([certs.auto, certs.neu], () => APP.state().docs.length >= 2);
  { const h = await c.evaluate(() => { const s = APP.state(); const cc = APP.compute().out.AB.cases; return { loans: s.items.filter((x) => x.type === 'consumerLoan').map((x) => [x.prevYear ? 'Vorlage' : x.status, x.data.interets, x.data.relation || ''].join('|')).sort(), f: [cc['N.1404'], cc['N.1409'], cc['N.1414'], cc['T.1468']] }; });
    ok(JSON.stringify(h.loans) === JSON.stringify(['ok|200|voiture exemple', 'review|500|']) && h.f[3] === 450, '23a Kredit aus dem Vorjahr (anderer Name im Briefkopf, vor 2025 gewährt, Zinsen gesunken) wird durch die Bescheinigung 2025 ersetzt; der 2025 neu aufgenommene Bankkredit bleibt eigener Eintrag', h); }
  // Stand einer älteren Version: Vorlage und Bescheinigung stehen nebeneinander → beim Laden zusammengeführt
  await c.evaluate(() => { const s = APP.state(); s.docs.push({ id: 'pvj', name: 'Erklaerung_2024.pdf', size: 1, prev: true, prevYear: '2024', status: 'fertig', step: 'prev' }); s.items.push({ id: 'kt2', type: 'consumerLoan', person: 'A', status: 'ok', docId: 'pvj', data: { creancier: 'Autohaus Beispiel finacial Services', relation: 'Prêt voiture', interets: 289.43 } }); APP.setState(s); }); await c.waitForTimeout(300); await c.reload(); await c.waitForTimeout(1500);
  { const n = await c.evaluate(() => APP.state().items.filter((x) => x.type === 'consumerLoan').length); ok(n === 2, '23b Doppelter Stand einer älteren Version (bereits bestätigte Vorlage aus der Vorjahreserklärung neben der Bescheinigung) wird beim Laden bereinigt', n); }
  // ---------- 24) Krankenversicherung (Spaltenform) ersetzt den Vorjahres-Eintrag trotz geänderter Prämie; Bausparauszug mit verrutschten Zeilen ----------
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'kv', type: 'insurance', person: 'A', prevYear: '2024', status: 'review', data: { compagnie: 'DKV Luxembourg', risque: 'Krankenversicherung', prime: 450 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.kranken, () => APP.state().docs.some((d) => d.verified));
  { const h = await c.evaluate(() => APP.state().items.filter((x) => x.type === 'insurance').map((x) => [x.person, x.prevYear ? 'Vorlage' : x.status, x.data.compagnie, x.data.risque, x.data.prime].join('|')));
    ok(JSON.stringify(h) === JSON.stringify(['A|ok|DKV|Krankenkostenversicherung|474.84']), '24a Steuerbescheinigung der Krankenversicherung (Spalten je Versicherungsart): Betrag, Versicherer und Versicherungsnehmer gelesen; der Vorjahres-Eintrag mit anderer Prämie wird ersetzt', h); }
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'vors'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.bsOcr, () => APP.state().items.some((x) => x.type === 'epargneLogement'));
  { const h = await c.evaluate(() => APP.state().items.filter((x) => x.type === 'epargneLogement').map((x) => [x.person, x.status, x.data.montant, x.data.debut].join('|')));
    ok(JSON.stringify(h) === JSON.stringify(['B|ok|729.12|2017-01-03']), '24b Bausparauszug mit getrennten Zeilen (wie nach der Texterkennung): Betrag aus der Folgezeile, Probe über Anfangs- und Endstand', h); }
  // 24c: Hilfsfeld des Vordrucks (Maximum aus Sonderausgaben und Pauschale) bleibt unsichtbar; die sichtbare Summe daneben steht
  await c.evaluate(() => FormSync()); await c.waitForTimeout(700);
  { const h = await c.evaluate(() => { const fs = window.ASSETS.def100.fields; const el = (n) => document.getElementById('f100_' + fs.findIndex((f) => f.n === n) + '_0'); return { max: el('T.1553max') ? el('T.1553max').value : 'fehlt', sum: el('T.1553a') ? el('T.1553a').value : 'fehlt' }; });
    ok(h.max === '' && /\d/.test(h.sum), '24c Rechen-Hilfsfeld neben Feld 1553 wird nicht angezeigt (kein doppelter Betrag); die Summe 1553 selbst steht', h); }
  // 24d: bestätigter Bauspar-Eintrag aus der Vorjahreserklärung (dort auf den Höchstbetrag gekürzt) neben dem Jahresauszug 2025 derselben Person → entfällt, nichts zählt doppelt
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'bv', type: 'epargneLogement', person: 'B', status: 'ok', docId: 'pvb', data: { caisse: 'BHW', montant: 1344, debut: '2016-07-06', souscripteur: '1982020212345' } }],
    docs: [{ id: 'pvb', name: 'Erklaerung_2024.pdf', size: 1, prev: true, prevYear: '2024', status: 'fertig', step: 'prev' }] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'vors'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.bsOcr, () => APP.state().items.some((x) => x.type === 'epargneLogement' && x.data.montant === 729.12));
  { const h = await c.evaluate(() => { const s = APP.state(); const cc = APP.compute().out.AB.cases; return { its: s.items.filter((x) => x.type === 'epargneLogement').map((x) => x.data.montant), f: [cc['T.1549'], cc['T.1550']] }; });
    ok(JSON.stringify(h.its) === '[729.12]' && h.f[1] === 729.12, '24d Bauspar-Eintrag der Vorjahreserklärung (schon bestätigt) wird durch den Jahresauszug 2025 derselben Person ersetzt', h); }
  // 25) Gemeinsamer Kredit centgenau auf zwei Spalten; unbekannte Restschuld bleibt leer statt 0,00
  { const h = await c.evaluate(() => { const st = { hh: { regime: 'married', collective: true, A: { nom: 'M', prenom: 'Max' }, B: { nom: 'M', prenom: 'Mia' } }, children: [], items: [{ id: 's', type: 'salary', person: 'A', data: { brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'k', type: 'consumerLoan', person: 'AB', shareA: 50, data: { creancier: 'Bank', interets: 538.63, dette: 1000 } }, { id: 'k2', type: 'consumerLoan', person: 'A', data: { creancier: 'X', interets: 206.91 } }] }; const cc = TaxEngine.compute(st, 'AB').cases; return [cc['N.1404'], cc['N.1405'], cc['N.1408']]; });
    ok(JSON.stringify(h) === '[269.32,269.31,null]', '25 Gemeinsamer Kredit 538,63 € → 269,32 + 269,31 (centgenau); Kredit ohne bekannte Restschuld: Feld bleibt leer', h); }
  // 26) GRUNDREGEL: Vorjahres-Einträge stehen nicht in der Erklärung, nur in der Kontrollliste; „Gilt auch 2025“ übernimmt ausdrücklich, „Gibt es nicht mehr“ blendet aus
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'vo', type: 'volontaire', person: 'A', prevYear: '2024', status: 'review', data: { montant: 400 } }, { id: 'iv', type: 'insurance', person: 'B', status: 'ok', docId: 'pv26', data: { compagnie: 'Baloise', risque: 'Haftpflicht', prime: 111 } }],
    docs: [{ id: 'pv26', name: 'Erklaerung_2024.pdf', size: 1, prev: true, prevYear: '2024', status: 'fertig', step: 'prev' }] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'vors'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  const g26 = () => c.evaluate(() => { const cc = APP.compute().out.AB.cases; const cls = (k) => { const i = WIZ.steps().findIndex((x) => x.k === k); return document.querySelector('[data-jump="' + i + '"]').className.replace(/stp|cur/g, '').trim(); }; return { f: [cc['N.1501'], cc['T.1469']], ref: (document.querySelector('.refbox') || {}).innerText || '', vors: cls('vors') }; });
  let k26 = await g26();
  ok(k26.f[0] === undefined && k26.f[1] === undefined && /nur zur Kontrolle/.test(k26.ref) && /Feld 1501/.test(k26.ref) && k26.vors !== 'review', '26a Vorjahres-Einträge (offen und früher schon „geprüft“) stehen nicht in der Erklärung, sondern in der Kontrollliste; der Schritt wird dadurch nicht gelb', k26);
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  await c.evaluate(() => document.querySelector('.refbox [data-ok="iv"]').click()); await c.waitForTimeout(400); k26 = await g26();
  ok(k26.f[1] === 111, '26b „Gilt auch 2025“ übernimmt den Vorjahres-Eintrag ausdrücklich in die Erklärung', k26.f);
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'vors'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  await c.evaluate(() => document.querySelector('.refbox [data-dis="vo"]').click()); await c.waitForTimeout(400);
  { const h = await c.evaluate(() => ({ ref: !!document.querySelector('.refbox'), f: APP.compute().out.AB.cases['N.1501'] })); ok(!h.ref && h.f === undefined, '26c „Gibt es nicht mehr“ nimmt den Eintrag aus der Kontrollliste', h); }
  // 26d: Feld 1501 aus einem älteren Stand ohne Beleg-Verknüpfung, als „geändert“ geführt → zählt nicht; nach „Gilt auch 2025“ schon
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'vo2', type: 'volontaire', person: 'A', status: 'ok', edited: true, data: { montant: 400 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'vors'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { let h = await c.evaluate(() => ({ f: APP.compute().out.AB.cases['N.1501'], ref: !!document.querySelector('.refbox [data-ok="vo2"]') })); const before = h;
    await c.evaluate(() => document.querySelector('.refbox [data-ok="vo2"]').click()); await c.waitForTimeout(400); h = await c.evaluate(() => APP.compute().out.AB.cases['N.1501']);
    ok(before.f === undefined && before.ref && h === 400, '26d Feld 1501 ohne Beleg 2025 (älterer Stand, als geändert geführt) zählt nicht und steht in der Kontrollliste; „Gilt auch 2025“ übernimmt es', { before, after: h }); }
  // 27) Ratenkredit: Restschuld aus Nettobetrag, Raten und erster Fälligkeit berechnet, geprüft über die bescheinigten Zinsen
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }], docs: [] });
  await c.evaluate(() => { const i = WIZ.steps().findIndex((x) => x.k === 'ins'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.raten, () => APP.state().items.some((x) => x.type === 'consumerLoan'));
  { const h = await c.evaluate(() => { const it = APP.state().items.find((x) => x.type === 'consumerLoan'); return [it.status, it.data.interets, it.data.dette, APP.compute().out.AB.cases['N.1403']]; }); ok(JSON.stringify(h) === '["ok",187.87,3091.87,3091.87]', '27 Ratenkredit: Restschuld am 31.12.2025 aus Vertragsdaten berechnet (34 von 48 Raten), Probe über die Zinsen 2025', h); }
  // 28) Kinderbetreuung: Rechnungen Chèque-Service Accueil – nur der Elternanteil zählt, je Monat höchstens 450 €, Rechnungen werden gesammelt, nichts doppelt
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }], docs: [] });
  await c.evaluate(() => { const x = APP.state(); x.children = [{ prenom: 'Lea', nom: 'Muster', naissance: '2016-01-01', household: true, attributaire: 'A' }, { prenom: 'Tim', nom: 'Muster', naissance: '2019-02-02', household: true, attributaire: 'A' }]; APP.setState(x); const i = WIZ.steps().findIndex((y) => y.k === 'kids'); document.querySelector('[data-jump="' + i + '"]').click(); }); await c.waitForTimeout(400);
  { const yes = await c.$('[data-ans="yes"]'); if (yes) { await yes.click(); await c.waitForTimeout(300); } }
  await drop(certs.csa, () => APP.state().items.some((x) => x.type === 'childcare'));
  const k28 = () => c.evaluate(() => { const s = APP.state(); const r = APP.compute().out.AB; const its = s.items.filter((x) => x.type === 'childcare'); const ln = r.lines.find((l) => /Kinderbetreuung/.test(l.label)); return { n: its.length, f: its[0] && its[0].data.factures.length, st: its[0] && its[0].status, cases: ['N.1718', 'N.1720', 'N.1722'].map((k) => r.cases[k]), abz: ln ? ln.amount : null }; });
  let h28 = await k28();
  ok(JSON.stringify(h28) === JSON.stringify({ n: 1, f: 3, st: 'ok', cases: [317.5, 2, 635], abz: -550 }), '28a Rechnungen Chèque-Service: Elternanteil je Rechnung (Probe gegen „Montant à régler“), ein Eintrag für alle Rechnungen, 2 Monate; Pauschale je Monat höchstens 450 € (März 535 € → 450 €)', h28);
  await drop(certs.csa, () => true); h28 = await k28();
  ok(h28.n === 1 && h28.f === 3 && h28.cases[2] === 635, '28b Dieselben Rechnungen noch einmal hochgeladen: nichts doppelt', h28);
  // 29) Prämienrechnung (Scan) mit falsch gelesenem Betrag, den eine ältere Version schon als geprüft führt: Neu-Lesen zieht den Betrag nach
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'av1', type: 'insurance', person: 'B', status: 'ok', docId: 'dav', data: { compagnie: 'Baloise', risque: 'Lebensversicherung · Vertrag 00/888888', prime: 2157.89, no: '00/888888', src: 'avis' } }],
    docs: [{ id: 'dav', name: 'praemien_scan.pdf', size: 1, status: 'fertig', step: 'ins', ocr: true, offline: true, reader: 13, summary: 'Seite 1 (bitte vergleichen): Vertrag 00/888888', text: "--- Seite 1 ---\nBALOISE VIE LUXEMBOURG\nContrat n° 00/888888-0 Échéance: 01.12.2025\nAvis d'échéance\nMUSTER MIA\nDécompte de la prime à payer\nLe contrat 00/888888-0 prend effet le 01.12.2014 et expire le 01.12.2046.\n| Total à payer\n157,89 EUR |" }] });
  await c.reload(); await c.waitForFunction(() => { const it = APP.state().items.find((i) => i.id === 'av1'); return it && it.data.prime < 1000; }, null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(300);
  { const h = await c.evaluate(() => { const it = APP.state().items.find((i) => i.id === 'av1'); return [it.data.prime, it.status]; }); ok(JSON.stringify(h) === '[157.89,"review"]', '29 Falsch gelesener Betrag einer Prämienrechnung (schon „geprüft“) wird beim Neu-Lesen berichtigt und wieder zum Vergleichen markiert', h); }
  // 29b) Derselbe Fall, aber ein anderer Eintrag aus diesem Beleg wurde von Hand geändert: der Beleg wird trotzdem neu gelesen, der geänderte Eintrag bleibt
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }, { id: 'av1', type: 'insurance', person: 'B', status: 'ok', docId: 'dav', data: { compagnie: 'Baloise', risque: 'Lebensversicherung · Vertrag 00/888888', prime: 2157.89, no: '00/888888', src: 'avis' } }, { id: 'av2', type: 'prevoyance', person: 'A', status: 'ok', edited: true, docId: 'dav', data: { compagnie: 'Baloise · Vertrag 00/777777', montant: 1234, no: '00/777777', src: 'avis' } }],
    docs: [{ id: 'dav', name: 'praemien_scan.pdf', size: 1, status: 'fertig', step: 'ins', ocr: true, offline: true, reader: 13, summary: 'Seite 1 (bitte vergleichen): Vertrag 00/888888', text: "--- Seite 1 ---\nBALOISE VIE LUXEMBOURG\nContrat n° 00/888888-0 Échéance: 01.12.2025\nAvis d'échéance\nMUSTER MIA\nDécompte de la prime à payer\nLe contrat 00/888888-0 prend effet le 01.12.2014 et expire le 01.12.2046.\n| Total à payer\n157,89 EUR |" }] });
  await c.reload(); await c.waitForFunction(() => { const it = APP.state().items.find((i) => i.id === 'av1'); return it && it.data.prime < 1000; }, null, { timeout: 15000 }).catch(() => {}); await c.waitForTimeout(300);
  { const h = await c.evaluate(() => { const s = APP.state(); const a = s.items.find((i) => i.id === 'av1'), b = s.items.find((i) => i.id === 'av2'); return [a.data.prime, b.data.montant, b.edited]; }); ok(JSON.stringify(h) === '[157.89,1234,true]', '29b Beleg mit einem von Hand geänderten Eintrag wird trotzdem berichtigt – der geänderte Eintrag bleibt', h); }
  // 31) Eigenbeiträge Betriebsrente, die auf der Lohnbescheinigung schon als steuerfrei stehen: nicht doppelt – Befreiung beim Lohn kleiner, dafür Feld 1605
  { const sal = { id: 's1', type: 'salary', person: 'A', status: 'ok', docId: 'dsal', data: { employer: 'Muster SA', brut: 90000, cotis: 10000, rts: 15000, autresExo: 3700 } };
    const docs = [{ id: 'dsal', name: 'lohn.pdf', size: 1, status: 'fertig', step: 'salary', reader: 99, verified: true, summary: 'Gelesen und rechnerisch geprüft: Brutto 90.000,00 €, Sozialbeiträge 10.000,00 €, Lohnsteuer 15.000,00 €, steuerfrei 3.700,00 €. Steuerfrei laut Bescheinigung: IDEP 1.200,00 €; XYZ 2.500,00 €. Im Brutto enthalten: XYZ 2.700,00 €.' }];
    await load({ hh: hh2, items: [sal], docs }); await c.reload(); await c.waitForTimeout(900);
    await c.evaluate(() => { APP.go && APP.go('wizard'); APP.state().wiz.step = WIZ.steps().findIndex((x) => x.k === 'vors'); APP.render(); });
    const btn = await c.$('[data-regexo*="IDEP"]'); if (btn) await btn.click(); await c.waitForTimeout(300);
    const r1 = await c.evaluate(() => { const cs = APP.compute().out.AB.cases; return [cs['N.0738'], cs['N.1605'], APP.state().items.filter((i) => i.type === 'regCompl').length]; });
    ok(!!btn && JSON.stringify(r1) === '[2500,1200,1]', '31 Knopf „IDEP 1.200 € ist mein Eigenbeitrag“: Befreiung beim Lohn ohne die 1.200 €, dafür Feld 1605', r1);
    await load({ hh: hh2, items: [sal, { id: 'rc1', type: 'regCompl', person: 'A', status: 'ok', y2025: true, data: { montant: 1200 } }], docs }); await c.reload(); await c.waitForTimeout(900);
    const r2 = await c.evaluate(() => { const cs = APP.compute().out.AB.cases; return [cs['N.0738'], cs['N.1605']]; });
    ok(JSON.stringify(r2) === '[2500,1200]', '31b Von Hand eingetragene 1.200 € werden mit „IDEP 1.200 €“ der Lohnbescheinigung verknüpft – nicht doppelt abgezogen', r2);
    await c.evaluate(() => { const it = APP.state().items.find((i) => i.id === 'rc1'); it.data.inSalaire = false; APP.touch(); });
    const r3 = await c.evaluate(() => { const cs = APP.compute().out.AB.cases; return [cs['N.0738'], cs['N.1605']]; });
    ok(JSON.stringify(r3) === '[3700,1200]', '31c Ausdrücklich „nicht auf der Lohnbescheinigung“: Befreiung bleibt, 1605 zusätzlich', r3); }
  // 30) Projektdatei auf dem PC: jeder Stand landet in der Datei, Änderungen in der Datei (z. B. von Claude) werden übernommen
  await load({ hh: hh2, items: [{ id: 's1', type: 'salary', person: 'A', status: 'ok', data: { employer: 'X', brut: 90000, cotis: 10000, rts: 15000 } }], docs: [] });
  await c.reload(); await c.waitForTimeout(1200);
  { const r = await c.evaluate(async () => {
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      const root = await navigator.storage.getDirectory(); const h = await root.getFileHandle('projekt-test.json', { create: true });
      const att = await FileSync.attach(h); await wait(1500);
      const j = JSON.parse(await (await h.getFile()).text()); const wrote = j.items.length === 1 && j.items[0].id === 's1';
      j.items.push({ id: 'rc1', type: 'insurance', person: 'A', status: 'ok', y2025: true, data: { compagnie: 'Muster', risque: 'Responsabilité civile', prime: 100 } });
      j.updated = new Date().toISOString(); j._hinweis = 'Haftpflicht eingetragen';
      const w = await h.createWritable(); await w.write(JSON.stringify(j)); await w.close(); await wait(4500);
      const st = APP.state(); const took = st.items.some((i) => i.id === 'rc1'); const fl = (APP.ui.flash && APP.ui.flash.text) || '';
      st.items[0].data.brut = 91000; APP.touch(); await wait(2000);
      const back = JSON.parse(await (await h.getFile()).text());
      return { att, wrote, took, fl, hint: '_hinweis' in st, back: back.items[0].data.brut, backRc: back.items.some((i) => i.id === 'rc1'), live: !!document.querySelector('.live-sync.on'), state: FileSync.status().state };
    });
    ok(r.att && r.wrote && r.took && /Haftpflicht eingetragen/.test(r.fl) && !r.hint && r.back === 91000 && r.backRc && r.live && r.state === 'on', '30 Projektdatei: Stand wird in die Datei geschrieben, Änderung in der Datei wird mit Hinweis übernommen, eigene Änderung wieder zurückgeschrieben', r); }
  await c.reload(); await c.waitForTimeout(1500);
  { const r = await c.evaluate(async () => { const s = FileSync.status().state; const has = APP.state().items.some((i) => i.id === 'rc1'); await FileSync.disconnect(); return [s, has, FileSync.status().state]; }); ok(JSON.stringify(r) === '["on",true,"off"]', '30b Nach Neuladen bleibt die Projektdatei verbunden (Trennen geht)', r); }
  await ctx3.close();

  // ---------- 9) Desktop-Programm: installierbar, startet ohne Server, Update danach ----------
  await p.waitForFunction(() => window.PWA && PWA.offlineReady(), null, { timeout: 20000 }).catch(() => {});
  const sw = await p.evaluate(async () => { const reg = await navigator.serviceWorker.ready; const keys = await (await caches.open('steuer-lux-offline-v1')).keys(); const fl = await (await fetch('files.json')).json(); return { active: !!reg.active, controlled: !!navigator.serviceWorker.controller, cached: keys.length, files: fl.length, ready: PWA.offlineReady(), box: !!document.querySelector('.appbox') || true }; });
  ok(sw.active && sw.controlled && sw.cached >= sw.files && sw.ready, '9a Offline-Speicher gefüllt (alle Programmdateien)', sw);
  const cdp = await ctx.newCDPSession(p); const man = await cdp.send('Page.getAppManifest'); const mj = JSON.parse(man.data || '{}');
  const icons = await Promise.all((mj.icons || []).map((i) => get(i.src)));
  ok(man.errors.length === 0 && mj.display === 'standalone' && mj.icons.length === 3 && icons.every((i) => i.s === 200 && /image\/png/.test(i.h['content-type'])), '9b App-Manifest fehlerfrei, Symbole vorhanden', { name: mj.name, fehler: man.errors });
  const os = require('os'); const pctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'steuer-')), Object.assign({ viewport: { width: 1200, height: 800 } }, launchOpt)); const pp = await pctx.newPage(); watch(pp);
  await pp.goto(URL); await pp.waitForFunction(() => window.PWA && PWA.offlineReady(), null, { timeout: 30000 }); await pp.click('#wNext').catch(() => {}); await pp.waitForTimeout(500);
  const inst = (await (await pctx.newCDPSession(pp)).send('Page.getInstallabilityErrors')).installabilityErrors.map((e) => e.errorId);
  const home = await pp.evaluate(() => { document.querySelector('[data-jump="0"]').click(); return (document.querySelector('.appbox') || {}).innerText || ''; });
  ok(inst.length === 0 && /Als Programm auf dem Desktop/.test(home), '9c Browser stuft die Seite als installierbare App ein; Installations-Karte auf der Startseite', { fehler: inst, karte: home.slice(0, 60) });
  await pctx.close();
  // Server weg = kein Internet: Programm muss trotzdem starten und arbeiten
  srv.kill(); await new Promise((r) => srv.once('exit', r)); srv = null;
  await p.reload(); await p.waitForTimeout(1800); s = await st();
  const imgs = await p.evaluate(async () => { const urls = window.ASSETS.img100.concat(window.ASSETS.img190, [window.ASSETS.blank100Url, window.ASSETS.blank190Url]); const r = await Promise.all(urls.map((u) => fetch(u).then((x) => x.ok && x.blob()).then((bl) => !!bl && bl.size > 10000).catch(() => false))); return r.filter(Boolean).length + '/' + urls.length; });
  ok(s.step === 'hh' && s.nom === 'Muster' && /Version v3/.test(s.tag) && /^(\d+)\/\1$/.test(imgs), '9d Start ohne Server: Programm, Daten, alle Formularseiten und leeren Vordrucke sind da', { step: s.step, nom: s.nom, tag: s.tag, dateien: imgs });
  // so startet die Windows-Programmdatei (.exe): Adresse mit ?app=desktop, auch ohne Server
  await p.goto(URL + '?app=desktop'); await p.waitForTimeout(1500);
  const desk = await p.evaluate(() => { const ok = PWA.desktop() && PWA.standalone() && APP.state().hh.A.nom === 'Muster'; document.querySelector('[data-jump="0"]').click(); const start = !!document.querySelector('.appbox'); document.querySelector('#openSettings').click(); const set = (document.querySelector('.appbox') || {}).innerText || ''; const data = document.querySelector('#side').innerText; document.querySelector('#closeSettings').click(); return { ok, start, set: set.slice(0, 22), dataHint: /Datenverzeichnis des Programms/.test(data) }; });
  ok(desk.ok && !desk.start && /Läuft als Programm/.test(desk.set) && desk.dataHint, '9d2 Start wie über die .exe (?app=desktop), ohne Server: läuft als Programm, keine Installations-Karte', desk);
  await jump('save'); await p.waitForTimeout(400); await p.click('[data-act="savePdf"]'); await p.waitForTimeout(400);
  const [dl3] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.click('[data-savei="0"]')]); await dl3.saveAs(path.join(OUT, 'offline.pdf'));
  ok(fs.statSync(path.join(OUT, 'offline.pdf')).size > 500000, '9e Ohne Server: ausgefülltes PDF lässt sich speichern');
  await p.evaluate(() => { const c = document.querySelector('[data-closedlg]'); if (c) c.click(); });
  // wieder online, inzwischen neue Version: wird geladen, Daten bleiben
  await server('v9'); await p.waitForTimeout(1800);
  const nav3 = p.waitForEvent('load', { timeout: 15000 }); await p.evaluate(() => { Updater.check(); }); await nav3; await p.waitForTimeout(1200); s = await st();
  ok(s.ver === 'v9' && s.nom === 'Muster', '9f Wieder online: neue Version wird übernommen, Daten bleiben', { ver: s.ver, nom: s.nom });

  console.log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); if (errs.length) fails++;
  await b.close(); if (srv) srv.kill();
  console.log(fails ? fails + ' FEHLGESCHLAGEN' : 'ALLE TESTS BESTANDEN'); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error('ABBRUCH', e); if (srv) srv.kill(); process.exit(2); });
