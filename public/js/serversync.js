/* Server-Speicher: Stand und Belegdateien liegen zusätzlich geschützt auf dem eigenen Server (/api/…, Schlüssel nötig).
   - Jeder Stand wird hochgeladen; einen neueren Stand vom Server (z. B. von Claude geändert oder von einem anderen Gerät) übernimmt das Programm.
   - Eingang (/api/inbox): Belege (PDF, Bilder) liest das Programm wie hineingezogene Dateien; „*.claude.json“ sind Korrekturen ({ note, ops }).
   Der Schlüssel liegt nur in diesem Browser (localStorage) und auf dem Server (Umgebungsvariable APP_TOKEN). */
(function () {
  'use strict';
  const KEY = 'lux-steuer-server';
  let token = ''; try { token = localStorage.getItem(KEY) || ''; } catch (e) { token = ''; }
  let rev = 0, sentText = '', timer = null, pushing = false, again = false, poller = null, pulling = false, inboxBusy = false, state = token ? 'connecting' : 'off', lastError = '';
  const app = () => window.APP;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const api = (p, opt) => fetch('api/' + p, Object.assign({ cache: 'no-store' }, opt || {}, { headers: Object.assign({ Authorization: 'Bearer ' + token }, (opt && opt.headers) || {}) }));
  const redraw = () => { const a = app(); if (a && a.render) a.render(); };
  const typing = () => { const el = document.activeElement; return !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'file' && el.type !== 'checkbox' && el.id !== 'srvKey'; };
  const snapshot = () => JSON.stringify(app().state());

  function status() { return { state, error: lastError, rev }; }
  function fail(msg) { state = 'error'; lastError = msg; redraw(); }

  async function push() {
    if (!token || state === 'off' || !app()) return;
    if (pushing) { again = true; return; }
    pushing = true;
    try {
      const text = snapshot(); if (text === sentText) return;
      const r = await api('state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: `{"baseRev":${rev},"by":"programm","state":${text}}` });
      if (r.status === 409) { pushing = false; await pull(true); return; }
      if (r.status === 401) return fail('Der Schlüssel stimmt nicht.');
      if (!r.ok) return fail('Server antwortet nicht richtig (' + r.status + ').');
      rev = (await r.json()).rev; sentText = text; if (state !== 'on') { state = 'on'; lastError = ''; redraw(); }
    } catch (e) { state = 'offline'; } finally { pushing = false; }
    if (again) { again = false; push(); }
  }
  // Neuer Stand auf dem Server → übernehmen (vorher sichern). Beim Verbinden gewinnt der neuere Stand.
  async function pull(force) {
    if (!token || pulling || !app()) return; if (!force && (pushing || (app().busy && app().busy()) || typing())) return;
    pulling = true;
    try {
      const r = await api('state' + (rev && !force ? '?rev=' + rev : ''));
      if (r.status === 204) { if (state !== 'on') { state = 'on'; redraw(); } return; }
      if (r.status === 401) return fail('Der Schlüssel stimmt nicht.');
      if (r.status === 404) { state = 'on'; lastError = ''; pulling = false; await push(); redraw(); return; }
      if (!r.ok) return fail('Server antwortet nicht richtig (' + r.status + ').');
      const j = await r.json(); if (!j.state) { rev = 0; state = 'on'; lastError = ''; pulling = false; await push(); redraw(); return; } const srv = j.state; const cur = app().state();
      const note = srv._hinweis; delete srv._hinweis; const srvText = JSON.stringify(srv);
      if (srvText === snapshot()) { rev = j.rev; sentText = srvText; state = 'on'; return; }
      // beim ersten Abgleich: eigener Stand jünger und nicht von Claude geändert → eigenen hochladen
      if (state !== 'on' && !note && j.by !== 'claude' && String(cur.updated || '') > String(srv.updated || '')) { rev = j.rev; state = 'on'; pulling = false; await push(); redraw(); return; }
      if (window.Updater) window.Updater.backup('vor Übernahme vom Server');
      rev = j.rev; sentText = srvText; state = 'on'; lastError = '';
      app().setState(srv);
      app().flash(note ? '<b>Von Claude eingetragen:</b> ' + esc(note) + ' <small>(Stand vorher gesichert: ⚙ Einstellungen → Deine Daten)</small>' : 'Neuerer Stand vom Server übernommen.', 'info');
    } catch (e) { if (state === 'connecting') state = 'offline'; } finally { pulling = false; }
  }
  // Eingang: Belege und Korrekturen, die Claude abgelegt hat – je Datei einmal, danach auf dem Server gelöscht
  async function inbox() {
    if (!token || state !== 'on' || inboxBusy || !app() || (app().busy && app().busy()) || typing()) return;
    inboxBusy = true;
    try {
      const r = await api('inbox'); if (!r.ok) return; const list = await r.json(); if (!Array.isArray(list) || !list.length) return;
      const docs = [];
      for (const x of list) {
        const g = await api('inbox/' + encodeURIComponent(x.id)); if (!g.ok) continue; const blob = await g.blob();
        const name = x.id.replace(/^\d{10,}-/, '');
        if (/\.claude\.json$/i.test(name)) { let body = null; try { body = JSON.parse(await blob.text()); } catch (e) { body = null; } if (body) app().applyOps(body, name); }
        else if (/\.(pdf|jpe?g|png|webp)$/i.test(name)) docs.push(new File([blob], name, { type: /\.pdf$/i.test(name) ? 'application/pdf' : /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg' }));
        await api('inbox/' + encodeURIComponent(x.id), { method: 'DELETE' });
      }
      if (docs.length) { app().flash(`Von Claude: ${docs.length === 1 ? 'ein Beleg wird' : docs.length + ' Belege werden'} gelesen – ${docs.map((f) => esc(f.name)).join(', ')}`, 'info'); await app().ingest(docs); }
    } catch (e) { /* nächster Versuch */ } finally { inboxBusy = false; }
  }
  function start() { clearInterval(poller); poller = setInterval(() => { if (document.visibilityState === 'hidden') return; pull(false).then(inbox); }, 6000); }
  function changed() { if (!token || state === 'off') return; clearTimeout(timer); timer = setTimeout(push, 1200); }
  async function connect(t) {
    token = String(t || '').trim(); if (!token) return false; state = 'connecting'; lastError = '';
    try { const r = await api('ping'); if (r.status === 401) { fail('Der Schlüssel stimmt nicht.'); return false; } if (!r.ok) { fail('Server-Speicher ist nicht erreichbar (' + r.status + ').'); return false; } } catch (e) { fail('Keine Verbindung zum Server.'); return false; }
    try { localStorage.setItem(KEY, token); } catch (e) { /* */ }
    await pull(true); await inbox(); start(); redraw(); return true;
  }
  function disconnect() { clearInterval(poller); token = ''; state = 'off'; rev = 0; sentText = ''; try { localStorage.removeItem(KEY); } catch (e) { /* */ } redraw(); }
  // Belegdatei zusätzlich auf dem Server ablegen (für andere Geräte und damit Claude sie lesen kann)
  function putFile(id, file) { if (!token || state === 'off' || !file || file.size > 40e6 || !/^[A-Za-z0-9_-]+$/.test(id)) return; api('files/' + id, { method: 'PUT', body: file }).catch(() => {}); }
  async function getFile(id, name, type) { if (!token || !/^[A-Za-z0-9_-]+$/.test(id)) return null; try { const r = await api('files/' + id); if (!r.ok) return null; return new File([await r.blob()], name || 'Datei', { type: type || '' }); } catch (e) { return null; } }

  window.ServerSync = { status, connect, disconnect, changed, pull, inbox, putFile, getFile, hasKey: () => !!token };
  const go = () => setTimeout(() => { if (token) connect(token); }, 400);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
