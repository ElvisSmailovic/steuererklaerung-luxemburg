/* Projektdatei auf dem eigenen PC.
   Der Nutzer wählt einmal eine JSON-Datei (z. B. auf dem Desktop). Das Programm schreibt jeden Stand dorthin und
   übernimmt Änderungen, die jemand anderes in diese Datei schreibt – z. B. Claude über die Claude-Desktop-App.
   Die Daten bleiben auf dem Rechner des Nutzers; der Server sieht sie nie.
   Ein optionales Feld "_hinweis" in der Datei wird nach der Übernahme als Hinweis angezeigt und dann entfernt. */
(function () {
  'use strict';
  const supported = typeof window.showSaveFilePicker === 'function' && typeof indexedDB !== 'undefined';
  const DB = 'lux-steuer-sync', STORE = 'h', KEY = 'projekt', POLL = 2500;
  let handle = null, perm = 'none', lastMod = 0, lastText = '', writeTimer = null, writing = false, again = false, poller = null, checking = false, dirty = false;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const app = () => window.APP;
  const asText = (s) => JSON.stringify(s, null, 1);

  function idb() { return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function keep(h) { try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); if (h) tx.objectStore(STORE).put(h, KEY); else tx.objectStore(STORE).delete(KEY); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { /* ohne IndexedDB nur für diese Sitzung */ } }
  async function stored() { try { const db = await idb(); return await new Promise((res) => { const tx = db.transaction(STORE, 'readonly'); const g = tx.objectStore(STORE).get(KEY); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); }); } catch (e) { return null; } }
  async function permOf(h, ask) { if (!h) return 'none'; const o = { mode: 'readwrite' }; try { if (ask && h.requestPermission) return await h.requestPermission(o); if (h.queryPermission) return await h.queryPermission(o); return 'granted'; } catch (e) { return 'prompt'; } }

  function status() { return { supported, state: !supported ? 'unsupported' : !handle ? 'off' : perm === 'granted' ? 'on' : 'needs', name: handle ? handle.name : '' }; }
  function redraw() { const a = app(); if (a && a.render) a.render(); }

  async function readFile() { const f = await handle.getFile(); return { mod: f.lastModified, size: f.size, text: await f.text() }; }
  async function writeNow() {
    if (!handle || perm !== 'granted' || !app()) return;
    if (writing) { again = true; return; }
    writing = true;
    try {
      // Hat jemand anderes die Datei seit dem letzten Schreiben geändert? Dann zuerst übernehmen statt überschreiben.
      const f = await handle.getFile();
      if (lastMod && f.lastModified !== lastMod) { const t = await f.text(); if (t !== lastText && t.trim()) { writing = false; await check(true); return; } }
      const text = asText(app().state());
      if (text !== lastText) { const w = await handle.createWritable(); await w.write(text); await w.close(); lastText = text; }
      lastMod = (await handle.getFile()).lastModified; dirty = false;
    } catch (e) {
      if (e && e.name === 'NotAllowedError') { perm = 'prompt'; redraw(); }
    } finally { writing = false; }
    if (again) { again = false; writeNow(); }
  }
  // Wird bei jeder Änderung im Programm aufgerufen (APP.touch / APP.persist)
  function changed() { if (!handle || perm !== 'granted') return; dirty = true; clearTimeout(writeTimer); writeTimer = setTimeout(writeNow, 800); }

  function typing() { const el = document.activeElement; return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'file' && el.type !== 'checkbox' && !el.closest('#forms'); }
  async function check(force) {
    if (!handle || perm !== 'granted' || checking || !app()) return;
    if (!force && (writing || (app().busy && app().busy()) || typing())) return;
    checking = true;
    try {
      const f = await handle.getFile();
      if (f.lastModified === lastMod && !force) return;
      const t = await f.text();
      if (!t.trim() || t === lastText) { lastMod = f.lastModified; return; }
      let j = null; try { j = JSON.parse(t); } catch (e) { j = null; }
      if (!j || !j.v || !Array.isArray(j.items)) { lastMod = f.lastModified; app().flash('Die Projektdatei „' + esc(handle.name) + '“ enthält gerade keinen gültigen Stand und wurde nicht übernommen. Beim nächsten Speichern wird sie wieder richtig geschrieben.', 'warn'); return; }
      const cur = app().state();
      if (t === asText(cur)) { lastMod = f.lastModified; lastText = t; return; }
      // Eigene, noch nicht geschriebene Änderung (oder Stand beim Start) ist jünger als die Datei: die eigene gewinnt
      if ((dirty || !lastMod) && cur.updated && String(cur.updated) > String(j.updated || '')) { lastMod = f.lastModified; lastText = t; writing = false; checking = false; await writeNow(); return; }
      const note = j._hinweis; delete j._hinweis;
      if (window.Updater) window.Updater.backup('vor Übernahme aus der Projektdatei');
      lastMod = f.lastModified; lastText = t; dirty = false; clearTimeout(writeTimer);
      app().setState(j);
      app().flash(note ? '<b>In der Projektdatei geändert:</b> ' + esc(note) : 'Änderungen aus der Projektdatei „' + esc(handle.name) + '“ übernommen.', 'info');
    } catch (e) {
      if (e && e.name === 'NotAllowedError') { perm = 'prompt'; redraw(); }
      else if (e && e.name === 'NotFoundError') { app().flash('Die Projektdatei „' + esc(handle.name) + '“ ist nicht mehr da (verschoben oder gelöscht). Bitte neu verbinden.', 'warn'); await disconnect(true); }
    } finally { checking = false; }
  }
  function startPolling() { clearInterval(poller); poller = setInterval(() => { if (document.visibilityState !== 'hidden') check(false); }, POLL); }

  // Datei übernehmen: neuerer Stand gewinnt (Datei oder Programm)
  async function adopt(h) {
    handle = h; perm = await permOf(h, false); if (perm !== 'granted') perm = await permOf(h, true);
    if (perm !== 'granted') { redraw(); return false; }
    await keep(h);
    const r = await readFile(); let j = null; try { j = r.text.trim() ? JSON.parse(r.text) : null; } catch (e) { j = null; }
    const cur = app().state();
    const empty = !(cur.items && cur.items.length) && !(cur.docs && cur.docs.length) && !(cur.hh && cur.hh.A && cur.hh.A.nom);
    if (j && j.v && Array.isArray(j.items) && (empty || String(j.updated || '') > String(cur.updated || ''))) {
      const note = j._hinweis; delete j._hinweis;
      if (window.Updater) window.Updater.backup('vor Übernahme aus der Projektdatei');
      lastMod = r.mod; lastText = r.text; app().setState(j);
      app().flash('Projektdatei „' + esc(h.name) + '“ verbunden – der Stand aus der Datei war neuer und wurde übernommen.' + (note ? ' ' + esc(note) : ''), 'info');
    } else {
      lastMod = r.mod; lastText = r.text; await writeNow();
      app().flash('Projektdatei „' + esc(h.name) + '“ verbunden. Jeder Stand wird jetzt auch dort gespeichert, und Änderungen in der Datei übernimmt das Programm von selbst.', 'info');
    }
    startPolling(); return true;
  }
  async function connect() {
    if (!supported) return false;
    let h;
    try { h = await window.showSaveFilePicker({ id: 'steuer2025', suggestedName: 'Steuererklaerung2025_Projekt.json', startIn: 'desktop', types: [{ description: 'Projektdatei', accept: { 'application/json': ['.json'] } }] }); }
    catch (e) { return false; }
    return adopt(h);
  }
  async function reconnect() { if (!handle) return connect(); perm = await permOf(handle, true); if (perm === 'granted') { await check(true); if (dirty) writeNow(); startPolling(); } redraw(); return perm === 'granted'; }
  async function disconnect(quiet) { clearInterval(poller); clearTimeout(writeTimer); handle = null; perm = 'none'; lastMod = 0; lastText = ''; await keep(null); if (!quiet) redraw(); }

  async function init() {
    if (!supported) return;
    const h = await stored(); if (!h) return;
    handle = h; perm = await permOf(h, false);
    if (perm === 'granted') { await check(true); startPolling(); }
    redraw();
  }
  /* ---------- Claude-Eingang: ein Ordner auf dem PC, den der Nutzer einmal freigibt ----------
     Im Unterordner „Claude-Eingang“ abgelegte Belege (PDF, Bilder) liest das Programm wie hineingezogene Dateien.
     Dateien „*.claude.json“ enthalten Änderungen ({ note, ops: [{ item, set, del }] }), die Claude auf Wunsch des Nutzers vorbereitet.
     Jede Datei wird genau einmal verarbeitet (gemerkt mit Name, Größe, Änderungszeit); vorher wird gesichert. Nichts geht über den Server. */
  const dirOk = supported && typeof window.showDirectoryPicker === 'function';
  let inbox = null, iperm = 'none', ipoll = null, ibusy = false;
  const IN = 'Claude-Eingang';
  function inboxStatus() { return { supported: dirOk, state: !dirOk ? 'unsupported' : !inbox ? 'off' : iperm === 'granted' ? 'on' : 'needs', name: inbox ? inbox.name + '\\' + IN : '' }; }
  async function storeInbox(h) { try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); if (h) tx.objectStore(STORE).put(h, 'inbox'); else tx.objectStore(STORE).delete('inbox'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { /* nur für diese Sitzung */ } }
  async function storedInbox() { try { const db = await idb(); return await new Promise((res) => { const tx = db.transaction(STORE, 'readonly'); const g = tx.objectStore(STORE).get('inbox'); g.onsuccess = () => res(g.result || null); g.onerror = () => res(null); }); } catch (e) { return null; } }
  async function inboxCheck() {
    if (!inbox || iperm !== 'granted' || ibusy || !app()) return; if (app().busy && app().busy()) return;
    ibusy = true;
    try {
      const dir = await inbox.getDirectoryHandle(IN, { create: true }); const done = app().state().inboxDone || {}; const docs = [], ops = [];
      for await (const [name, h] of dir.entries()) { if (!h || h.kind !== 'file' || /^~|^\./.test(name)) continue; const f = await h.getFile(); const key = name + '|' + f.size + '|' + f.lastModified; if (done[key]) continue;
        if (/\.claude\.json$/i.test(name)) ops.push({ key, f }); else if (/\.(pdf|jpe?g|png|webp|heic)$/i.test(name)) docs.push({ key, f }); }
      if (!docs.length && !ops.length) return;
      const mark = (k) => { const st = app().state(); st.inboxDone = Object.assign({}, st.inboxDone, { [k]: new Date().toISOString() }); };
      docs.concat(ops).forEach((x) => mark(x.key)); app().touch();
      for (const x of ops) { let body = null; try { body = JSON.parse(await x.f.text()); } catch (e) { body = null; } if (body) app().applyOps(body, x.f.name); else app().flash('„' + esc(x.f.name) + '“ im Claude-Eingang ist keine gültige Änderungsdatei.', 'warn'); }
      if (docs.length) { app().flash(`Claude-Eingang: ${docs.length === 1 ? 'ein Beleg wird' : docs.length + ' Belege werden'} gelesen – ${docs.map((x) => esc(x.f.name)).join(', ')}`, 'info'); await app().ingest(docs.map((x) => x.f)); }
    } catch (e) { if (e && e.name === 'NotAllowedError') { iperm = 'prompt'; redraw(); } }
    finally { ibusy = false; }
  }
  function startInbox() { clearInterval(ipoll); ipoll = setInterval(() => { if (document.visibilityState !== 'hidden') inboxCheck(); }, 4000); inboxCheck(); }
  async function attachInbox(h) { inbox = h; iperm = await permOf(h, false); if (iperm !== 'granted') iperm = await permOf(h, true); if (iperm !== 'granted') { redraw(); return false; } await storeInbox(h); try { await h.getDirectoryHandle(IN, { create: true }); } catch (e) { /* */ } startInbox(); redraw(); return true; }
  async function connectInbox() { if (!dirOk) return false; let h; try { h = await window.showDirectoryPicker({ id: 'steuer-claude', mode: 'readwrite', startIn: 'desktop' }); } catch (e) { return false; } const ok = await attachInbox(h); if (ok && app()) app().flash(`Ordner verbunden: <b>${esc(h.name)}\\${IN}</b>. Was Claude dort ablegt, liest das Programm von selbst.`, 'info'); return ok; }
  async function reconnectInbox() { if (!inbox) return connectInbox(); iperm = await permOf(inbox, true); if (iperm === 'granted') startInbox(); redraw(); return iperm === 'granted'; }
  async function disconnectInbox() { clearInterval(ipoll); inbox = null; iperm = 'none'; await storeInbox(null); redraw(); }
  async function initInbox() { if (!dirOk) return; const h = await storedInbox(); if (!h) return; inbox = h; iperm = await permOf(h, false); if (iperm === 'granted') startInbox(); redraw(); }
  window.FileSync = { supported, status, connect, reconnect, disconnect, changed, check, attach: adopt, flush: writeNow, inbox: { status: inboxStatus, connect: connectInbox, reconnect: reconnectInbox, disconnect: disconnectInbox, attach: attachInbox, check: inboxCheck } };
  const go = () => setTimeout(() => { init(); initInbox(); }, 300);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
