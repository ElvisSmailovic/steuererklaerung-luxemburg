/* Nachbau Vordruck 100 / Anlage 190/210 – Felder an Originalpositionen, Original-Rechenskripte */
(function () {
  'use strict';
  const NF = new Intl.NumberFormat('de-LU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const NF0 = new Intl.NumberFormat('de-LU', { maximumFractionDigits: 0 });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parseNum(s) {
    if (s === null || s === undefined) return '';
    if (typeof s === 'number') return isFinite(s) ? s : '';
    let t = String(s).trim().replace(/\s|€/g, ''); if (!t) return '';
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = Number(t); return isFinite(n) ? Math.round(n * 100) / 100 : '';
  }
  function fmtNum(v, dec) { if (v === '' || v === null || v === undefined) return ''; const n = typeof v === 'number' ? v : parseNum(v); if (n === '') return String(v); return dec === 0 ? NF0.format(n) : NF.format(n); }
  function normDate(s, fmt) {
    const t = String(s || '').trim(); if (!t) return '';
    let d, m, y; let r = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (r) { y = r[1]; m = r[2]; d = r[3]; } else { r = t.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/); if (!r) return t; d = r[1]; m = r[2]; y = r[3].length === 2 ? '20' + r[3] : r[3]; }
    const sep = fmt && fmt.includes('.') ? '.' : '/'; return `${d.padStart(2, '0')}${sep}${m.padStart(2, '0')}${sep}${y}`;
  }
  function AFMakeNumber(v) { if (typeof v === 'number') return v; if (v === null || v === undefined) return null; const s = String(v).trim(); if (!s) return null; const n = parseFloat(s.replace(',', '.')); return isNaN(n) ? null : n; }

  // ------- Formular-Instanz -------
  function FormInstance(def, images, opts) {
    this.def = def; this.images = images; this.opts = opts || {};
    this.byName = new Map(def.fields.map((f) => [f.n, f]));
    this.store = { v: {}, manual: {}, auto: {} }; this.hid = {};
    this.compiled = new Map();
    for (const f of def.fields) {
      ['calc', 'vis'].forEach((k) => { if (f[k]) { try { this.compiled.set(f.n + '|' + k, new Function('event', 'getField', 'AFSimple_Calculate', 'AFMakeNumber', 'util', 'display', 'color', 'app', f[k])); } catch (e) { /* Skript nicht übersetzbar */ } } });
    }
    this.order = (def.co && def.co.length ? def.co : def.fields.filter((f) => f.calc).map((f) => f.n)).filter((n) => this.byName.has(n));
    const self = this;
    this.docObj = { getField: (n) => self.proxy(n) };
  }
  FormInstance.prototype.proxy = function (n) {
    const self = this; const f = this.byName.get(n);
    return {
      name: n,
      get value() { const v = self.store.v[n]; if (v === undefined || v === null) return f && f.t === 'check' ? 'Off' : ''; if (v === true) return f && f.w[0] && f.w[0][5] ? f.w[0][5] : 'Yes'; return v; },
      set value(x) { self.store.v[n] = x; },
      get valueAsString() { const v = self.store.v[n]; return v === undefined || v === null ? '' : String(v); },
      get hidden() { return !!self.hid[n]; }, set hidden(h) { self.hid[n] = !!h; },
      get display() { return self.hid[n] ? 1 : 0; }, set display(d) { self.hid[n] = d === 1; },
      strokeColor: null, fillColor: null, doc: self.docObj
    };
  };
  FormInstance.prototype.recalc = function () {
    // Regeln des amtlichen Vordrucks „Auswahlfeld setzt anderes Feld“ (z. B. Steuerbüro → Adresse), aus dem PDF gelesen (tools/fill_rules.py)
    for (const f of this.def.fields) { if (!f.fill || !f.fill.map) continue; const to = f.fill.to; if (this.store.manual[to]) continue; const v = this.store.v[f.n]; const hit = v == null ? null : Object.keys(f.fill.map).find((k) => k.trim().toLowerCase() === String(v).trim().toLowerCase()); if (hit) { this.store.v[to] = f.fill.map[hit]; this.store.auto[to] = true; } else if (this.store.auto[to]) { delete this.store.v[to]; delete this.store.auto[to]; } }
    const util = { printd: (f, d) => normDate(d.toISOString().slice(0, 10), f), printf: (f, v) => String(v) };
    const display = { visible: 0, hidden: 1, noPrint: 2, noView: 3 }; const color = { black: ['G', 0] };
    for (let pass = 0; pass < 2; pass++) {
      for (const n of this.order) {
        const fn = this.compiled.get(n + '|calc'); if (!fn) continue;
        const ev = { value: this.store.v[n] ?? '', target: this.proxy(n), rc: true };
        const AFS = (op, arr) => { const nums = arr.map((x) => AFMakeNumber(this.proxy(x).value)); let r; const valid = nums.map((x) => x || 0); if (op === 'SUM') r = valid.reduce((a, b) => a + b, 0); else if (op === 'PRD') r = valid.reduce((a, b) => a * b, 1); else if (op === 'AVG') r = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : 0; else if (op === 'MIN') r = Math.min(...valid); else if (op === 'MAX') r = Math.max(...valid); ev.value = r; };
        try { fn.call(this.docObj, ev, this.docObj.getField, AFS, AFMakeNumber, util, display, color, {}); } catch (e) { continue; }
        let v = ev.value; if (typeof v === 'number') v = isFinite(v) ? Math.round(v * 100) / 100 : '';
        if (typeof v === 'string' && v !== '' && /^-?\d+(\.\d+)?$/.test(v)) v = Math.round(Number(v) * 100) / 100;
        this.store.v[n] = v === null || v === undefined ? '' : v;
      }
    }
    for (const f of this.def.fields) {
      const fn = this.compiled.get(f.n + '|vis'); if (!fn) continue;
      const ev = { value: this.store.v[f.n] ?? '', target: this.proxy(f.n) };
      try { fn.call(this.docObj, ev, this.docObj.getField, () => {}, AFMakeNumber, {}, {}, {}, {}); } catch (e) { /* ignorieren */ }
    }
  };
  FormInstance.prototype.visible = function (f, wi) {
    const w = f.w[wi]; if (!w[6]) return true; // nicht versteckt
    if (this.hid[f.n] === true) return false;
    if (this.hid[f.n] === undefined && !f.vis) return false;      // reiner Rechen-Hilfswert des Vordrucks ohne Sichtbarkeitsregel (z. B. T.1553max): bleibt wie im Original unsichtbar
    const v = this.store.v[f.n]; return v !== '' && v !== undefined && v !== null && v !== 0;
  };
  FormInstance.prototype.displayValue = function (f) {
    const v = this.store.v[f.n]; if (v === undefined || v === null) return '';
    if (f.comb) return String(v);
    if (f.fmt === 'num') return fmtNum(v, f.dec);
    return String(v);
  };
  FormInstance.prototype.render = function (root, pageLabels) {
    this.root = root; const D = this.def; const W = D.W, H = D.H; const parts = [];
    const pctX = (x) => (x / W * 100).toFixed(3) + '%', pctY = (y) => (y / H * 100).toFixed(3) + '%';
    for (let p = 0; p < D.pages; p++) {
      parts.push(`<div class="fpage" data-page="${p}" id="${this.opts.id}-p${p + 1}"><img src="${this.images[p]}" alt="${esc((pageLabels && pageLabels[p]) || 'Seite ' + (p + 1))}" draggable="false" loading="${p < 2 ? 'eager' : 'lazy'}"><div class="fov">`);
      D.fields.forEach((f, fi) => f.w.forEach((w, wi) => {
        if (w[0] !== p) return;
        const st = `left:${pctX(w[1])};top:${pctY(w[2])};width:${pctX(w[3])};height:${pctY(w[4])};`;
        const fs = Math.min(f.fs && f.fs > 0 ? f.fs : Math.max(6, Math.min(9.5, w[4] * 0.62)), Math.max(6, w[4] * 0.8));
        const fsc = `font-size:${(fs / W * 100).toFixed(3)}cqw;`;
        const tip = esc(f.tu || f.n.replace(/^[A-Z]\./, 'Feld '));
        const id = `${this.opts.id}_${fi}_${wi}`;
        if (f.t === 'check') parts.push(`<input type="checkbox" class="ff fchk" id="${id}" data-fi="${fi}" style="${st}" title="${tip}">`);
        else if (f.t === 'radio') parts.push(`<input type="radio" class="ff frad" id="${id}" name="${this.opts.id}-${esc(f.n)}" data-fi="${fi}" data-on="${esc(w[5])}" style="${st}" title="${tip}">`);
        else if (f.t === 'choice') parts.push(`<select class="ff fsel" id="${id}" data-fi="${fi}" style="${st}${fsc}" title="${tip}"><option value=""></option>${(f.opt || []).filter((o) => o.trim()).map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>`);
        else if (f.t === 'push') { /* die (i)-Hinweisknöpfe des amtlichen Vordrucks werden nicht gezeigt (Vorgabe 30.12.2026) */ }
        else {
          const ro = f.ro ? ' readonly tabindex="-1"' : ''; const al = f.q === 2 ? 'text-align:right;' : f.q === 1 ? 'text-align:center;' : '';
          let comb = '';
          if (f.comb && f.max) { const cell = w[3] / f.max; const cw = fs * 0.6; comb = `letter-spacing:${((cell - cw) / W * 100).toFixed(3)}cqw;padding-left:${(((cell - cw) / 2) / W * 100).toFixed(3)}cqw;font-family:var(--mono);text-align:left;`; }
          const cls = `ff ftxt${f.ro ? ' fro' : ''}${f.fmt === 'num' ? ' fnum' : ''}${w[6] ? ' fhid' : ''}`;
          if (f.ml) parts.push(`<textarea class="${cls}" id="${id}" data-fi="${fi}" style="${st}${fsc}${al}" title="${tip}"${ro}${f.max ? ` maxlength="${f.max}"` : ''}></textarea>`);
          else parts.push(`<input class="${cls}" id="${id}" data-fi="${fi}" style="${st}${fsc}${al}${comb}" title="${tip}"${ro}${f.max ? ` maxlength="${f.max}"` : ''} ${f.fmt === 'num' ? 'inputmode="decimal"' : ''} autocomplete="off" spellcheck="false">`);
        }
      }));
      parts.push('</div></div>');
    }
    root.innerHTML = parts.join('');
    root.addEventListener('focusin', (e) => { const el = e.target.closest('.ftxt'); if (!el) return; const f = this.def.fields[+el.dataset.fi]; if (f.fmt === 'num' && !f.ro) { const v = this.store.v[f.n]; el.value = v === '' || v === undefined || v === null ? '' : String(v).replace('.', ','); el.select && el.select(); } });
    root.addEventListener('focusout', (e) => { const el = e.target.closest('.ftxt'); if (!el) return; this.commit(el, true); });
    root.addEventListener('input', (e) => { const el = e.target.closest('.ff'); if (!el) return; if (el.classList.contains('ftxt')) { const f = this.def.fields[+el.dataset.fi]; if (f.comb && f.fmt === 'num') el.value = el.value.replace(/\D/g, ''); this.commit(el, false); } });
    root.addEventListener('change', (e) => { const el = e.target.closest('.ff'); if (!el || el.classList.contains('ftxt')) return; this.commit(el, true); });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input.ftxt')) { e.preventDefault(); this.focusNext(e.target, e.shiftKey ? -1 : 1); } });
    this.refresh();
  };
  FormInstance.prototype.focusNext = function (el, dir) { const all = Array.from(this.root.querySelectorAll('.ff:not([readonly])')).filter((x) => x.offsetParent !== null); const i = all.indexOf(el); const n = all[i + dir]; if (n) n.focus(); };
  FormInstance.prototype.commit = function (el, final) {
    const f = this.def.fields[+el.dataset.fi]; if (f.ro) return; let v;
    if (f.t === 'check') v = el.checked; else if (f.t === 'radio') v = el.checked ? el.dataset.on : this.store.v[f.n]; else if (f.t === 'choice') v = el.value;
    else if (f.fmt === 'num') { v = parseNum(el.value); if (!final && v === '' && el.value.trim() && el.value.trim() !== '-') return; }
    else if (f.fmt && f.fmt.startsWith('date')) v = final ? normDate(el.value, f.fmt.slice(5)) : el.value;
    else v = el.value;
    const old = this.store.v[f.n]; FormInstance.editing = final ? null : f.n;
    // Ein von Hand geleertes Feld gilt wieder als automatisch: Der Wert aus dem Assistenten kommt zurück (sonst bliebe das Feld für immer leer)
    if (final && this.store.manual[f.n] && f.t !== 'check' && f.t !== 'radio' && String(v === undefined || v === null ? '' : v).trim() === '') { delete this.store.manual[f.n]; delete this.store.v[f.n]; this.recalc(); this.refresh(); if (this.opts.onChange) this.opts.onChange(f.n, ''); if (window.FormSync) window.FormSync(); return; }
    if (old === v || (old === undefined && (v === '' || v === false))) { if (final) { this.refresh(el); if (this.store.manual[f.n] && this.opts.onDone) this.opts.onDone(f.n, this.store.v[f.n], el); } return; }
    this.store.v[f.n] = v; this.store.manual[f.n] = true;
    this.recalc(); this.refresh(final ? null : el);
    if (this.opts.onChange) this.opts.onChange(f.n, v);
    if (final && this.opts.onDone) this.opts.onDone(f.n, v, el);      /* Eingabe abgeschlossen (Feld verlassen, Enter, Auswahl) */
  };
  FormInstance.prototype.refresh = function (skipEl) {
    if (!this.root) return;
    this.root.querySelectorAll('.ff').forEach((el) => {
      if (el === skipEl) return; const f = this.def.fields[+el.dataset.fi]; const wi = +el.id.split('_').pop();
      const v = this.store.v[f.n];
      if (f.t === 'check') el.checked = !!v && v !== 'Off';
      else if (f.t === 'radio') el.checked = v === el.dataset.on;
      else if (f.t === 'choice') { const o = Array.from(el.options).find((x) => x.value.toLowerCase().trim() === String(v ?? '').toLowerCase().trim()); el.value = o ? o.value : ''; }
      else if (document.activeElement !== el) el.value = this.visible(f, wi) ? this.displayValue(f) : '';
      el.classList.toggle('fman', !!this.store.manual[f.n]); el.classList.toggle('fauto', !!this.store.auto[f.n] && !this.store.manual[f.n]);
      if (f.w[wi][6]) el.classList.toggle('fshow', this.visible(f, wi));
    });
  };
  // Werte aus dem Assistenten (nur nicht manuell geänderte Felder)
  FormInstance.prototype.applyAuto = function (cases, force) {
    const st = this.store; const seen = new Set();
    for (const [k, raw] of Object.entries(cases || {})) {
      const f = this.byName.get(k); if (!f || (f.ro && f.calc)) continue; seen.add(k);
      if (st.manual[k] && !force) { const cur = st.v[k]; if (f.t !== 'check' && f.t !== 'radio' && FormInstance.editing !== k && String(cur === undefined || cur === null ? '' : cur).trim() === '') delete st.manual[k]; else continue; }
      let v = raw; if (f.fmt === 'num') v = parseNum(raw); else if (f.fmt && f.fmt.startsWith('date')) v = normDate(raw, f.fmt.slice(5)); else if (f.t === 'check') v = !!raw; else if (f.t === 'choice') { const o = (f.opt || []).find((x) => x.trim().toLowerCase() === String(raw).trim().toLowerCase()); v = o || String(raw); } else v = String(raw);
      if (f.comb && f.fmt === 'num') v = String(raw).replace(/\D/g, '');
      st.v[k] = v; st.auto[k] = true; if (force) delete st.manual[k];
    }
    for (const k of Object.keys(st.auto)) if (!seen.has(k) && !st.manual[k]) { delete st.v[k]; delete st.auto[k]; }
    this.recalc(); this.refresh();
  };
  FormInstance.prototype.setStore = function (store) { this.store = store; this.store.v = this.store.v || {}; this.store.manual = this.store.manual || {}; this.store.auto = this.store.auto || {}; this.hid = {}; this.recalc(); this.refresh(); };
  FormInstance.prototype.values = function () { const out = {}; for (const [k, v] of Object.entries(this.store.v)) { if (v === '' || v === null || v === undefined || v === false) continue; const f = this.byName.get(k); if (!f || f.t === 'push') continue; out[k] = v; } return out; };
  FormInstance.prototype.resetField = function (n) { delete this.store.manual[n]; };
  FormInstance.prototype.manualList = function () { return Object.keys(this.store.manual).filter((k) => this.byName.has(k)); };

  window.FormKit = { FormInstance, parseNum, fmtNum, normDate };
})();
