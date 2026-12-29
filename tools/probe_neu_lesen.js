'use strict';
/* Aufruf: node tools/probe_neu_lesen.js <Ordner mit echten Belegen> [schaden] – die Belege liegen NICHT im Repository.
   Stand mit allen Belegen aufbauen, dann zweimal „Programm-Update“ nachstellen (alle Belege gelten als alt gelesen) und prüfen, dass sich das Ergebnis nicht ändert */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ROOT = require('path').join(__dirname, '..'), DOCS = process.argv[2], PORT = 4800 + Math.floor(Math.random() * 100), URL = `http://127.0.0.1:${PORT}/`; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: String(PORT), APP_VERSION: 'probe' }), stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { const up = await new Promise((r) => http.get(URL + 'healthz', (x) => { x.resume(); r(x.statusCode === 200); }).on('error', () => r(false))); if (up) break; await sleep(100); }
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await sleep(1200);
  const idle = async (max) => { const t0 = Date.now(); while (Date.now() - t0 < max) { await sleep(2000); const busy = await p.evaluate(() => APP.busy() || !APP.state().docs.length || APP.state().docs.some((d) => /liest|OCR|wartet/i.test(d.status || ''))); if (!busy) { await sleep(4000); if (!(await p.evaluate(() => APP.busy() || APP.state().docs.some((d) => /liest|OCR|wartet/i.test(d.status || ''))))) return true; } } return false; };
  const snap = () => p.evaluate(() => { const S = APP.state(); const o = APP.compute().out.AB.summary; const r = S.items.filter((i) => i.type === 'rental').map((i) => [i.data.loyers, i.data.garages, i.data.gerance, i.data.autresF, i.data.impotFoncier, i.data.interets, i.data.fraisDTotal]); const cnt = {}; S.items.forEach((i) => { cnt[i.type] = (cnt[i.type] || 0) + 1; }); return { tax: o.taxTotal, solde: o.solde, net: o.totalNet, ds: o.dsTotal, docs: S.docs.length, rental: r, cnt, readers: Array.from(new Set(S.docs.map((d) => d.reader))) }; });
  const files = fs.readdirSync(DOCS).filter((f) => /\.pdf$/i.test(f)).sort(); await p.setInputFiles('#fileIn', files.map((f) => path.join(DOCS, f))); await idle(900000);
  await p.evaluate(() => { const S = APP.state(); const uid = () => Math.random().toString(36).slice(2, 14); S.items.push({ id: uid(), type: 'avance', person: 'AB', status: 'ok', edited: true, data: { description: 'Vorauszahlungen', montant: 17200 } }); S.items.filter((i) => i.type === 'rental').forEach((i) => { i.data.fraisDTotal = 57.72; }); S.items.push({ id: uid(), type: 'regCompl', person: 'A', status: 'ok', y2025: true, data: { montant: 1200 } }); APP.setState(S); });
  await sleep(800); const a = await snap(); console.log('nach dem Hochladen ', JSON.stringify(a));
  if (process.argv[3] === 'schaden') { await p.evaluate(() => { const S = APP.state(); const t = S.items.find((i) => i.type === 'rental'); const ap = S.docs.find((d) => /Jahresabrechnung/.test(d.name)); if (ap && t.patches) delete t.patches[ap.id]; delete t.data.loyers; APP.setState(S); }); await sleep(500); console.log('beschädigt         ', JSON.stringify(await snap())); }
  for (let pass = 1; pass <= 2; pass++) {
    await p.evaluate(() => { const S = APP.state(); S.docs.forEach((d) => { if (!d.prev) d.reader = 20; }); APP.setState(S); }); await sleep(600); await p.reload(); await sleep(3000); await idle(900000);
    const x = await snap(); console.log('nach Update ' + pass + '     ', JSON.stringify(x), 'GLEICH:', JSON.stringify([x.tax, x.solde, x.rental, Object.entries(x.cnt).sort()]) === JSON.stringify([a.tax, a.solde, a.rental, Object.entries(a.cnt).sort()]));
  }
  console.log('Seitenfehler', errs.length, errs.slice(0, 3)); await b.close(); srv.kill();
})();
