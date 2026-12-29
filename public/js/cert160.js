/* Leser für die luxemburgische Jahres-Lohnbescheinigung
   „Certificat de salaire, de retenue d'impôt et de crédits d'impôt bonifiés“ / „Bescheinigung des Lohns, des Steuerabzugs
   und der Vergütung der Steuerkredite“ (amtliches Modell 160 und daran angelehnte Ausdrucke, z. B. CGPO/Staat, KeyPaye).

   Die Bescheinigung kommt in vier Formen vor – alle werden gelesen:
   1. PDF mit Beschriftungen als Text (z. B. Staat/CGPO)            → parse(): Beschriftung und Betrag stehen in derselben Zeile
   2. PDF, in dem nur die Beträge Text sind und das Formular ein Bild ist (z. B. KeyPaye) → parse(): Lage + Rechenprobe
   3. Ausfüllbares amtliches PDF (Formularfelder)                   → fromFields()
   4. Scan/Foto                                                      → parseLines() auf dem Ergebnis der Texterkennung

   Grundlage ist immer die Rechenregel der Bescheinigung:
       Bruttosumme − abzugsfähige Sozialbeiträge − Abzüge der Steuerkarte − Befreiungen = Bemessungsgrundlage (D)
   Stimmt sie, ist das Ergebnis „rechnerisch geprüft“. Reine Funktionen, kein Zugriff auf Seite oder Speicher. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.Cert160 = api; })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // 12 345,67 · 12.345,67 · 396,00 – Tausendertrennzeichen: Leerzeichen jeder Art, Punkt, Apostroph oder ein Sonderzeichen aus einer PDF-Schrift
  const NUM_SRC = "-?\\d{1,3}(?:[\\s.'’\\u2000-\\u206f]\\d{3})+,\\d{2}|-?\\d+,\\d{2}";
  const numRe = () => new RegExp(NUM_SRC, 'g');
  const isNum = (s) => new RegExp('^(?:' + NUM_SRC + ')$').test(String(s).trim());
  const toNum = (s) => { const n = parseFloat(String(s).replace(/[^\d,-]/g, '').replace(',', '.')); return isFinite(n) ? n : NaN; };
  const r2 = (n) => Math.round(n * 100) / 100;
  const near = (a, b, tol) => Math.abs(a - b) <= (tol === undefined ? 0.06 : tol);
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const digits = (s) => String(s || '').replace(/\D/g, '');

  const TITLE = /certificat\s+de\s+salaire\s*,?\s*de\s+retenue|bescheinigung\s+des\s+lohns\s*,?\s*des\s+steuerabzugs|mod[èe]le\s+160|vordruck\s+160/i;
  const L = {
    total: /sous[\s-]?total|zwischensumme/i,
    cotDed: /cotisations\s+sociales\s+d[ée]ductibles|(^|[^a-zäöü])abzugsf[äa]hige\s+sozialbeitr/i,
    cotNon: /non\s+d[ée]ducti|nicht\s+abzugsf/i,
    base: /servant\s+de\s+base\s+[àa]\s+la\s+retenue|bemessungsgrundlage/i,
    tax: /imp[oôÙ]t\s+retenu|einbehaltene\s+lohnsteuer/i,
    hs: /heures\s+suppl[ée]mentaires|[üu]berstunden/i,
    suppl: /suppl[ée]ments\s+de\s+salaires(?!\s+pour)|lohnzuschl[äa]ge(?!\s+f[üu]r)/i,
    nuit: /travail\s+de\s+nuit|jours\s+f[ée]ri[ée]s|nacht-?\s*,?\s*sonntags|feiertagsarbeit/i,
    employer: /d[ée]signation\s+de\s+l.employeur|bezeichnung\s+des\s+arbeitgebers/i,
    ident: /(?:num[ée]ro\s+d.identit[ée]|n°\s*d.identification\s+national|nationale\s+identifikationsnummer|matricule)\s*:?\s*((?:\d\s*){13})/i,
    year: /(?:ann[ée]e|jahr)\s*:?\s*(20\d\d)/i,
    period: /(\d{2})[./](\d{2})[./](20\d\d)\D{1,12}(\d{2})[./](\d{2})[./](20\d\d)/
  };
  const CODES = ['FD', 'FO', 'FFO', 'DS', 'FDS', 'CE', 'AC', 'LRCP', 'AMD'];     // Abzüge laut Steuerkarte
  const CREDITS = [['cis', /(^|[^A-Z])CIS([^A-Z]|$)/], ['co2', /CI-?\s?CO/], ['cissm', /(^|[^A-Z])CISSM([^A-Z]|$)/], ['cim', /(^|[^A-Z])CIM([^A-Z]|$)/]];

  // ---------- Zeilen bilden: Textstücke mit Lage (x, y von unten, Breite w, Höhe h) ----------
  function buildRows(items) {
    const its = (items || []).filter((i) => i && clean(i.s)).map((i) => ({ s: clean(i.s), x: +i.x || 0, y: +i.y || 0, w: +i.w || 0, h: +i.h || 0 }));
    const hs = its.map((i) => i.h).filter((h) => h > 0).sort((a, b) => a - b); const mh = hs.length ? hs[Math.floor(hs.length / 2)] : 6;
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    // Beschriftung und Betrag derselben Zeile liegen oft einige Punkte versetzt (verschiedene Schriftgrößen) – Toleranz richtet sich nach der Schrifthöhe
    for (const it of its) { const r = rows[rows.length - 1]; const tol = r ? Math.max(2, 0.45 * Math.max(it.h || mh, r.hmax || mh)) : 0; if (r && Math.abs(r.last - it.y) <= tol && r.y - it.y <= 2.2 * tol) { r.items.push(it); r.last = it.y; r.hmax = Math.max(r.hmax, it.h || 0); } else rows.push({ y: it.y, last: it.y, hmax: it.h || 0, items: [it] }); }
    rows.forEach((r) => { r.items.sort((a, b) => a.x - b.x); r.text = joinItems(r.items, mh); });
    return { rows, mh };
  }
  function joinItems(items, mh) {
    let t = '';
    items.forEach((it, i) => {
      if (i) { const p = items[i - 1]; const cw = p.w && p.s.length ? p.w / p.s.length : mh * 0.5; const gap = it.x - (p.x + p.w); t += gap > 2.2 * cw ? ' | ' : ' '; }
      t += it.s;
    });
    return t;
  }
  const leftText = (r, split, mh) => (split ? joinItems(r.items.filter((i) => i.x < split), mh) : r.text);
  // Betrag zu einer Beschriftung in derselben Zeile: der nächste dahinter, sonst der unmittelbar davor
  function amountNear(text, re) {
    const m = re.exec(text); if (!m) return undefined;
    const after = numRe().exec(text.slice(m.index + m[0].length)); if (after) return toNum(after[0]);
    let last = null, x; const g = numRe(); const before = text.slice(0, m.index); while ((x = g.exec(before))) last = x;
    return last ? toNum(last[0]) : undefined;
  }
  const codeRe = (c) => new RegExp('(^|[^A-Za-z])' + c + '([^A-Za-z]|$)');

  // ---------- 1. + 4. Beschriftete Form (Text-PDF oder Texterkennung) ----------
  function parseLabeled(rows, mh, full, pageW) {
    const first = (re, pred) => rows.find((r) => re.test(r.text) && (!pred || pred(r)));
    const tr = first(L.total); const xr = first(L.tax); if (!tr && !xr) return null;
    // Spaltentrennung, wenn die Lage bekannt ist: rechts stehen Arbeitgeber, Krankenkasse, Tage
    let split = 0; const er = first(L.employer); const erIt = er && er.items.find((i) => /^\s*(?:[A-Z]\)\s*)?(?:d[ée]signation\s+de\s+l.employeur|bezeichnung\s+des\s+arbeitgebers)/i.test(i.s));
    if (erIt && pageW && erIt.x > pageW * 0.35) split = erIt.x - 1;
    const T = (r) => leftText(r, split, mh);
    const onlyAmount = (r) => { const t = T(r).replace(/\|/g, ' ').trim(); return t && new RegExp('^(?:(?:' + NUM_SRC + ')\\s*)+$').test(t); };
    const get = (re) => {            // mehrzeilige Beschriftung: die Zeile mit dem Betrag zählt; sonst eine reine Betragszeile direkt daneben
      for (let i = 0; i < rows.length; i++) { const r = rows[i]; const t = T(r); if (!re.test(t)) continue; const v = amountNear(t, re); if (v !== undefined) return v;
        for (const n of [rows[i + 1], rows[i - 1]]) { if (n && Math.abs(n.y - r.y) <= 1.1 * Math.max(r.hmax || mh, n.hmax || mh, mh) && onlyAmount(n)) return toNum(numRe().exec(T(n))[0]); } }
      return undefined;
    };
    const d = { codes: {}, notes: [] };
    d.total = get(L.total);
    const cotRow = rows.find((r) => { const t = T(r); const m = L.cotDed.exec(t); return m && !/(nicht|non)\s*$/i.test(t.slice(0, m.index + (m[1] ? m[1].length : 0))); });
    if (cotRow) { const t = T(cotRow); d.cot = amountNear(t, L.cotDed); }
    const baseRow = rows.find((r) => L.base.test(T(r)) && amountNear(T(r), L.base) !== undefined) || first(L.base);
    const exoHead = rows.find((r) => /(^|[^a-zà-ÿ])(?:C\)\s*)?(exemptions|befreiungen)\s*(\||$)/i.test(T(r)) && !L.base.test(T(r))) || rows.find((r) => L.hs.test(T(r)));
    if (cotRow && baseRow && exoHead && cotRow.y > exoHead.y && exoHead.y > baseRow.y) {
      const sumIn = (hi, lo, inclHi) => { let v = 0; rows.forEach((r) => { if (r.y < hi + (inclHi ? 0.01 : -0.01) && r.y > lo + 0.01 && r !== cotRow && r !== baseRow) { const g = numRe(); const t = T(r); let m; while ((m = g.exec(t))) v += toNum(m[0]); } }); return r2(v); };
      d.dedZone = sumIn(cotRow.y, exoHead.y, false); d.exoListed = sumIn(exoHead.y, baseRow.y, true);
    }
    d.base = get(L.base); d.tax = get(L.tax);
    d.hs = (get(L.hs) || 0) + (get(L.suppl) || 0); d.nuit = get(L.nuit) || 0;
    CODES.forEach((c) => { const re = codeRe(c); const r = rows.find((x) => re.test(T(x)) && numRe().test(T(x))); if (r) { const v = amountNear(T(r), re); if (v !== undefined) d.codes[c] = v; } });
    CREDITS.forEach(([k, re]) => { const r = rows.find((x) => re.test(T(x))); if (r) { const v = amountNear(T(r), re); if (v !== undefined) d[k] = v; } });
    if (d.total === undefined) {            // ohne Zwischensumme: Bruttozeilen (S, C, R …) zusammenzählen
      const ar = first(/r[ée]mun[ée]rations\s+brutes|bruttoarbeitsl[öo]hne/i); if (ar) { const v = amountNear(T(ar), /r[ée]mun[ée]rations\s+brutes|bruttoarbeitsl[öo]hne/i); if (v !== undefined) d.total = v; }
    }
    // Arbeitgeber: erste Textzeile unter der Überschrift in der rechten Spalte
    if (erIt && split) { const below = rows.filter((r) => r.y < er.y - 0.5 && r.y > er.y - 45).map((r) => r.items.filter((i) => i.x >= erIt.x - 3 && !isNum(i.s))).filter((a) => a.length).map((a) => clean(a.map((i) => i.s).join(' '))); d.employer = below.map((s) => s.replace(/^(nom|name)\s+/i, '')).find((s) => /[A-Za-zÀ-ÿ]{3}/.test(s) && !/^(pension|nom|name|adresse|anschrift|n°|aktennummer)\b/i.test(s) && !/organisme de|pension$/i.test(s)) || ''; }
    idAndYear(d, full, rows);
    d.form = 'Beschriftung';
    return finish(d);
  }

  // ---------- 2. Nur die Beträge sind Text (Formular ist ein Bild): Lage + Rechenprobe ----------
  // Lage der Zeilen zwischen „abzugsfähige Sozialbeiträge“ (0) und „Bemessungsgrundlage“ (1) – in allen Ausgaben des Modells 160 gleich
  const DED_POS = [0.051, 0.097, 0.146, 0.196, 0.245, 0.295, 0.344, 0.393];                                   // FD FO FFO DS FDS CE AC LRCP
  const EXO_POS = [[0.470, 'hs'], [0.522, 'hs'], [0.572, 'nuit'], [0.621, 'x'], [0.669, 'x'], [0.717, 'x'], [0.766, 'x'], [0.852, 'x'], [0.898, 'x'], [0.945, 'x']];
  function parseOverlay(rows, mh, full, pageW) {
    const amts = []; rows.forEach((r) => r.items.forEach((it) => { if (isNum(it.s)) amts.push({ v: toNum(it.s), x: it.x, xr: it.x + it.w, y: it.y, row: r }); }));
    if (amts.length < 4) return null;
    // Hauptspalte = die rechtsbündige Betragsspalte mit den meisten Einträgen (linke Blatthälfte)
    const cand = amts.filter((a) => a.xr < pageW * 0.62); let best = [];
    cand.forEach((a) => { const g = cand.filter((b) => Math.abs(b.xr - a.xr) <= 7); if (g.length > best.length) best = g; });
    const main = best.slice().sort((a, b) => b.y - a.y); if (main.length < 4) return null;
    const colR = main.reduce((s, a) => s + a.xr, 0) / main.length;
    const sub = cand.filter((a) => a.xr < colR - 25).sort((a, b) => b.y - a.y);                                   // linke Teilspalte: Sozialbeiträge
    // Zwischensumme: erster Betrag, der die Summe aller Beträge darüber ist
    let iS = -1, acc = main[0].v; for (let i = 1; i < main.length && iS < 0; i++) { if (near(main[i].v, acc, 0.03)) iS = i; else acc += main[i].v; }
    if (iS < 0) return null;
    const S = main[iS]; const cot = main[iS + 1]; if (!cot) return null;
    // Bemessungsgrundlage: Betrag, bei dem die Rechenprobe aufgeht
    let iD = -1, mid = 0; for (let k = iS + 2; k < main.length && iD < 0; k++) { if (near(S.v - cot.v - mid, main[k].v, 0.06)) iD = k; else mid += main[k].v; }
    const d = { codes: {}, notes: [], total: S.v, cot: cot.v, hs: 0, nuit: 0 };
    if (iD < 0) return null;
    const D = main[iD]; d.base = D.v; const span = cot.y - D.y; if (!(span > 20)) return null;
    let exo = 0;
    for (let k = iS + 2; k < iD; k++) {
      const a = main[k]; const f = (cot.y - a.y) / span;
      const label = clean(a.row.items.filter((i) => i.x < a.x - 4 && !isNum(i.s) && /[A-Za-zÀ-ÿ]{2}/.test(i.s)).map((i) => i.s).join(' '));
      if (f < 0.43 && !label) { let j = 0; DED_POS.forEach((p, n) => { if (Math.abs(p - f) < Math.abs(DED_POS[j] - f)) j = n; }); const c = CODES[j]; d.codes[c] = r2((d.codes[c] || 0) + a.v); }
      else { let j = 0; EXO_POS.forEach((p, n) => { if (Math.abs(p[0] - f) < Math.abs(EXO_POS[j][0] - f)) j = n; }); const kind = label ? 'x' : EXO_POS[j][1]; if (kind === 'hs') d.hs += a.v; else if (kind === 'nuit') d.nuit += a.v; exo += a.v; if (label) { d.notes.push(label + ' ' + fmt(a.v)); (d.exoLab = d.exoLab || []).push([label, a.v]); } }
    }
    d.exoListed = r2(exo);
    // unter der Bemessungsgrundlage: Steuer, dann die Steuergutschriften – je eine Zeile (≈ 5 % des Abstands)
    const step = span * 0.0500; const below = main.slice(iD + 1);
    below.forEach((a) => { const n = Math.round((D.y - a.y) / step); if (n === 1) d.tax = a.v; else if (n === 2) d.cis = a.v; else if (n === 3) d.co2 = a.v; else if (n >= 4 && n <= 6 && a.v) d.notes.push('weitere Steuergutschrift ' + fmt(a.v)); });
    if (d.tax === undefined) d.tax = 0;
    // Zuschläge über der Zwischensumme mit eigener Bezeichnung (z. B. geldwerter Vorteil)
    main.slice(0, iS).forEach((a) => { const label = clean(a.row.items.filter((i) => i.x < a.x - 4 && !isNum(i.s) && /[A-Za-zÀ-ÿ]{3}/.test(i.s)).map((i) => i.s).join(' ')); if (label) d.addNotes = (d.addNotes || []).concat(label + ' ' + fmt(a.v)); });
    if (sub.length) { const c0 = sub.find((a) => a.y < S.y && a.y > cot.y - 1); if (c0 && !near(c0.v, cot.v, 0.03)) d.notes.push('nicht abzugsfähige Sozialbeiträge ' + fmt(r2(c0.v - cot.v))); }
    // Arbeitgeber: erster Text rechts unterhalb der ersten Bruttozeile
    const right = []; rows.forEach((r) => r.items.forEach((it) => { if (it.x > colR + 20 && r.y < main[0].y + 1 && r.y > S.y - 5 && /[A-Za-zÀ-ÿ]{2}/.test(it.s) && !isNum(it.s)) right.push(it); }));
    right.sort((a, b) => b.y - a.y || a.x - b.x); d.employer = right.length ? right[0].s : '';
    // Person: Ziffernreihe ganz oben (Kästchen) und erste Namenszeile
    const top = rows.filter((r) => r.y > main[0].y);
    const digRow = top.map((r) => r.items.filter((i) => /^\d$/.test(i.s))).filter((a) => a.length >= 11).sort((a, b) => b.length - a.length)[0];
    if (digRow) { const near1 = []; top.forEach((r) => r.items.forEach((i) => { if (/^\d$/.test(i.s) && Math.abs(i.y - digRow[0].y) < 3) near1.push(i); })); d.matricule = near1.sort((a, b) => a.x - b.x).map((i) => i.s).join(''); }
    const nameRow = top.filter((r) => !TITLE.test(r.text) && !/:/.test(r.text)).map((r) => r.items.filter((i) => /^[A-Za-zÀ-ÿ' -]{2,}$/.test(i.s) && i.x > pageW * 0.3)).find((a) => a.length >= 1 && a.length <= 3);
    if (nameRow) { d.nom = nameRow[0].s; d.prenom = nameRow[1] ? nameRow[1].s : ''; }
    idAndYear(d, full, rows);
    d.form = 'Lage';
    return finish(d);
  }

  // ---------- 3. Ausfüllbares amtliches PDF ----------
  function fromFields(v) {
    if (!v) return null; const keys = Object.keys(v); if (!keys.some((k) => /^(T\.TOTREM|N\.IMPRET|T\.COTDED|N\.REM1)$/.test(k))) return null;
    const n = (k) => { const x = v[k]; if (x === undefined || x === '' || x === true) return 0; const s = String(x).trim(); const y = /,\d{1,2}$/.test(s) ? toNum(s) : parseFloat(s.replace(/[^\d.-]/g, '')); return isFinite(y) ? y : 0; };
    const sum = (re) => keys.filter((k) => re.test(k)).reduce((s, k) => s + n(k), 0);
    const d = { codes: {}, notes: [] };
    d.total = n('T.TOTREM') || sum(/^N\.REM\d+$/);
    d.cot = n('T.COTDED') || r2(n('N.CASS') - sum(/^N\.CASSNON/));
    ['FD', 'FO', 'FFO', 'DS', 'FDS', 'CE', 'AC', 'LRCP'].forEach((c, i) => { const x = n('N.' + (11 + i)); if (x) d.codes[c] = x; });
    d.hs = n('N.20') + n('N.21'); d.nuit = n('N.22'); d.exoListed = r2(d.hs + d.nuit + sum(/^N\.(23|235|24|241|25|26|27)$/));
    d.base = n('T.27'); d.tax = n('N.IMPRET'); d.cis = n('N.CIS'); d.co2 = n('N.CIE'); d.cim = n('N.CIM');
    d.employer = clean(v['A.EMP']); d.nom = clean(v['A.NOM']); d.prenom = clean(v['A.PRENOM']); d.matricule = digits(v['F.1']);
    const y = String(v['D.FINPER'] || v['D.DEBPER'] || '').match(/20\d\d/); d.year = y ? +y[0] : undefined;
    if (!d.base && d.total) d.base = r2(d.total - d.cot - Object.values(d.codes).reduce((s, x) => s + x, 0) - d.exoListed);
    d.form = 'Formularfelder';
    return d.total ? finish(d) : null;
  }

  function idAndYear(d, full, rows) {
    const t = full || ''; const flat = t.replace(/\s*\|\s*/g, ' ');
    if (!d.matricule) { const m = L.ident.exec(flat); if (m) d.matricule = digits(m[1]); else { const all = (flat.match(/(?:^|\D)((?:19|20)\d{11})(?:\D|$)/) || [])[1]; if (all) d.matricule = all; } }
    if (!d.matricule && rows) { const r = rows.map((x) => x.items.filter((i) => /^\d$/.test(i.s))).filter((a) => a.length >= 13).sort((a, b) => b.length - a.length)[0]; if (r) d.matricule = r.slice(0, 13).map((i) => i.s).join(''); }
    if (rows && !d.nom) { const r = rows.find((x) => /(?:salari[ée]\(e\)|arbeitnehmer\(in\))\s*:/i.test(x.text)); if (r) { const parts = r.text.split(/(?:salari[ée]\(e\)|arbeitnehmer\(in\))\s*:/i)[1].split('|').map(clean).filter((x) => /^[A-Za-zÀ-ÿ' -]{2,}$/.test(x)); if (parts.length) { d.nom = parts[0]; d.prenom = parts[1] || ''; } } }
    const y = L.year.exec(t); const p = L.period.exec(t);
    d.year = d.year || (y ? +y[1] : p ? +p[6] : undefined);
    if (p) { const a = new Date(+p[3], +p[2] - 1, +p[1]), b = new Date(+p[6], +p[5] - 1, +p[4]); d.days = Math.round((b - a) / 864e5) + 1; d.period = `${p[1]}.${p[2]}.${p[3]}–${p[4]}.${p[5]}.${p[6]}`; }
    if (rows && !d.nom) {       // Namenszeile „NACHNAME Vorname“ (z. B. Staat)
      const r = rows.find((x) => x.items.some((i) => /^[A-ZÀ-Þ][A-ZÀ-Þ' -]{2,}\s+[A-ZÀ-Þ][a-zà-ÿ]/.test(i.s) && !/LUXEMBOURG|GOUVERNEMENT|GRAND-DUCH|ETAT/.test(i.s)));
      if (r) { const s = r.items.find((i) => /^[A-ZÀ-Þ][A-ZÀ-Þ' -]{2,}\s+[A-ZÀ-Þ][a-zà-ÿ]/.test(i.s)).s; const m = s.match(/^((?:[A-ZÀ-Þ][A-ZÀ-Þ'-]+\s+)+)(.+)$/); if (m) { d.nom = clean(m[1]); d.prenom = clean(m[2]); } }
    }
  }
  const fmt = (v) => new Intl.NumberFormat('de-LU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + ' €';

  // ---------- Gemeinsamer Abschluss: Rechenprobe und Felder für die Steuererklärung ----------
  function finish(d) {
    if (!(d.total > 0)) return null;
    const cot = d.cot || 0; const codeSum = r2(Object.values(d.codes).reduce((s, x) => s + (x || 0), 0)); const warnings = [];
    const ded = d.dedZone !== undefined && d.dedZone > codeSum + 0.05 ? d.dedZone : codeSum;   // Abzüge, deren Kürzel nicht lesbar war, bleiben Abzüge
    if (ded > codeSum + 0.05) (d.notes2 = d.notes2 || []).push('Abzug ohne lesbare Bezeichnung ' + fmt(r2(ded - codeSum)));
    let exo; let verified = false;
    if (d.base !== undefined && d.base > 0) {
      exo = r2(d.total - cot - ded - d.base);                                  // Befreiungen ergeben sich aus der Rechenregel
      if (exo < -0.06) { warnings.push('Die Beträge der Bescheinigung gehen rechnerisch nicht auf – bitte Brutto, Sozialbeiträge und Steuer mit dem Beleg vergleichen.'); exo = Math.max(0, d.exoListed || 0); }
      else {
        if (exo < 0.06) exo = 0;
        // „geprüft“ nur, wenn die einzeln gelesenen Befreiungen dieselbe Summe ergeben und die Steuer gefunden wurde
        verified = d.tax !== undefined && d.cot !== undefined && (d.exoListed !== undefined ? near(d.exoListed, exo, 0.06) : exo === 0);
        if (!verified && d.tax !== undefined) warnings.push('Die Rechenprobe geht nicht vollständig auf – bitte die Beträge mit dem Beleg vergleichen.');
      }
    } else { exo = r2(d.exoListed || (d.hs || 0) + (d.nuit || 0)); warnings.push('Bemessungsgrundlage (D) nicht gefunden – die Rechenprobe war nicht möglich.'); }
    let hs = r2(d.hs || 0), nuit = r2(d.nuit || 0); if (hs + nuit > exo + 0.06) { hs = 0; nuit = 0; }
    const data = { employer: d.employer || '', brut: r2(d.total), cotis: r2(cot), rts: r2(d.tax || 0) };
    if (d.cis) data.cis = r2(d.cis); if (d.co2) data.co2 = r2(d.co2); if (d.cissm) data.cissm = r2(d.cissm);
    if (d.codes.FD) data.fd = r2(d.codes.FD); if (d.codes.LRCP) data.regCompl = r2(d.codes.LRCP);
    if (hs) data.heuresSupp = hs; if (nuit) data.nuitDim = nuit; /* Benannte Befreiungen: Der eigene Beitrag zur Betriebsrente gehört in Feld 1605 (wie die Zeile LRCP), nicht zu den Befreiungen; eine Zinsvergütung des Arbeitgebers kürzt die abziehbaren Zinsen */
    const lab = d.exoLab || []; const isPens = (x) => /^(IDEP|LRCP|CPP\w*)$|pension|rente|pr[ée]voyance compl/i.test(x), isBonif = (x) => /^(PPPH|PP|PH|BONIF\w*)$|bonif|int[ée]r[êe]t|zins/i.test(x); const sumOf = (fn) => r2(lab.filter((x) => fn(x[0])).reduce((s, x) => s + x[1], 0));
    const rest0 = r2(exo - hs - nuit); const pens = sumOf(isPens) > 0.05 && sumOf(isPens) <= rest0 + 0.05 ? sumOf(isPens) : 0; if (pens) data.regCompl = r2((data.regCompl || 0) + pens);
    const rest = r2(rest0 - pens); if (rest > 0.05) data.autresExo = rest; const bonif = sumOf(isBonif); if (bonif > 0.05 && bonif <= rest + 0.05) data.bonifInt = bonif;
    { const others = lab.filter((x) => !isPens(x[0])).map((x) => x[0]); if (rest > 0.05 && others.length) data.autresExoDesc = others.every(isBonif) ? "Bonification d'intérêt" : others.join(', '); }
    if (!data.employer) delete data.employer;
    if (d.tax === undefined) warnings.push('Einbehaltene Lohnsteuer (E) nicht gefunden – bitte nachtragen.');
    if (d.cim) warnings.push(`Auf der Bescheinigung steht ein ausgezahlter Steuerkredit für Alleinerziehende (CIM) von ${fmt(d.cim)} – bitte im Schritt „Kinder“ berücksichtigen.`);
    const info = [];
    if (pens) info.push('Eigener Beitrag zur Betriebsrente ' + fmt(pens) + ' steht auf der Bescheinigung bei den Befreiungen – in der Erklärung gehört er in Feld 1605 und wird nur dort abgezogen');
    if (d.notes && d.notes.length) info.push('Steuerfrei laut Bescheinigung: ' + d.notes.join('; '));
    if (d.addNotes && d.addNotes.length) info.push('Im Brutto enthalten: ' + d.addNotes.join('; '));
    const other = ['FO', 'FFO', 'DS', 'FDS', 'CE', 'AC', 'AMD'].filter((c) => d.codes[c]).map((c) => c + ' ' + fmt(d.codes[c]));
    if (other.length) info.push('Abzüge der Steuerkarte (' + other.join(', ') + ') werden in der Erklärung neu berechnet und nicht übernommen');
    if (d.notes2) info.push(d.notes2.join('; '));
    return { data, verified, warnings, info, base: d.base, exemptions: exo, deductions: ded, year: d.year, days: d.days, period: d.period, identity: { nom: d.nom || '', prenom: d.prenom || '', matricule: d.matricule && d.matricule.length === 13 ? d.matricule : '' }, form: d.form };
  }

  // ---------- Einstieg ----------
  /* pages: [{ w, h, items: [{ s, x, y, w, h }] }] – y von unten gemessen (PDF-Koordinaten) */
  function parse(pages) {
    for (const pg of pages || []) {
      const { rows, mh } = buildRows(pg.items); if (rows.length < 6) continue; const full = rows.map((r) => r.text).join('\n');
      if (!(TITLE.test(full) || (L.tax.test(full) && L.base.test(full)))) continue;          // nur echte Lohnbescheinigungen – keine Rechnung mit „sous-total“
      const labeled = L.total.test(full) || L.tax.test(full) || L.base.test(full);
      const res = (labeled && parseLabeled(rows, mh, full, pg.w || 595)) || parseOverlay(rows, mh, full, pg.w || 595);
      if (res) return res;
    }
    return null;
  }
  /* Zeilen ohne Lage (Texterkennung): jede Zeile ein Textstück */
  function parseLines(text) {
    const lines = String(text || '').split(/\n/).map(clean).filter(Boolean); if (lines.length < 6) return null;
    const full = lines.join('\n'); if (!(L.total.test(full) || L.tax.test(full)) || !(TITLE.test(full) || L.base.test(full))) return null;
    const rows = lines.map((s, i) => ({ y: -i * 10, items: [{ s, x: 0, y: -i * 10, w: 0, h: 8 }], text: s }));
    return parseLabeled(rows, 8, full, 0);
  }
  const looksLike = (text) => TITLE.test(String(text || ''));
  return { parse, parseLines, fromFields, looksLike, _toNum: toNum };
});
