/* Formular-Nachbau (rechts) – folgt dem Schritt des Assistenten (links) */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (v) => (v === null || v === undefined || isNaN(v)) ? '–' : new Intl.NumberFormat('de-LU', { maximumFractionDigits: 0 }).format(v) + ' €';
  const { FormInstance } = window.FormKit;
  const A = window.ASSETS;
  const LABELS100 = ['1 · Personalien', '2 · Kinder', '3 · Zivilstand / Ansässige', '4 · Nichtansässige', '5 · Gewerbe / Landwirtschaft', '6 · Freier Beruf', '7 · Nichtselbständige Arbeit', '8 · Pensionen / Renten', '9 · Kapitalvermögen', '10 · Vermietung', '11 · Sonstige Einkünfte', '12 · Außerordentliche Einkünfte', '13 · Sonderausgaben', '14 · Versicherungen / Kredite', '15 · Vorsorge / Bausparen', '16 · Pflichtbeiträge / Spenden', '17 · Außergewöhnliche Belastungen', '18 · Diverse Anträge', '19 · Steuerabzüge / DAC6', '20 · Einkommen & Unterschrift'];
  const LABELS190 = ['1 · Objekt & Eigentümer', '2 · Anschaffung & Mieten', '3 · Werbungskosten & AfA', '4 · Zinsen & Ergebnis'];
  const V = { tab: '100', decl: null, pw: 980, showAll: false, lastStep: -1 };
  let view100, calc100, view190, calc190, rendered190 = false;
  /* Lesestelle je Reiter: Beim Wechsel zwischen Vordruck 100 und Anlage steht man danach wieder dort, wo man war. BACK = Feld, von dem aus die Anlage geöffnet wurde (Knopf „Zurück zu Feld …“) */
  const POS = {}; let BACK = null;
  function goTab(key, target) { const box = $('#forms'); POS[V.tab] = box.scrollTop; V.tab = key; showTab(); const place = () => { const el = target ? target() : null; if (el) el.scrollIntoView({ block: 'center' }); else box.scrollTop = POS[V.tab] || 0; }; place(); requestAnimationFrame(place); }      /* target: Feld, das statt der gemerkten Stelle gezeigt werden soll */
  function goBack() { if (!BACK) return; const b = BACK; BACK = null; if (window.APP.closeSource) window.APP.closeSource(); goTab('100'); const fi = view100.def.fields.findIndex((x) => x.n === b.field); const el = fi >= 0 ? document.querySelector('#f100 [data-fi="' + fi + '"]') : null; if (el) { el.classList.add('fjump'); setTimeout(() => el.classList.remove('fjump'), 2500); } bar(); }

  function showTip(text, anchor, extraHtml) {
    const t = $('#ftip'); t.innerHTML = '<button class="tipx" data-tipclose="1" title="Schließen" aria-label="Schließen">×</button>' + esc(text) + (extraHtml || ''); t.hidden = false;
    const r = anchor.getBoundingClientRect(); t.style.top = Math.min(window.innerHeight - 90, r.bottom + 6) + 'px'; t.style.left = Math.max(8, Math.min(window.innerWidth - 330, r.left)) + 'px';
  }
  function hideTip() { const t = $('#ftip'); if (t) t.hidden = true; }
  function msg(t) { const el = $('#fbMsg'); el.textContent = t; el.hidden = false; clearTimeout(msg.t); msg.t = setTimeout(() => (el.hidden = true), 6000); }
  function stores() { const S = window.APP.state(); S.forms = S.forms || {}; S.annex = S.annex || {}; S.annexExtra = S.annexExtra || []; return S; }
  function blankStore() { return { v: {}, manual: {}, auto: {} }; }
  function annexList() {
    const S = stores(); const out = [];
    const E2 = window.APP.eff ? window.APP.eff() : S; E2.items.filter((i) => i.type === 'rental' && !i.disabled).forEach((it) => { S.annex[it.id] = S.annex[it.id] || blankStore(); out.push({ key: 'r:' + it.id, label: 'Anlage 190/210 – ' + (it.data?.adresse || 'Mietobjekt'), store: S.annex[it.id], item: it }); });
    /* Eine leere Zusatz-Anlage (Reiter „+ Anlage 190/210“ angeklickt, nichts eingetragen) verschwindet von selbst, sobald ihr Reiter nicht mehr offen ist */
    { const has = (x) => Object.values((x.store && x.store.v) || {}).some((v) => v !== '' && v !== null && v !== undefined && v !== false); const n0 = S.annexExtra.length; S.annexExtra = S.annexExtra.filter((x) => V.tab === 'x:' + x.id || has(x)); if (S.annexExtra.length !== n0 && window.APP.persist) window.APP.persist(); }
    S.annexExtra.forEach((x) => { x.store = x.store || blankStore(); out.push({ key: 'x:' + x.id, label: 'Anlage 190/210 – ' + (x.label || 'eigene'), store: x.store, extra: x }); });
    return out;
  }
  // ---------- Assistent → Formular ----------
  let syncT = null;
  window.FormSync = function () { clearTimeout(syncT); syncT = setTimeout(syncNow, 200); };
  function syncNow() {
    if (!calc100) return;
    const S = stores(); const r = window.APP.compute(); const scs = Object.keys(r.out);
    const bf = calc100.byName.get('T.Bureaux_d_imposition'); const bq = String(S.hh.bureau || '').toLowerCase().replace(/bureau d.imposition|steuerbüro|\s+/g, '');
    scs.forEach((sc) => { S.forms[sc] = S.forms[sc] || blankStore(); calc100.setStore(S.forms[sc]); const cases = Object.assign({}, r.out[sc].cases); if (bf && bq) { const o = (bf.opt || []).find((x) => x.toLowerCase().replace(/bureau d.imposition|\s+/g, '').includes(bq)); if (o) cases['T.Bureaux_d_imposition'] = o; } calc100.applyAuto(cases); });
    if (!V.decl || !scs.includes(V.decl)) V.decl = scs[0];
    if (view100.store !== S.forms[V.decl]) view100.setStore(S.forms[V.decl]); else { view100.recalc(); view100.refresh(); }
    const ax = annexList();
    ax.forEach((a) => { if (!a.item) return; calc190.setStore(a.store); calc190.applyAuto(window.TaxEngine.cases190(a.item, S, window.TaxEngine.rental(a.item))); });
    if (V.tab !== '100') { const a = ax.find((x) => x.key === V.tab); if (!a) { V.tab = '100'; showTab(); } else if (view190.store !== a.store) view190.setStore(a.store); else { view190.recalc(); view190.refresh(); } }
    window.APP.persist(); bar();
  }
  // ---------- Seiten passend zum Schritt ----------
  function stepPages() { const st = window.WIZ.current(); return st.pages === 'all' || V.showAll ? null : st.pages; }
  function applyPageFilter() {
    const pages = stepPages();
    document.querySelectorAll('#f100 .fpage').forEach((el, i) => el.classList.toggle('off', !!pages && !pages.includes(i + 1)));
    document.querySelectorAll('#f190 .fpage').forEach((el) => el.classList.remove('off'));
  }
  window.WIZ_onChange = function () {
    if (!view100) return;
    const idx = window.WIZ.index();
    if (idx !== V.lastStep) {
      V.lastStep = idx; V.showAll = false; const st = window.WIZ.current(); BACK = null; Object.keys(POS).forEach((k) => delete POS[k]);
      const ax = annexList();
      if (st.annex && ax.length) V.tab = ax[0].key; else if (V.tab !== '100') V.tab = '100';
      showTab(); applyPageFilter();
      const first = document.querySelector(V.tab === '100' ? '#f100 .fpage:not(.off)' : '#f190 .fpage');
      $('#forms').scrollTop = 0; if (first) first.scrollIntoView({ block: 'start' });
    }
    bar();
  };
  // ---------- Formular-Kontrollwert ----------
  function formEstimate() {
    const r = window.APP.compute(); const res = r.out[V.decl]; if (!res) return null; const s = res.summary; const v = view100.store.v; const n = (k) => +window.FormKit.parseNum(v[k]) || 0;
    const ri = n('T.2038'); if (ri <= 0 && !s.ria) return null;
    /* Formular unverändert und gleiches Einkommen wie in der Berechnung: dieselben Zahlen wie links zeigen. Die Nachrechnung unten kennt die Grenze der Anrechnung ausländischer Quellensteuer nicht (Feld 1907 enthält den vollen Betrag) und wich deshalb ab. */
    if (!view100.manualList().length && Math.abs(ri - s.revImp) <= 1 && typeof s.taxTotal === 'number') return { tax: s.taxTotal, solde: typeof s.soldeInklCadep === 'number' ? s.soldeInklCadep : s.solde + (s.cadep || 0), ri, cls: s.cls, diff: false };
    const T = window.TaxEngine.impot(Math.max(0, ri - s.abat), s.cls, s.exemptTotal);
    const ded = n('N.1901') + n('N.1902') + n('N.1903') + n('N.1904') + n('N.1905') + n('N.1906') + n('N.1907') + n('N.1908');
    const solde = T.total - s.credDue + s.credPaid - ded - s.avances + s.cadep;
    return { tax: T.total, solde, ri, cls: s.cls, diff: window.APP.state().items.length > 0 && Math.abs(ri - s.revImp) > 1 };
  }
  let barHold = false, barLate = false;
  function bar() {
    const r = window.APP.compute(); const scs = Object.keys(r.out); const ax = annexList(); const st = window.WIZ.current();
    const tabsHtml = `<button class="ftab ${V.tab === '100' ? 'on' : ''}" data-ftab="100">Vordruck 100</button>${ax.map((a) => `<button class="ftab ${V.tab === a.key ? 'on' : ''}" data-ftab="${esc(a.key)}">${esc(a.label)}</button>`).join('')}${st.annex ? '<button class="ftab add" data-ftab="new" title="Leere Anlage 190/210 hinzufügen">+ Anlage 190/210</button>' : ''}`;
    const declSel = scs.length > 1 ? `<label class="fb-l">Erklärung <select id="fbDecl">${scs.map((k) => `<option value="${k}" ${V.decl === k ? 'selected' : ''}>${esc(window.APP.nameOf(k))}</option>`).join('')}</select></label>` : '';
    const pages = stepPages(); const curA = V.tab !== '100' ? ax.find((x) => x.key === V.tab) : null; const rentNet = curA && curA.item ? window.TaxEngine.rental(curA.item).net : null;
    const est = V.tab === '100' ? formEstimate() : null; const man = (V.tab === '100' ? view100 : view190).manualList().length;
    const pinfo = V.tab === '100' ? (pages ? `<span class="fb-pages">Seiten für diesen Schritt: <b>${pages.join(', ')}</b></span><button class="btn sm ghost" id="fbAll">Alle 20 Seiten zeigen</button>` : (st.pages === 'all' ? '<span class="fb-pages">Alle Seiten</span>' : '<button class="btn sm ghost" id="fbStep">Nur Seiten dieses Schritts</button>')) : '';
    const barHtml = `${BACK && V.tab !== '100' ? `<button class="btn sm primary" id="fbBack" title="Zurück in den Vordruck 100, an dieselbe Stelle">← Zurück zu Feld ${esc(BACK.field.replace(/^[A-Z]\.0*/, ''))}</button>` : ''}${declSel}${pinfo}
      <div class="fb-est">${curA ? (rentNet !== null ? `<span>Ergebnis dieses Objekts: <b>${eur(rentNet)}</b> → Vordruck 100, Feld 1001/1002</span>` : '<span class="muted">Eigene Anlage – Ergebnis in Feld 1001 selbst eintragen</span>') : est ? `<span>Laut Formular (Kl. ${est.cls}): Steuer <b>${eur(est.tax)}</b> · ${est.solde < 0 ? 'Erstattung' : 'Nachzahlung'} <b class="${est.solde < 0 ? 'good' : 'bad'}">${eur(Math.abs(est.solde))}</b></span>${est.diff ? '<span class="pill warn" title="Das Einkommen in Feld 2038 weicht von der Berechnung aus den Belegen ab – manuelle Änderungen prüfen">weicht von Belegen ab</span>' : ''}` : '<span class="muted">Noch keine Beträge</span>'}</div>
      ${man ? `<button class="btn sm" id="fbReset" title="Alle von dir im Formular geänderten Felder wieder mit den Werten aus den Belegen füllen">${man} im Formular geändert · zurücksetzen</button>` : ''}
      <div class="fb-act"><button class="btn sm" id="fbZoomOut" title="Kleiner">−</button><button class="btn sm" id="fbZoomIn" title="Größer">+</button><button class="btn sm" id="fbView" title="Dieses Formular als ausgefülltes PDF in einem neuen Fenster zeigen">PDF öffnen</button><label class="btn sm ghost" for="fbOpen" title="Ein bereits ausgefülltes Vordruck-100- oder 190/210-PDF einlesen: seine Werte werden ins Formular übernommen">PDF einlesen</label><input type="file" id="fbOpen" accept="application/pdf,.pdf" hidden><button class="btn sm" id="fbPrint">Drucken</button><button class="btn sm primary" id="fbSave">PDF speichern</button>${curA && curA.extra ? '<button class="btn sm ghost" id="fbDelAnnex">Anlage entfernen</button>' : ''}</div>`;
      /* Nur neu zeichnen, wenn sich etwas geändert hat – und nie, während eine Maustaste auf der Leiste gedrückt ist: Sonst verschwindet der Knopf zwischen Drücken und Loslassen und der Klick geht verloren (so tat „PDF öffnen“ nichts, wenn vorher ein Formularfeld aktiv war). */
    if (barHold) { barLate = true; return; }
    if (tabsHtml !== bar.tabs) { $('#formtabs').innerHTML = tabsHtml; bar.tabs = tabsHtml; }
    if (barHtml !== bar.html) { $('#formbar').innerHTML = barHtml; bar.html = barHtml; }
  }
  function showTab() {
    const is100 = V.tab === '100'; $('#f100').hidden = !is100; $('#f190').hidden = is100;
    if (!is100) { const a = annexList().find((x) => x.key === V.tab); if (!a) { V.tab = '100'; return showTab(); } if (!rendered190) { view190.render($('#f190'), LABELS190); rendered190 = true; } view190.setStore(a.store); }
    applyPageFilter(); bar();
  }
  // ---------- PDF ----------
  const b64bytes = (b64) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  let blank100 = null, blank190 = null;
  async function loadBlank(k) { if (A[k]) return b64bytes(A[k]); const r = await fetch(A[k + 'Url'], { cache: 'no-cache' }); if (!r.ok) throw new Error('Leerer Vordruck konnte nicht geladen werden (' + r.status + ').'); return new Uint8Array(await r.arrayBuffer()); }
  let blank180 = null;
  async function blankBytes(kind) { if (kind === '180') { if (!blank180) { const r = await fetch('assets/180f-2025.pdf', { cache: 'no-cache' }); if (!r.ok) throw new Error('Leere Anlage 180 konnte nicht geladen werden (' + r.status + ').'); blank180 = new Uint8Array(await r.arrayBuffer()); } return blank180; } if (kind === '100') { blank100 = blank100 || await loadBlank('blank100'); return blank100; } blank190 = blank190 || await loadBlank('blank190'); return blank190; }
  function pdfFiles() {
    const S = stores(); const r = window.APP.compute(); const files = [];
    Object.keys(r.out).forEach((sc) => { const st = S.forms[sc]; if (!st) return; const nm = sc === 'B' ? S.hh.B : S.hh.A; files.push({ kind: '100', label: 'Vordruck 100' + (sc === 'AB' ? '' : ' – ' + window.APP.nameOf(sc)), name: `Vordruck100_2025_${(nm?.nom || st.v['A.0101'] || 'Erklaerung').replace(/[^\wÀ-ÿ-]+/g, '_')}${sc === 'B' ? '_' + (nm?.prenom || 'B') : ''}.pdf`, store: st }); });
    Object.keys(r.out).forEach((sc) => { const sheets = window.TaxEngine.cases180(window.APP.eff ? window.APP.eff() : S, sc); sheets.forEach((cs, i) => files.push({ kind: '180', label: 'Anlage 180 – Kapitalerträge je Staat' + (sheets.length > 1 ? ` (Blatt ${i + 1} von ${sheets.length})` : '') + (sc === 'AB' ? '' : ' – ' + window.APP.nameOf(sc)), name: `Anlage180_2025${sc === 'AB' ? '' : '_' + sc}${sheets.length > 1 ? '_Blatt' + (i + 1) : ''}.pdf`, cases: cs })); });
    /* Eine leere Zusatz-Anlage (Reiter „+ Anlage 190/210“ angeklickt, nichts eingetragen) gehört nicht in die Speicherliste */
    const filled = (st) => Object.values((st && st.v) || {}).some((x) => x !== '' && x !== null && x !== undefined && x !== false);
    annexList().filter((a) => !a.extra || filled(a.store)).forEach((a, i) => files.push({ kind: '190', label: a.label, name: `Anlage190-210_2025_${i + 1}_${(a.item?.data?.adresse || a.extra?.label || 'Objekt').replace(/[^\wÀ-ÿ-]+/g, '_')}.pdf`, store: a.store }));
    return files;
  }
  function valuesOf(store, kind) { const inst = kind === '100' ? calc100 : calc190; inst.setStore(store); return inst.values(); }
  async function buildPdf(f) {
    const vals = f.cases || valuesOf(f.store, f.kind);
    /* Aktennummer im Kopf der Seiten 2–20 (Feld F.1): Im amtlichen Vordruck 100 überträgt sie ein Skript aus Feld 0109, das nur in Acrobat läuft – hier von Hand übernehmen */
    if (f.kind === '100' && vals['F.0109'] && !vals['F.1']) vals['F.1'] = String(vals['F.0109']).replace(/\D/g, '').slice(0, 11);
    return window.PdfFill.fillPdf(window.PDFLib, (await blankBytes(f.kind)).slice(0), vals, f.kind === '180' ? { fontSize: 8 } : undefined);
  }
  /* „PDF öffnen“: das Formular des offenen Reiters als ausgefülltes PDF in einem neuen Fenster – zum Ansehen, ohne zu speichern.
     Das Fenster wird sofort beim Klick geöffnet (sonst blockiert es der Browser) und bekommt das PDF, sobald es erstellt ist. */
  async function viewPdf(btn) {
    const win = window.open('', '_blank'); const label = btn ? btn.textContent : '';
    try {
      if (win && win.document) { try { win.document.title = 'PDF wird erstellt …'; win.document.body.innerHTML = '<p style="font:16px system-ui;padding:24px">PDF wird erstellt …</p>'; } catch (e) { /* Fenster bleibt leer */ } }
      if (btn) btn.textContent = 'erstellt …'; syncNow(); const files = pdfFiles(); const a = V.tab === '100' ? null : annexList().find((x) => x.key === V.tab);
      const f = V.tab === '100' ? (files.find((x) => x.kind === '100' && x.store === stores().forms[V.decl]) || files.find((x) => x.kind === '100')) : files.find((x) => x.kind === '190' && a && x.store === a.store);
      if (!f) throw new Error('Für diesen Reiter gibt es kein Formular.');
      const res = await buildPdf(f); const blob = new Blob([res.bytes], { type: 'application/pdf' });
      if (win) { win.location.href = URL.createObjectURL(blob); } else { const ok = await window.APP.saveBlob(f.name, blob); msg(ok ? 'Das neue Fenster wurde blockiert – das PDF wurde stattdessen gespeichert: ' + f.name : 'Das PDF konnte nicht geöffnet werden.'); }
    } catch (e) { if (win) { try { win.close(); } catch (x) { /* schon zu */ } } msg('PDF konnte nicht erstellt werden: ' + (e.message || e)); }
    if (btn && btn.isConnected) btn.textContent = label || 'PDF öffnen';
  }
  async function savePdf(f, btn) {
    try {
      if (btn) btn.textContent = 'erstellt …';
      const res = await buildPdf(f);
      const ok = await window.APP.saveBlob(f.name, new Blob([res.bytes], { type: 'application/pdf' }));
      if (ok) { stores().savedPdf = new Date().toISOString(); window.APP.persist(); window.APP.render(); }
      if (btn) btn.textContent = ok ? `Gespeichert (${res.done.length} Felder)` : 'Abgebrochen';
    } catch (e) { if (btn) btn.textContent = 'Fehler: ' + (e.message || e); }
  }
  window.FormSave = function () {
    syncNow(); const files = pdfFiles(); const dlg = $('#dlg');
    dlg.innerHTML = `<div class="dlg-b"><h3>Ausgefüllte Formulare speichern</h3><p class="hint">Jedes Formular ist eine eigene PDF-Datei – so verlangt es die Steuerverwaltung. Danach öffnen und kontrollieren.</p><ul class="dlg-l">${files.map((f, i) => `<li><span>${esc(f.label)}<small>${esc(f.name)}</small></span><button class="btn sm primary" data-savei="${i}">Speichern</button></li>`).join('')}</ul>
      ${files.length > 1 ? '<button class="btn" data-saveall="1">Alle nacheinander speichern</button>' : ''}<div class="dlg-n"><b>Abgabe:</b> Den Anhang (Belege als ZIP) gibt es im Schritt „Abgeben“, die Anleitung für MyGuichet im Schritt „Einreichen“. Frist: 31.12.2026.</div><button class="btn ghost" data-closedlg="1">Schließen</button></div>`;
    dlg.hidden = false; dlg._files = files;
  };
  async function openPdf(file) {
    try {
      const doc = await window.PDFLib.PDFDocument.load(new Uint8Array(await file.arrayBuffer()), { ignoreEncryption: true });
      const vals = {}; doc.getForm().getFields().forEach((f) => { const n = f.getName(); try { let x; if (f instanceof window.PDFLib.PDFTextField) x = f.getText(); else if (f instanceof window.PDFLib.PDFCheckBox) x = f.isChecked(); else if (f instanceof window.PDFLib.PDFRadioGroup) x = f.getSelected(); else if (f instanceof window.PDFLib.PDFDropdown) x = (f.getSelected() || [])[0]; if (x !== undefined && x !== null && x !== false && String(x).trim() !== '' && !/^(Veranlagungsstelle|Bureau d.imposition)\s*:?\s*$/i.test(String(x).trim())) vals[n] = x; } catch (e) { /* */ } });
      const is190 = Object.keys(vals).some((k) => /^A\.p\d/.test(k)); const is100 = Object.keys(vals).some((k) => /^(A|N|F)\.0\d{3}/.test(k));
      if (!is190 && !is100) { msg('Kein ausfüllbarer ACD-Vordruck erkannt. Scans bitte links im passenden Schritt hochladen.'); return; }
      const inst = is190 ? calc190 : calc100; const store = blankStore();
      Object.entries(vals).forEach(([k, x]) => { const fd = inst.byName.get(k); if (!fd || (fd.ro && fd.calc)) return; store.v[k] = fd.fmt === 'num' && !fd.comb ? window.FormKit.parseNum(x) : x; store.manual[k] = true; });
      const S = stores();
      if (is190) { const id = Math.random().toString(36).slice(2, 9); S.annexExtra.push({ id, label: store.v['A.p1101'] || file.name, store }); V.tab = 'x:' + id; showTab(); }
      else { const cur = S.forms[V.decl]; Object.assign(cur.v, store.v); Object.assign(cur.manual, store.manual); view100.setStore(cur); V.tab = '100'; showTab(); }
      window.APP.persist(); msg(`${Object.keys(store.v).length} Felder aus „${file.name}“ übernommen (als eigene Werte markiert).`);
    } catch (e) { msg('PDF konnte nicht gelesen werden: ' + (e.message || e)); }
  }
  // ---------- Ereignisse ----------
  function onClick(e) {
    const t = e.target.closest('button, [data-ftab]'); if (!t) { if (!e.target.closest('#ftip')) hideTip(); return; }
    const d = t.dataset;
    if (d.tipclose) { hideTip(); return; }
    if (d.ftab) { if (d.ftab === 'new') { const S = stores(); const id = Math.random().toString(36).slice(2, 9); S.annexExtra.push({ id, label: 'Objekt ' + (S.annexExtra.length + 1), store: blankStore() }); V.tab = 'x:' + id; window.APP.persist(); } else { if (d.ftab === '100') BACK = null; goTab(d.ftab); return; } showTab(); return; }
    if (d.savei !== undefined) { savePdf($('#dlg')._files[+d.savei], t); return; }
    if (d.saveall) { (async () => { const bs = Array.from(document.querySelectorAll('[data-savei]')); for (const b of bs) { await savePdf($('#dlg')._files[+b.dataset.savei], b); await new Promise((r) => setTimeout(r, 700)); } })(); return; }
    if (d.closedlg) { $('#dlg').hidden = true; return; }
    if (d.resetfield) { const inst = V.tab === '100' ? view100 : view190; inst.resetField(d.resetfield); hideTip(); syncNow(); return; }
    switch (t.id) {
      case 'fbBack': goBack(); break;
      case 'fbSave': window.FormSave(); break;
      case 'fbView': viewPdf(t); break;
      case 'fbPrint': hideTip(); V.showAll = true; applyPageFilter(); setTimeout(() => { window.print(); V.showAll = false; applyPageFilter(); bar(); }, 50); break;
      case 'fbAll': V.showAll = true; applyPageFilter(); bar(); break;
      case 'fbStep': V.showAll = false; applyPageFilter(); bar(); break;
      case 'fbZoomIn': V.pw = Math.min(1600, V.pw + 150); document.documentElement.style.setProperty('--pw', V.pw + 'px'); break;
      case 'fbZoomOut': V.pw = Math.max(600, V.pw - 150); document.documentElement.style.setProperty('--pw', V.pw + 'px'); break;
      case 'fbReset': { const inst = V.tab === '100' ? view100 : view190; inst.manualList().forEach((k) => inst.resetField(k)); syncNow(); break; }
      case 'fbDelAnnex': { const S = stores(); S.annexExtra = S.annexExtra.filter((x) => 'x:' + x.id !== V.tab); V.tab = '100'; window.APP.persist(); showTab(); break; }
    }
  }
  function onChange(e) {
    if (e.target.id === 'fbDecl') { V.decl = e.target.value; syncNow(); }
    if (e.target.id === 'fbOpen' && e.target.files[0]) { openPdf(e.target.files[0]); e.target.value = ''; }
  }
  function onFocus(e) {
    const el = e.target.closest('.ff.fman'); if (!el) return; const inst = el.closest('#f100') ? view100 : view190; const f = inst.def.fields[+el.dataset.fi];
    showTip('Von dir im Formular geändert.', el, `<button class="btn sm" data-resetfield="${esc(f.n)}">↺ ${inst.store.auto[f.n] ? 'Wert aus Belegen' : 'Feld leeren'}</button>`);
  }
  function init() {
    /* Eingabe im Formular abgeschlossen: gehört das Feld 1:1 zu einer Angabe, wird der Wert dort übernommen (zählt in der Rechnung, steht links im Schritt); sonst bleibt es eine reine Formular-Eingabe */
    const done = (kind) => (n, v, el) => { if (!window.APP.formInput || (typeof v !== 'number' && typeof v !== 'string')) return; const inst = kind === '100' ? view100 : view190; const a = kind === '190' ? annexList().find((x) => x.key === V.tab) : null; if (kind === '190' && (!a || !a.item)) return;
      let r = null; try { r = window.APP.formInput(kind, n, v, a ? a.item.id : null); } catch (e) { r = null; }
      if (r) { inst.resetField(n); syncNow(); bar(); if (el && el.isConnected) showTip('Übernommen: ' + r.label, el); } else if (typeof v === 'number' && el && el.isConnected) showTip('Nur im Formular geändert – die Rechnung links ändert sich dadurch nicht.', el); };
    view100 = new FormInstance(A.def100, A.img100, { id: 'f100', onChange: () => { window.APP.persist(); bar(); }, onDone: done('100'), onInfo: (t, el) => showTip(t, el) }); calc100 = new FormInstance(A.def100, A.img100, { id: 'c100' });
    view190 = new FormInstance(A.def190, A.img190, { id: 'f190', onChange: () => { window.APP.persist(); bar(); }, onDone: done('190'), onInfo: (t, el) => showTip(t, el) }); calc190 = new FormInstance(A.def190, A.img190, { id: 'c190' });
    view100.render($('#f100'), LABELS100);
    document.addEventListener('click', onClick); document.addEventListener('change', onChange); $('#forms').addEventListener('focusin', onFocus);
    document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('#formbar, #formtabs')) barHold = true; }, true);
    const release = () => { if (!barHold) return; setTimeout(() => { barHold = false; if (barLate) { barLate = false; bar(); } }, 0); }; document.addEventListener('pointerup', release, true); document.addEventListener('pointercancel', release, true);
    /* Klick auf ein aus Belegen ausgefülltes Feld: links daneben den Beleg zeigen, aus dem der Wert stammt.
       Felder 1001–1004 (Ergebnis der Vermietung) kommen aus der Anlage 190/210: dann rechts die Anlage öffnen – dort hat jedes Feld seinen Beleg.
       Gibt es zu einem Betrag keinen Beleg (Pauschale, Freibetrag, Summe), sagt ein Hinweis am Feld, warum. */
    $('#forms').addEventListener('click', (e) => {
      const el = e.target.closest('.ff.fauto'); if (!el || !window.APP || !window.APP.showSource) return; const in100 = !!el.closest('#f100'); const inst = in100 ? view100 : view190; const f = inst && inst.def.fields[+el.dataset.fi]; if (!f) return;
      if (in100 && /^N\.100[1-4]$/.test(f.n)) { const ax = annexList().filter((a) => a.item); if (ax.length) { window.APP.closeSource(); BACK = { field: f.n }; const res = () => { const fi = view190.def.fields.findIndex((x) => x.n === 'A.p4443'); return fi >= 0 ? document.querySelector('#f190 [data-fi="' + fi + '"]') : null; }; goTab(ax[0].key, res); const tgt = res(); if (tgt) { tgt.classList.add('fjump'); setTimeout(() => tgt.classList.remove('fjump'), 2500); } msg(`Feld ${f.n.slice(2)} ist das Ergebnis der Anlage 190/210${ax.length > 1 ? ' (' + ax.length + ' Mietobjekte, je ein Reiter)' : ''}. Klicke hier in der Anlage auf ein Feld, um den Beleg dazu zu sehen. Oben links geht es mit „← Zurück zu Feld ${f.n.slice(2)}“ an dieselbe Stelle im Vordruck 100.`); bar(); return; } }
      const itemId = !in100 && V.tab.startsWith('r:') ? V.tab.slice(2) : null;
      const why = window.APP.showSource(f.n, in100 ? '100' : '190', true, itemId);
      if (why) setTimeout(() => showTip(why, el), 0);      /* erst nach dem allgemeinen Klick-Handler, der offene Hinweise schließt */
    });
    $('#forms').addEventListener('scroll', hideTip); $('#forms').addEventListener('input', hideTip);      /* Hinweis verschwindet beim Tippen */
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
    document.documentElement.style.setProperty('--pw', V.pw + 'px');
    syncNow(); window.WIZ_onChange();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else setTimeout(init, 0);
})();
