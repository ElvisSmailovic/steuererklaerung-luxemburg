/* Programm-Updates ohne Datenverlust (nur in der Online-Version)
   – merkt sich, mit welcher Programmversion die Daten zuletzt benutzt wurden
   – legt vor dem ersten Start einer neuen Version eine Sicherung des Datenstands an
   – prüft regelmäßig, ob auf dem Server eine neue Version liegt, und lädt sie, sobald dabei nichts unterbrochen wird
   Die Daten selbst (localStorage-Schlüssel "lux-steuer-2025") werden hier nie verändert. */
(function () {
  'use strict';
  const KEY = 'lux-steuer-2025', VKEY = 'lux-steuer-version', BKEY = 'lux-steuer-backups', MAXB = 6, MAXCHARS = 1500000, POLL = 30000;
  const V = window.APP_VERSION || { v: 'unbekannt', t: '' };
  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } } };

  // ---------- Sicherungen ----------
  function list() { try { const a = JSON.parse(ls.get(BKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function store(a) {
    while (a.length > MAXB) a.pop();
    let s = JSON.stringify(a); while (a.length > 1 && s.length > MAXCHARS) { a.pop(); s = JSON.stringify(a); }
    while (!ls.set(BKEY, s) && a.length > 1) { a.pop(); s = JSON.stringify(a); }
  }
  function backup(why, ver) {
    const data = ls.get(KEY); if (!data) return false;
    let items = 0, filled = false;
    try { const j = JSON.parse(data); items = (j.items || []).length; filled = items > 0 || (j.docs || []).length > 0 || !!(j.hh && j.hh.A && j.hh.A.nom) || !!j.forms; } catch (e) { return false; }
    if (!filled) return false;                                    // leere Stände nicht sichern
    const a = list(); if (a[0] && a[0].data === data) return false; // seit der letzten Sicherung unverändert
    a.unshift({ at: new Date().toISOString(), why: why || '', ver: ver || V.v, items, data }); store(a); return true;
  }
  function restore(i) { const b = list()[i]; if (!b) return null; let raw; try { raw = JSON.parse(b.data); } catch (e) { return null; } backup('vor dem Wiederherstellen'); return raw; }

  // ---------- Versionswechsel beim Start: erst sichern, dann darf der neue Code an die Daten ----------
  const last = ls.get(VKEY); let updated = false;
  if (last && last !== V.v) { backup('vor dem Update', last); updated = true; }
  if (last !== V.v) ls.set(VKEY, V.v);

  // ---------- Neue Version auf dem Server? ----------
  let pending = null, lastAct = Date.now(), timer = null, lastCheck = 0;
  ['keydown', 'pointerdown', 'input', 'dragover'].forEach((ev) => document.addEventListener(ev, () => { lastAct = Date.now(); }, true));
  async function check(manual) {
    lastCheck = Date.now();
    try {
      const r = await fetch('version.json?ts=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return false;
      const j = await r.json(); if (j && j.v && j.v !== V.v) { pending = j; apply(!!manual); return true; }
    } catch (e) { /* offline oder Server startet gerade neu – später wieder */ }
    return false;
  }
  function safe() {
    if (window.APP && window.APP.busy && window.APP.busy()) return false;            // ein Dokument wird gerade ausgelesen
    const dlg = document.getElementById('dlg'); if (dlg && !dlg.hidden) return false;   // Speichern-Dialog offen
    const ae = document.activeElement; const editing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && ae.type !== 'file';
    const idle = Date.now() - lastAct;
    return editing ? idle > 20000 : idle > 1500;                                       // nicht mitten im Tippen neu laden
  }
  function reload() {
    try { const ae = document.activeElement; if (ae && ae.blur) ae.blur(); } catch (e) { /* */ }   // offene Eingabe übernehmen
    try { if (window.APP && window.APP.persist) window.APP.persist(); } catch (e) { /* */ }
    location.reload();
  }
  function apply(now) {
    if (!pending) return;
    if (now || safe()) { reload(); return; }
    bar(); clearTimeout(timer); timer = setTimeout(() => apply(false), 2000);
  }
  function bar() {
    if (document.getElementById('updBar')) return;
    const d = document.createElement('div'); d.id = 'updBar';
    d.innerHTML = '<span>Neue Programmversion ist da – sie wird geladen, sobald du fertig bist. Deine Angaben bleiben erhalten.</span><button type="button">Jetzt aktualisieren</button>';
    d.querySelector('button').addEventListener('click', reload); document.body.appendChild(d);
  }
  function toast(text) { const d = document.createElement('div'); d.id = 'updToast'; d.textContent = text; document.body.appendChild(d); setTimeout(() => d.remove(), 9000); }
  function start() {
    const tag = document.getElementById('verTag'); if (tag) tag.textContent = ' · Version ' + V.v;
    if (updated) toast('Programm aktualisiert (Version ' + V.v + '). Deine Angaben sind unverändert.');
    setInterval(() => { if (document.visibilityState === 'visible') check(); }, POLL);
    const soon = () => { if (document.visibilityState === 'visible' && Date.now() - lastCheck > 5000) check(); };
    document.addEventListener('visibilitychange', soon); window.addEventListener('focus', soon);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.Updater = { version: V, backups: () => list().map((b) => ({ at: b.at, why: b.why, ver: b.ver, items: b.items })), backup, restore, check };
})();
