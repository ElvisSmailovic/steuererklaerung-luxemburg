'use strict';
/* Live-Probe: öffnet die veröffentlichte Seite, legt erfundene Testdaten an und wartet, bis eine neue Programmversion
   von selbst im geöffneten Programm ankommt. Prüft, dass die Daten danach unverändert sind.
   Aufruf:  node test/live.js https://…up.railway.app [Wartezeit in Sekunden]     (danach eine Änderung an public/ auf main hochladen) */
const fs = require('fs'), path = require('path');
let chromium; try { ({ chromium } = require(process.env.PLAYWRIGHT || 'playwright')); } catch (e) { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const URL = (process.argv[2] || '').replace(/\/?$/, '/'), WAIT = +(process.argv[3] || 420) * 1000, FX = path.join(__dirname, 'fixtures');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
(async () => {
  const opt = fs.existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] } : {};
  if (process.env.HTTPS_PROXY) opt.proxy = { server: process.env.HTTPS_PROXY };
  const b = await chromium.launch(opt); const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
  const errs = []; p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)|version\.json|ERR_/.test(m.text() + ' ' + (m.location().url || ''))) errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  await p.goto(URL, { timeout: 120000 }); await p.waitForFunction(() => window.APP && window.Updater && window.WIZ, null, { timeout: 120000 }); await p.waitForTimeout(1500);
  const v0 = await p.evaluate(() => Updater.version); log('geladen: Version', v0.v, 'Commit', v0.commit, '| Seitenbilder:', await p.evaluate(() => document.querySelectorAll('#f100 .fpage img').length));
  await p.click('#wNext'); await p.waitForTimeout(300); await p.click('[data-ans="yes"]'); await p.setInputFiles('#prevIn', path.join(FX, 'Erklaerung_2024.pdf')); await p.waitForTimeout(5000);
  const before = await p.evaluate(() => localStorage.getItem('lux-steuer-2025')); const j0 = JSON.parse(before);
  log('Testdaten angelegt:', j0.hh.A.nom, '·', j0.items.length, 'Einträge · Schritt', j0.wiz.step, '— warte auf neue Version …');
  const t0 = Date.now(); let v1 = null;
  while (Date.now() - t0 < WAIT) { await p.waitForTimeout(5000); try { const v = await p.evaluate(() => window.Updater && Updater.version); if (v && v.v !== v0.v) { v1 = v; break; } } catch (e) { /* Seite lädt gerade neu */ } }
  if (!v1) { log('FEHLER: keine neue Version innerhalb der Wartezeit'); await b.close(); process.exit(1); }
  await p.waitForTimeout(2500);
  const after = await p.evaluate(() => localStorage.getItem('lux-steuer-2025')); const x = JSON.parse(before), y = JSON.parse(after); delete x.updated; delete y.updated;
  const same = JSON.stringify(x) === JSON.stringify(y); const bk = await p.evaluate(() => Updater.backups()); const tag = await p.evaluate(() => document.getElementById('verTag').textContent);
  log('NEUE VERSION von selbst geladen nach', Math.round((Date.now() - t0) / 1000), 's:', v0.v, '→', v1.v, '(Commit ' + v1.commit + ')', '| Anzeige:', tag.trim());
  log(same ? 'PASS Daten unverändert' : 'FAIL Daten verändert', '|', bk.length === 1 && bk[0].ver === v0.v ? 'PASS Sicherung vor Update angelegt' : 'FAIL Sicherung fehlt', '|', await p.evaluate(() => WIZ.current().k === 'prev' && APP.state().hh.A.nom === 'Muster') ? 'PASS gleicher Schritt, gleiche Angaben' : 'FAIL Schritt/Angaben');
  log(errs.length ? errs.join('\n') : 'keine Konsolenfehler'); await b.close(); process.exit(same && bk.length === 1 && !errs.length ? 0 : 1);
})().catch((e) => { console.error('ABBRUCH', e.message); process.exit(2); });
