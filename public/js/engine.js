/* Steuer-Engine Luxemburg – Einkommensteuer Steuerjahr 2025 (Modèle 100)
   Quellen: L.I.R. (Art. 118, 120, 120bis Fassung Gesetz 2024 / Projet 8414), ACD A–Z, Vordruck 100 D/F 2025, 190/210 2025 */
(function (root) {
  'use strict';
  const P = {
    year: 2025,
    tarif: [[13230, 0], [15435, .08], [17640, .09], [19845, .10], [22050, .11], [24255, .12], [26550, .14], [28845, .16], [31140, .18], [33435, .20], [35730, .22], [38025, .24], [40320, .26], [42615, .28], [44910, .30], [47205, .32], [49500, .34], [51795, .36], [54090, .38], [117450, .39], [176160, .40], [234870, .41], [Infinity, .42]],
    t1a: { complement: 79380, caps: [[51804, .39], [117450, .40], [176160, .41], [234870, .42]] },
    fe: { rate: .07, rateHigh: .09, lim1: 150000, lim2: 300000 },
    foSal: 540, foPens: 300, fdUnit: 99, fdMax: 2574, jetonsMax: 540,
    dsForfait: 480, plafondAssur: 672, prevoyance: 3200, epLog: 672, epLogJung: 1344, regCompl: 1200,
    donMin: 120, donPct: .20, donMax: 1000000,
    cmForfait: 25, cmExo: 1500,
    aep: 4500, garde: 5400, gardeMois: 450, enfHors: 5424,
    habit: { full: 2024, c4000: 2020, c3000: 2015 }, // Jahr der Verfügbarkeit (Festsetzung Nutzungswert)
    cadep: .014, specExo: 500, rentForfaitPct: .35, rentForfaitMax: 2700, rentForfaitAge: 15,
    cis: { min: 936, a: 11265, b: 40000, c: 80000 }, co2: 192,
    cim: { full: 3504, a: 60000, b: 105000, min: 750, slope: .0612 },
    ceTable: [ // Art. 127 – zumutbare Belastung in % (Spalten: Kl.1 ohne Kind, dann 0..5 Kinder für 1a/2)
      [10000, [2, 0, 0, 0, 0, 0, 0]], [20000, [4, 2, 0, 0, 0, 0, 0]], [30000, [6, 4, 2, 0, 0, 0, 0]], [40000, [7, 6, 4, 2, 0, 0, 0]],
      [50000, [8, 7, 5, 3, 1, 0, 0]], [60000, [9, 8, 6, 4, 2, 0, 0]], [Infinity, [10, 9, 7, 5, 3, 1, 0]]]
  };
  const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const num = (v) => { if (v === null || v === undefined || v === '') return 0; const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
  const pos = (x) => Math.max(0, x);

  function tarif(r) { let t = 0, lo = 0; for (const [hi, rt] of P.tarif) { if (r > lo) t += (Math.min(r, hi) - lo) * rt; lo = hi; } return t; }
  function t1aRaw(r) { const c = Math.max(0, P.t1a.complement - r) / 4; return tarif(Math.max(0, r - c)); }
  function tarif1a(r) {
    const caps = P.t1a.caps; if (r <= caps[0][0]) return t1aRaw(r);
    let t = t1aRaw(caps[0][0]), lo = caps[0][0];
    for (let i = 0; i < caps.length; i++) { const hi = i + 1 < caps.length ? caps[i + 1][0] : Infinity; if (r > lo) t += (Math.min(r, hi) - lo) * caps[i][1]; lo = hi; }
    return Math.min(t, t1aRaw(r));
  }
  function grundsteuer(r, cls) { return cls === '2' ? 2 * tarif(r / 2) : cls === '1a' ? tarif1a(r) : tarif(r); }
  // Einkommensteuer inkl. Beitrag Beschäftigungsfonds; exempt = steuerfreie Einkünfte mit Progressionsvorbehalt
  function impot(ria, cls, exempt) {
    const r = Math.floor(pos(ria) / 50) * 50; exempt = pos(exempt || 0);
    let base;
    if (exempt > 0 && r > 0) { const g = Math.floor((r + exempt) / 50) * 50; const taux = grundsteuer(g, cls) / g; base = Math.floor(r * taux); }
    else base = Math.floor(grundsteuer(r, cls) + 1e-9);
    const lim = cls === '2' ? P.fe.lim2 : P.fe.lim1;
    const feRate = r > lim ? P.fe.rateHigh : P.fe.rate;
    const fe = r2(base * feRate);
    return { r, base, fe, feRate, total: r2(base + fe) };
  }
  function cisFor(gross) {
    if (gross < P.cis.min || gross >= P.cis.c) return { cis: 0, co2: 0 };
    let cis, co2;
    if (gross <= P.cis.a) cis = 300 + (gross - P.cis.min) * .029; else if (gross <= P.cis.b) cis = 600; else cis = 600 - (gross - P.cis.b) * .015;
    co2 = gross <= P.cis.b ? P.co2 : P.co2 - (gross - P.cis.b) * .0048;
    return { cis: r2(pos(cis)), co2: r2(pos(co2)) };
  }
  function cimFor(ria) { if (ria < P.cim.a) return P.cim.full; if (ria <= P.cim.b) return r2(P.cim.full - (ria - P.cim.a) * P.cim.slope); return P.cim.min; }
  function ageAt(birth, y, m, d) { if (!birth) return null; const b = new Date(birth); if (isNaN(b)) return null; let a = y - b.getFullYear(); if ((m - 1) < b.getMonth() || ((m - 1) === b.getMonth() && d < b.getDate())) a--; return a; }
  function birthFromMatricule(m) { const s = String(m || '').replace(/\D/g, ''); if (s.length < 8) return ''; const y = s.slice(0, 4), mo = s.slice(4, 6), d = s.slice(6, 8); if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return ''; return `${y}-${mo}-${d}`; }
  function habitCap(yearAvail) {
    const y = +yearAvail || 0; if (!y) return { cap: 2000, label: 'unbekannt → 2.000 €' };
    if (y >= P.habit.full) return { cap: Infinity, label: 'voll abzugsfähig (verfügbar ab 2024)' };
    if (y >= P.habit.c4000) return { cap: 4000, label: 'Höchstbetrag 4.000 € (verfügbar 2020–2023)' };
    if (y >= P.habit.c3000) return { cap: 3000, label: 'Höchstbetrag 3.000 € (verfügbar 2015–2019)' };
    return { cap: 2000, label: 'Höchstbetrag 2.000 € (verfügbar vor 2015)' };
  }
  function ceThreshold(revImp, cls, nMod) {
    let col; if (cls === '1' && nMod === 0) col = 0; else col = 1 + Math.min(5, nMod);
    for (const [lim, arr] of P.ceTable) if (revImp < lim) return arr[col] / 100;
    return .1;
  }
  // Abschreibungssatz Vermietung (Annexe Amortissement M190/210, ab 2024)
  // Abschreibungssatz Mietwohnung nach dem geänderten Reglement vom 19.11.1999 (Art. 2 Nr. 4, Art. 3 Abs. 4) und Rundschreiben L.I.R. 106/2:
  // maßgeblich ist, ob die Fertigstellung am 1. Januar des Steuerjahres weniger als n Jahre zurückliegt (taggenau, nicht nach Kalenderjahren).
  function suggestAmortRate(acheve, achete) {
    const m = String(acheve || '').match(/^(\d{4})(?:-(\d{2})-(\d{2}))?/); const yb = +(String(achete || '').slice(0, 4)); if (!m) return { rate: 2, why: 'Fertigstellungsjahr fehlt – Standard 2 %' };
    const ya = +m[1], mo = m[2] ? +m[2] : 1, da = m[3] ? +m[3] : 1;
    const younger = (n) => new Date(ya + n, mo - 1, da) > new Date(P.year, 0, 1);      // Fertigstellung liegt am 1.1. des Steuerjahres weniger als n Jahre zurück
    if (yb && yb < 2021) return younger(6) ? { rate: 6, why: 'Mietwohnung, erworben vor 2021, Fertigstellung < 6 Jahre → 6 %' } : { rate: 2, why: 'Mietwohnung, erworben vor 2021, Fertigstellung ≥ 6 Jahre → 2 %' };
    if (yb >= 2021 && yb <= 2022) return younger(5) ? { rate: 4, why: 'erworben 2021–2022, Fertigstellung < 5 Jahre → 4 %' } : { rate: 2, why: 'erworben 2021–2022, Fertigstellung ≥ 5 Jahre → 2 %' };
    if (yb >= 2023 && ya >= 2023) return younger(5) ? { rate: 4, why: 'Fertigstellung ab 2023 (max. 2 Objekte) → 4 %' } : { rate: 2, why: '≥ 5 Jahre → 2 %' };
    return { rate: 2, why: 'Regelsatz Mietwohnung 2 %' };
  }

  // ---------- Vermietung: Berechnung eines Objekts (Vordruck 190/210) ----------
  function rental(it) {
    const d = it.data || {};
    const loyers = num(d.loyers) + num(d.loyersAnt) + num(d.garages) + num(d.caution) + num(d.chargesLoc);
    const qp = (d.quotePart === undefined || d.quotePart === '' ? 100 : num(d.quotePart)) / 100;
    const entretien = (d.entretien || []).reduce((s, e) => s + num(e.montant) * ((e.qp === undefined || e.qp === '' ? 100 : num(e.qp)) / 100), 0) + num(d.entretienTotal);
    const amortBase = num(d.amortBase), amortRate = num(d.amortRate);
    const mf = num(d.amortMois || 12) / 12;
    const amort1 = r2(amortBase * amortRate / 100 * qp * mf), amort2 = r2(num(d.amort2Base) * num(d.amort2Rate) / 100 * qp * mf);
    const amort = r2(amort1 + amort2);
    const fraisD = (d.fraisD || []).reduce((s, e) => s + num(e.montant), 0) + num(d.fraisDTotal);
    const couverts = r2(entretien + amort + fraisD);
    const ageOk = d.acheve && (P.year - +String(d.acheve).slice(0, 4)) >= P.rentForfaitAge;
    const forfaitPossible = !!ageOk;
    const forfait = forfaitPossible && d.forfait ? Math.min(P.rentForfaitPct * loyers, P.rentForfaitMax) : 0;
    const part402 = d.forfait && forfaitPossible ? forfait : couverts;
    const interets = r2(num(d.interets) * ((d.interetsQP === undefined || d.interetsQP === '' ? 100 : num(d.interetsQP)) / 100));
    const autres = r2(num(d.rentes) + num(d.gerance) + num(d.impotFoncier) + num(d.autresF));
    const non = r2(interets + autres);
    const frais = r2(part402 + non);
    let net = r2(loyers - frais);
    const exo90 = d.gls ? r2(pos(net) * .9) : 0; net = r2(net - exo90);
    let hint = '';
    if (d.forfait && !forfaitPossible) hint = 'Pauschale (35 %, max. 2.700 €) nur bei Gebäuden ≥ 15 Jahre – tatsächliche Kosten angesetzt.';
    if (!d.forfait && forfaitPossible) { const f = Math.min(P.rentForfaitPct * loyers, P.rentForfaitMax); if (f > couverts + 1) hint = `Pauschale wäre günstiger (${f.toFixed(0)} € statt ${couverts.toFixed(0)} €).`; }
    const hintAmount = (!d.forfait && forfaitPossible) ? Math.max(0, Math.min(P.rentForfaitPct * loyers, P.rentForfaitMax) - couverts) : 0;
    return { hintAmount, loyers: r2(loyers), entretien: r2(entretien), amort, amort1, amort2, fraisD: r2(fraisD), couverts, forfait: r2(forfait), part402: r2(part402), interets, autres, non, frais, exo90, net, forfaitPossible, hint };
  }

  // ---------- Hauptberechnung ----------
  // scope: 'AB' (Zusammenveranlagung) oder 'A' / 'B' (Einzelveranlagung)
  /* Aufteilung der ausländischen Quellensteuer (Rundschreiben L.I.R. 115/8 vom 15.12.2008): i = anrechenbar, d = als Werbungskosten abziehbar.
     ded = Pauschale + Freibetrag, wird im Verhältnis der Erträge verteilt; t = Gesamtsteuersatz aus Schritt a). */
  function foreignCredit(fx, ded, t) {
    const H = pos(fx.rh / 2 - fx.bh / 2), F = pos(fx.rf - fx.bf), N = pos(fx.rn - fx.bn), all = H + F + N + pos(fx.lx); const sh = (x) => (all > 0 ? ded * x / all : 0);
    const iH = Math.min(fx.bh, pos(t * (H - sh(H)) / (1 - t / 2))), iF = Math.min(fx.bf, pos(t * (F - sh(F)) / (1 - t))), iN = Math.min(fx.bn, pos(t * (N - sh(N)) / (1 - t)));
    return { i: iH + iF + iN, d: (fx.bh - iH) / 2 + (fx.bf - iF) + (fx.bn - iN), iH, iF, iN };
  }
  /* Anlage 180 (Revenus nets provenant de capitaux mobiliers): eine Zeile je Staat, Ertragsart und Person; 12 Zeilen je Blatt */
  const PAYS = { DE: 'Allemagne', FR: 'France', BE: 'Belgique', NL: 'Pays-Bas', US: 'États-Unis', GB: 'Royaume-Uni', IE: 'Irlande', IT: 'Italie', ES: 'Espagne', PT: 'Portugal', AT: 'Autriche', CH: 'Suisse', SE: 'Suède', NO: 'Norvège', DK: 'Danemark', FI: 'Finlande', JP: 'Japon', CA: 'Canada', LU: 'Luxembourg', JE: 'Jersey', GG: 'Guernesey', IM: 'Île de Man', TW: 'Taïwan', HK: 'Hong Kong', SG: 'Singapour', KR: 'Corée du Sud', CN: 'Chine', IN: 'Inde', GR: 'Grèce', PL: 'Pologne', CZ: 'Tchéquie', HU: 'Hongrie', IL: 'Israël', MX: 'Mexique', BR: 'Brésil', ZA: 'Afrique du Sud', BM: 'Bermudes', KY: 'Îles Caïmans', AU: 'Australie', LI: 'Liechtenstein', IS: 'Islande', CY: 'Chypre', MT: 'Malte' };
  function cases180(state, scope) {
    const collective = scope === 'AB'; const persons = collective ? ['A', 'B'] : [scope]; const hh = state.hh || {}; const lines = new Map();
    const cells = { dtt_div: ['903', '904'], dtt_other: ['903', '904'], nondtt: ['907', '908'] }; const espece = { dtt_div: 'dividendes', dtt_other: 'fonds (OPC, ETF)', nondtt: 'sans convention' };
    (state.items || []).filter((it) => it.type === 'capital' && !it.disabled && cells[(it.data || {}).kind]).forEach((it) => {
      const d = it.data; const sh = { A: it.person === 'A' ? 1 : it.person === 'B' ? 0 : num(it.shareA === undefined ? 50 : it.shareA) / 100 }; sh.B = 1 - sh.A; if (!collective) { sh.A = it.person === 'A' || it.person === 'AB' ? sh.A : 0; sh.B = it.person === 'B' || it.person === 'AB' ? sh.B : 0; }
      const rate = d.dttRate === undefined || d.dttRate === '' ? .15 : num(d.dttRate) / 100; const exo = d.kind === 'dtt_div';
      const rows = Array.isArray(d.rows) && d.rows.length ? d.rows : [{ c: d.pays || '', g: num(d.gross), t: num(d.whtPaid) || num(d.whtForeign) }];
      rows.forEach((r) => persons.forEach((p) => { const s = sh[p]; if (!s || !num(r.g)) return; const cc = String(r.c || (r.i || '').slice(0, 2) || '').toUpperCase(); const key = [p, cc, d.kind].join('|');
        const L0 = lines.get(key) || { p, pays: PAYS[cc] || cc || 'divers', esp: espece[d.kind], cell: cells[d.kind][collective && p === 'B' ? 1 : 0], exo, g: 0, t: 0, ti: 0 }; const g = num(r.g) * s, t = num(r.t) * s;
        L0.g += g; L0.t += t; L0.ti += d.kind === 'nondtt' ? t : Math.min(t, g * rate); lines.set(key, L0); }));
    });
    const all = Array.from(lines.values()).sort((a, b) => a.p.localeCompare(b.p) || a.cell.localeCompare(b.cell) || a.pays.localeCompare(b.pays)); const sheets = [];
    const who = [hh.A && [hh.A.nom, hh.A.prenom].filter(Boolean).join(' '), collective && hh.B && [hh.B.nom, hh.B.prenom].filter(Boolean).join(' ')].filter(Boolean).join(' / ');
    for (let i = 0; i < all.length; i += 12) {
      const c = { 'A.p1nom contribuable': who }; if (hh.bureau) c['A.p1bi'] = String(hh.bureau); { const dn = String(hh.dossier || '').replace(/\D/g, ''); if (dn) c['F.1'] = dn.slice(0, 11); }
      all.slice(i, i + 12).forEach((x, j) => { const n = j + 1; c['A.p1c1l' + n] = x.pays; c['A.p1c2l' + n] = x.esp; c['N.p1c3l' + n] = r2(x.g); if (x.exo) c['N.p1c4l' + n] = r2(x.g / 2); c['T.p1c6l' + n] = r2(x.exo ? x.g / 2 : x.g); c['S.p1c7l' + n] = x.cell; if (x.t) c['N.p1c8l' + n] = r2(x.t); if (x.ti) c['N.p1c9l' + n] = r2(x.ti); });
      sheets.push(c);
    }
    return sheets;
  }
  function compute(state, scope, opt) {
    const hh = state.hh || {}; const items = state.items || []; const kids = state.children || [];
    const collective = scope === 'AB';
    const persons = collective ? ['A', 'B'] : [scope];
    const C = {}; const set = (k, v) => { if (v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v))) return; C[k] = typeof v === 'number' ? r2(v) : v; };
    const add = (k, v) => { if (!v) return; C[k] = r2((C[k] || 0) + v); };
    const lines = []; const warn = []; const tips = [];
    const L = (sec, label, amount, note) => lines.push({ sec, label, amount: amount === null ? null : r2(amount), note: note || '' });
    const col = (p, a, b) => (p === 'A' ? a : b); // Spalte Steuerpflichtiger / Ehepartner
    // Bei Einzelveranlagung von B wird B in Spalte "Steuerpflichtiger" geführt
    const colOf = (p) => (collective ? p : 'A');
    const shareOf = (it, p) => {
      if (it.person === 'AB' || it.person === 'common') { const sa = it.shareA === undefined || it.shareA === '' ? 50 : num(it.shareA); return (p === 'A' ? sa : 100 - sa) / 100; }
      return it.person === p ? 1 : 0;
    };
    const rel = items.filter((it) => !it.disabled && persons.some((p) => shareOf(it, p) > 0));
    const byType = (t) => rel.filter((it) => it.type === t);
    const per = {}; persons.forEach((p) => per[p] = { S: 0, P: 0, C: 0, A: 0, I: 0, CM: 0, L: 0, D: 0, exS: 0, exL: 0, exOther: 0, gross: 0, prof: false, rts: 0, rtsP: 0, cisB: 0, co2B: 0, cissmB: 0, cipB: 0, cimB: 0, whtLux: 0, foreign: 0, foreignCap: 0, foreignNon: 0, avances: 0, cotis: 0, regC: 0, salaried: false, indep: 0 });
    const kidsHH = kids.filter((k) => k.household !== false);
    const nKids = kidsHH.length;

    // --- Gehälter (S) ---
    /* Eigenbeiträge zur Zusatzrente, die der Arbeitgeber schon als steuerfrei (Befreiung) vom Lohn abgezogen hat: dort herausnehmen und in Feld 1605 ansetzen – sonst doppelt */
    /* Steht der eigene Beitrag zur Betriebsrente schon auf einer Lohnbescheinigung (dort gelesen), ist ein eigener Eintrag über denselben Betrag dieselbe Zahlung – er zählt nicht noch einmal, egal welcher Person er zugeordnet ist */
    const certPens = byType('salary').map((it) => num((it.data || {}).regCompl)).filter((x) => x > 0); const samePens = (it) => certPens.some((x) => Math.abs(x - num((it.data || {}).montant)) < 1);
    const regInSal = {}; byType('regCompl').forEach((it) => { const d = it.data || {}; if (!d.inSalaire || samePens(it)) return; persons.forEach((p) => { const s = shareOf(it, p); if (s) regInSal[p] = (regInSal[p] || 0) + num(d.montant) * s; }); });
    persons.forEach((p) => {
      const sal = byType('salary').filter((it) => shareOf(it, p) > 0);
      if (!sal.length) return;
      const cp = colOf(p);
      let brut = 0, hs = 0, nd = 0, ax = 0, axDesc = '', fd = 0, i = 0, exempt = 0;
      sal.forEach((it) => {
        const d = it.data || {}; const b = num(d.brut);
        if (!(b > 0)) { if (!it.prevYear && (num(d.rts) || num(d.cotis))) warn.push(`Lohnbescheinigung${d.employer ? ' „' + d.employer + '“' : ''} ohne Bruttobetrag – wird nicht mitgerechnet. Bitte Bescheinigung neu einlesen oder Brutto eintragen.`); return; }
        if (d.exempt) { exempt += b - num(d.heuresSupp) - num(d.nuitDim) - num(d.autresExo) - num(d.cotis); per[p].gross += b; return; }
        const slot = i === 0 ? ['0701', '0702'] : i === 1 ? ['0705', '0706'] : ['0714', '0715'];
        add('N.' + col(cp, slot[0], slot[1]), b); if (i >= 2) set('A.0713', 'Weitere Arbeitgeber'); i++;
        brut += b; hs += num(d.heuresSupp); nd += num(d.nuitDim); ax += num(d.autresExo); if (num(d.autresExo) && d.autresExoDesc && !axDesc.includes(d.autresExoDesc)) axDesc = axDesc ? axDesc + ', ' + d.autresExoDesc : String(d.autresExoDesc); fd = Math.max(fd, num(d.fd));
        per[p].rts += num(d.rts); per[p].cisB += num(d.cis); per[p].co2B += num(d.co2); per[p].cissmB += num(d.cissm);
        per[p].cotis += num(d.cotis); per[p].regC += num(d.regCompl); per[p].gross += b;
        if (d.lieu && !C['A.' + col(cp, '0751', '0752')]) set('A.' + col(cp, '0751', '0752'), d.lieu);
      });
      { const mv = r2(Math.min(ax, regInSal[p] || 0)); if (mv > 0) { ax = r2(ax - mv); L('S', `Eigenbeiträge Zusatzrente ${mv.toFixed(2)} €: auf der Lohnbescheinigung als steuerfrei geführt – hier nicht als Befreiung, sondern in Feld 1605`, mv, 'Vordruck 100 Seite 15 B'); } }
      if (brut > 0) {
        per[p].salaried = true; per[p].prof = true;
        set('T.' + col(cp, '0718', '0719'), brut); set('T.' + col(cp, '0726', '0727'), brut);
        if (hs) set('N.' + col(cp, '0730', '0731'), hs); if (nd) set('N.' + col(cp, '0734', '0735'), nd); if (ax) { set('N.' + col(cp, '0738', '0739'), ax); set('A.0742', axDesc || 'Sonstige Befreiungen lt. Lohnbescheinigung'); }
        const base = brut - hs - nd - ax; const fo = Math.min(P.foSal, pos(base)); const fdd = Math.min(P.fdMax, fd, pos(base - fo));
        set('N.' + col(cp, '0743', '0744'), fo); if (fdd) set('N.' + col(cp, '0747', '0748'), fdd);
        const ded = hs + nd + ax + fo + fdd; set('T.' + col(cp, '0755', '0756'), ded);
        const net = r2(brut - ded); per[p].S = net; set('T.' + col(cp, '0759', '0760'), net);
        L('S', `Lohn ${p === 'A' ? 'Steuerpflichtiger' : 'Partner/in'}: brutto ${brut.toFixed(2)} − Befreiungen ${(hs + nd + ax).toFixed(2)} − Werbungskostenpauschale ${fo} − Fahrtkosten ${fdd.toFixed(2)}`, net, 'Vordruck 100 S, Felder 701–762');
      }
      if (exempt > 0) { per[p].exS = r2(exempt); add('N.' + col(cp, '0703', '0704'), exempt); set('T.' + col(cp, '0761', '0762'), exempt); L('S', `Steuerfreier Lohn (DBA) ${p}`, exempt, 'nur Progressionsvorbehalt'); }
      if (per[p].rts) set('N.' + col(cp, '1901', '1902'), per[p].rts);
    });
    // --- Renten (P) ---
    persons.forEach((p) => {
      const pen = byType('pension').filter((it) => shareOf(it, p) > 0); if (!pen.length) return; const cp = colOf(p);
      let brut = 0; pen.forEach((it, i) => { const d = it.data || {}; brut += num(d.brut); per[p].rtsP += num(d.rts); per[p].cotis += num(d.cotis); per[p].cipB += num(d.cip); if (i < 2) add('N.' + col(cp, i ? '0805' : '0801', i ? '0806' : '0802'), num(d.brut)); });
      const fo = Math.min(P.foPens, brut); set('T.' + col(cp, '0809', '0810'), brut); set('T.' + col(cp, '0848', '0849'), brut); set('N.' + col(cp, '0852', '0853'), fo);
      per[p].P = r2(brut - fo); set('T.' + col(cp, '0856', '0857'), per[p].P); if (per[p].rtsP) set('N.' + col(cp, '1903', '1904'), per[p].rtsP);
      L('P', `Renten ${p}: ${brut.toFixed(2)} − Pauschale ${fo}`, per[p].P, 'Vordruck 100 P');
    });
    // --- Gewerbe (C) / Freiberuf (I) ---
    persons.forEach((p) => {
      const cp = colOf(p);
      byType('commercial').forEach((it) => { const s = shareOf(it, p); if (!s) return; const d = it.data || {}; const b = r2((num(d.recettes) - num(d.depenses)) * s); per[p].C += b; per[p].indep += b; per[p].prof = true; per[p].cotis += num(d.cotis) * s; });
      if (per[p].C) { set('N.' + col(cp, '0501', '0502'), per[p].C); set('T.' + col(cp, '0525', '0526'), per[p].C); set('T.' + col(cp, '0532', '0533'), per[p].C); L('C', `Gewinn aus Gewerbebetrieb ${p}`, per[p].C, 'Feld 501; Vordruck 110 beilegen'); warn.push('Gewerbebetrieb: Vordruck 110 (Gewinnermittlung / Gewerbesteuer) zusätzlich einreichen. Gewerbesteuer-Freibetrag natürliche Personen 40.000 €.'); }
      let rec = 0, dep = 0;
      byType('liberal').forEach((it) => { const s = shareOf(it, p); if (!s) return; const d = it.data || {}; rec += num(d.recettes) * s; dep += num(d.depenses) * s; per[p].cotis += num(d.cotis) * s; });
      // Sitzungsgelder (Gemeinderat, beratende Kommissionen …): Rundschreiben L.I.R. Nr. 91/1 – Gewinn aus freiem Beruf, Veranlagung über die Erklärung.
      // Abzug für Auslagen pauschal 15 € je Sitzung, höchstens 45 € im Monat und 540 € im Jahr (insgesamt je Person), oder tatsächliche Kosten mit Belegen.
      let jb = 0, jf = 0, jr = 0;
      byType('jetons').forEach((it) => { const s = shareOf(it, p); if (!s) return; const d = it.data || {}; const b = num(d.brut) * s; if (!(b > 0)) return; jb += b; jf += Math.min(num(d.frais) * s, b); jr += num(d.rts) * s; });
      jb = r2(jb); jf = r2(jf);
      if (jf > P.jetonsMax && !byType('jetons').some((it) => it.data && it.data.fraisReels)) warn.push(`Sitzungsgelder: Pauschalabzug ${jf.toFixed(2)} € liegt über dem Jahreshöchstbetrag von ${P.jetonsMax} € (15 € je Sitzung, max. 45 € im Monat). Höhere Kosten nur mit Belegen.`);
      const bl = r2(rec - dep), bj = r2(jb - jf);
      if (rec || dep) { set('N.' + col(cp, '0605', '0606'), rec); set('N.' + col(cp, '0609', '0610'), dep); per[p].indep += bl; per[p].prof = true; L('I', `Freiberufliche Einkünfte ${p}: Einnahmen ${rec.toFixed(2)} − Ausgaben ${dep.toFixed(2)}`, bl, 'Felder 605/609; Vordruck 152 für Ausgaben'); }
      if (jb) { set('N.' + col(cp, '0621', '0622'), jb); if (jf) set('N.' + col(cp, '0625', '0626'), jf); L('I', `Sitzungsgelder ${p === 'A' ? 'Steuerpflichtiger' : 'Partner/in'}: brutto ${jb.toFixed(2)} − Abzug für Auslagen ${jf.toFixed(2)}`, bj, 'Vordruck 100 Seite 6, Abschnitt D (Felder 621–628); Bescheinigung beilegen'); if (jr) warn.push(`Sitzungsgelder: einbehaltene Steuer ${r2(jr).toFixed(2)} € wird nicht automatisch angerechnet – bitte auf Seite 19 des Vordrucks von Hand eintragen.`); }
      if (rec || dep || jb) { const b = r2(bl + bj); per[p].I = b; set('T.' + col(cp, '0629', '0630'), b); set('T.' + col(cp, '0641', '0642'), b); set('T.' + col(cp, '0648', '0649'), b); }
    });
    // --- Kapitalvermögen (CM) ---
    const cmBox = { lux_div: ['0901', '0902', true], dtt_div: ['0903', '0904', true], dtt_other: ['0903', '0904', false], nondtt: ['0907', '0908', false], lux_fund: ['0911', '0912', false], interest: ['0915', '0916', false], other: ['0919', '0920', false] };
    const cmNetRaw = {}, cmTot = {}, cmFees = {}, cmDed = {};
    /* ausländische Quellensteuer: bh auf zur Hälfte befreite Dividenden (Bruttoerträge rh), bf auf voll steuerpflichtige Erträge aus Abkommensstaaten (rf), bn aus Staaten ohne Abkommen (rn); lx = übrige Kapitalerträge nach Befreiung */
    const fx = { bh: 0, rh: 0, bf: 0, rf: 0, bn: 0, rn: 0, lx: 0 };
    persons.forEach((p) => {
      const cp = colOf(p); let tot = 0, fees = 0;
      byType('capital').forEach((it) => {
        const s = shareOf(it, p); if (!s) return; const d = it.data || {}; const k = cmBox[d.kind] ? d.kind : 'dtt_div'; const [a, b, exo50] = cmBox[k];
        const g = num(d.gross) * s; const v = exo50 ? g * .5 : g; add('N.' + col(cp, a, b), v); tot += v; fees += num(d.fees) * s;
        per[p].whtLux += num(d.whtLux) * s; const fw = num(d.whtForeign) * s;
        if (k === 'nondtt') { per[p].foreignNon += fw; fx.bn += fw; fx.rn += g; }
        else if (k === 'dtt_div' || k === 'dtt_other') { const cap = Math.min(fw, g * (d.dttRate === undefined || d.dttRate === '' ? .15 : num(d.dttRate) / 100)); per[p].foreign += fw; per[p].foreignCap += cap; if (exo50) { fx.bh += cap; fx.rh += g; } else { fx.bf += cap; fx.rf += g; } }
        else fx.lx += v;
      });
      if (tot) { cmTot[p] = tot; cmFees[p] = fees; }
    });
    { /* Werbungskosten-Pauschale 25 €; bei Zusammenveranlagung verdoppelt (50 €), auch wenn nur einer der beiden Kapitalerträge hat (Art. 107 L.I.R., Vordruck 100 Seite 9) */
      const have = persons.filter((p) => cmTot[p] !== undefined);
      have.forEach((p) => { const cp = colOf(p); const tot = cmTot[p]; set('T.' + col(cp, '0923', '0924'), tot); const fo = Math.max(collective && have.length === 1 ? 2 * P.cmForfait : P.cmForfait, cmFees[p]); cmDed[p] = Math.min(fo, tot); set('N.' + col(cp, '0927', '0928'), cmDed[p]); cmNetRaw[p] = pos(tot - cmDed[p]); });
    }
    { // Freibetrag 1.500 € (verdoppelt bei Zusammenveranlagung)
      const capTotal = collective ? 2 * P.cmExo : P.cmExo; let used = 0; const ex = {};
      persons.forEach((p) => { if (cmNetRaw[p] === undefined) return; ex[p] = Math.min(cmNetRaw[p], P.cmExo); used += ex[p]; });
      persons.forEach((p) => { if (cmNetRaw[p] === undefined) return; const extra = Math.min(cmNetRaw[p] - ex[p], capTotal - used); if (extra > 0) { ex[p] += extra; used += extra; } });
      persons.forEach((p) => { if (cmNetRaw[p] === undefined) return; const cp = colOf(p); set('N.' + col(cp, '0931', '0932'), ex[p]); cmDed[p] = (cmDed[p] || 0) + ex[p]; per[p].CM = r2(cmNetRaw[p] - ex[p]); set('N.' + col(cp, '0935', '0936'), per[p].CM); L('CM', `Kapitaleinkünfte ${p} (nach 50 %-Befreiung, Pauschale, Freibetrag ${ex[p].toFixed(0)} €)`, per[p].CM, 'Vordruck 100 CM'); if (per[p].whtLux) set('N.' + col(cp, '1905', '1906'), per[p].whtLux); });
    }
    // --- Vermietung (L) ---
    const rentals = [];
    byType('rental').forEach((it) => {
      const R = rental(it); const d = it.data || {};
      rentals.push({ id: it.id, label: d.adresse || 'Mietobjekt', R, it });
      // der letzte Miteigentümer erhält den Rest: Summe der Anteile = Nettoergebnis, kein Rundungscent
      let rest = R.net; const owners = persons.filter((p) => shareOf(it, p) > 0); const full = Math.abs(owners.reduce((x, p) => x + shareOf(it, p), 0) - 1) < 1e-9;
      persons.forEach((p) => { const s = shareOf(it, p); if (!s) return; const cp = colOf(p); const last = full && p === owners[owners.length - 1]; const v = last ? r2(rest) : r2(R.net * s); rest -= v; if (d.exempt) { per[p].exL += v; add('N.' + col(cp, '1003', '1004'), v); } else { per[p].L += v; add('N.' + col(cp, '1001', '1002'), v); } });
      L('L', `Vermietung ${d.adresse || ''}: Mieten ${R.loyers.toFixed(2)} − Kosten ${R.frais.toFixed(2)} (davon AfA ${R.amort.toFixed(2)}, Zinsen ${R.interets.toFixed(2)})`, R.net, 'Anlage 190/210 → Feld 1001/1002');
      if (R.hint) tips.push({ text: R.hint, amount: R.hintAmount || 0 });
    });
    // Eigenheim-Schuldzinsen (L2)
    const homes = byType('homeLoan');
    if (homes.length) {
      // Haushaltspersonen für Höchstbetrag
      const nPers = (collective ? 2 : 1) + nKids;
      const groups = {};
      // Alle Kredite für dieselbe Wohnung teilen sich EINEN Höchstbetrag. Kredite ohne eigene Angabe zu Wohnung/Jahr (z. B. frisch eingelesene Zinsbescheinigungen)
      // gehören zur ersten Wohnung, statt eine zweite Gruppe mit eigenem Höchstbetrag zu bilden.
      const ref = (homes.find((it) => it.data && it.data.annee) || homes[0]).data || {};
      homes.forEach((it) => { const d = it.data || {}; const own = d.habitation && ref.habitation && d.habitation !== ref.habitation; const key = (d.habitation || ref.habitation || 'Wohnung A') + '|' + (d.annee || (own ? '' : ref.annee) || ''); (groups[key] = groups[key] || []).push(it); });
      let lineNo = 0;
      /* Steuerfreie Zinsvergütung des Arbeitgebers (Lohnbescheinigung) kürzt die abziehbaren Zinsen der eigenen Wohnung – außer sie steht schon von Hand als Zuschuss beim Kredit */
      let bonifLeft = byType('salary').reduce((s, it) => { const d = it.data || {}; const b = num(d.bonifInt); return s + (b > 0 ? (d.bonifHabit === undefined || d.bonifHabit === '' || d.bonifHabit === null ? b : Math.min(b, pos(num(d.bonifHabit)))) : 0); }, 0);
      if (bonifLeft > 0 && homes.reduce((s, it) => s + num((it.data || {}).subvention), 0) >= bonifLeft - 0.005) bonifLeft = 0;
      const effSub = new Map(); homes.slice().sort((a, b) => num((b.data || {}).interets) - num((a.data || {}).interets)).forEach((it) => { const d = it.data || {}; const room = pos(num(d.interets) - num(d.subvention)); const a = Math.min(bonifLeft, room); bonifLeft = r2(bonifLeft - a); effSub.set(it, num(d.subvention) + a); });
      Object.entries(groups).forEach(([key, arr], gi) => {
        const d0 = (arr.find((it) => it.data && it.data.annee) || arr[0]).data || {}; const hc = habitCap(d0.annee);
        const capTotal = hc.cap === Infinity ? Infinity : hc.cap * nPers;
        let intTotal = 0; arr.forEach((it) => { const d = it.data || {}; intTotal += pos(num(d.interets) - effSub.get(it)) * persons.reduce((s, p) => s + shareOf(it, p), 0); });
        const ded = Math.min(intTotal, capTotal);
        const factor = intTotal ? ded / intTotal : 0;
        let assigned = 0;
        arr.forEach((it) => {
          const d = it.data || {}; const base = ['1033', '1038', '1043'][lineNo];
          persons.forEach((p) => { const s = shareOf(it, p); if (!s) return; const cp = colOf(p); const v = r2(pos(num(d.interets) - effSub.get(it)) * s * factor); assigned += v; const tp = collective ? persons[0] : p; per[tp].L -= v; add('N.' + col(colOf(tp), '1021', '1022'), -v); /* bei Zusammenveranlagung steht der ganze Abzug in der ersten Spalte – für die Steuer zählt nur die Summe */ /* im Vordruck negativ (1029 addiert) */ if (base) add('N.' + col(cp, String(+base + 3).padStart(4, '0'), String(+base + 4).padStart(4, '0')), r2(pos(num(d.interets) - num(d.subvention)) * s)); });
          if (base) { set('A.' + base, d.banque || ''); set('A.' + String(+base + 1).padStart(4, '0'), d.relation || 'Erwerb/Bau Eigenheim'); set('N.' + String(+base + 2).padStart(4, '0'), num(d.dette)); }
          lineNo++;
        });
        { const diff = r2(ded - assigned); if (diff && Math.abs(diff) < 0.05) { const p0 = persons[0]; per[p0].L -= diff; add('N.' + col(colOf(p0), '1021', '1022'), -diff); } }      // Rundungscent: Summe der Spalten = abziehbarer Betrag
        if (gi === 0) {
          // Die selbst bewohnte Wohnung ist die Anschrift des Haushalts: fehlende Teile (v. a. die Hausnummer) von dort übernehmen, wenn die Straße dieselbe ist
          const ad = hh.adresse || {}; const nz = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const same = !d0.rue || (!!nz(ad.rue) && (nz(d0.rue).includes(nz(ad.rue)) || nz(ad.rue).includes(nz(d0.rue))));
          set('A.1048', d0.localite || (same ? ad.localite : '') || ''); { const lead = (x) => (String(x || '').match(/^\s*(\d+\s?[a-zA-Z]?)\s*[, ]\s*\D/) || [])[1] || ''; set('A.1049', d0.numero || lead(d0.rue) || (same ? (ad.numero || lead(ad.rue)) : '') || ''); } set('A.1050', d0.rue || ad.rue || ''); if (d0.annee) set('D.1051', d0.dispo && String(d0.dispo).slice(0, 4) === String(d0.annee) ? fmtDate(d0.dispo) : `01/01/${d0.annee}`);      /* genaues Datum aus dem Vorjahr, sonst der 1.1. des Jahres */
        }
        if (gi === 1) { set('A.1052', d0.localite || ''); set('A.1054', d0.rue || ''); if (d0.annee) set('D.1055', `01/01/${d0.annee}`); }
        L('L', `Eigenheim ${d0.habitation || ''}: Schuldzinsen ${intTotal.toFixed(2)} €, ${hc.label} × ${nPers} Personen`, -ded, intTotal > ded ? `nicht abziehbar: ${(intTotal - ded).toFixed(2)} €` : 'voll abgezogen');
      });
    }
    persons.forEach((p) => { const cp = colOf(p); if (C['N.' + col(cp, '1001', '1002')] !== undefined || C['N.' + col(cp, '1021', '1022')] !== undefined) set('T.' + col(cp, '1029', '1030'), per[p].L); });
    // --- Sonstige Einkünfte (D): Spekulationsgewinne ---
    persons.forEach((p) => {
      const cp = colOf(p); let g = 0; byType('speculation').forEach((it) => { const s = shareOf(it, p); if (s) g += num((it.data || {}).gain) * s; });
      if (!g) return; if (g > 0 && g < P.specExo) { L('D', `Spekulationsgewinn ${p} ${g.toFixed(2)} € < 500 € → steuerfrei`, 0); return; }
      per[p].D = r2(g); set('N.' + col(cp, '1109', '1110'), g); set('T.' + col(cp, '1133', '1134'), g); L('D', `Spekulationsgewinne ${p} (Haltedauer ≤ 6 Monate)`, g, 'Vordruck 700 beilegen');
    });
    // --- Summe der Einkünfte ---
    const catMap = [['C', '2001', '2002'], ['A', '2005', '2006'], ['I', '2009', '2010'], ['S', '2013', '2014'], ['P', '2017', '2018'], ['CM', '2021', '2022'], ['L', '2025', '2026'], ['D', '2029', '2030']];
    let totalNet = 0; const totP = {};
    persons.forEach((p) => { const cp = colOf(p); let t = 0; catMap.forEach(([k, a, b]) => { if (per[p][k]) { set('T.' + col(cp, a, b), per[p][k]); t += per[p][k]; } }); totP[p] = r2(t); set('T.' + col(cp, '2033', '2034'), t); totalNet += t; });
    totalNet = r2(totalNet);
    const exemptTotal = r2(persons.reduce((s, p) => s + per[p].exS + per[p].exL + per[p].exOther, 0));
    persons.forEach((p) => { const cp = colOf(p); const ex = per[p].exS + per[p].exL; if (ex) set('T.' + col(cp, '2035', '2036'), ex); });

    const totP_any = () => persons.some((p) => ['S', 'P', 'C', 'I', 'CM', 'L', 'D'].some((k) => per[p][k]));
    // --- Sonderausgaben (DS) ---
    const nPersDS = (collective ? 2 : 1) + nKids;
    let insLines = 0, intLines = 0, sumIns = { A: 0, B: 0 };
    /* Betrag auf die beiden Spalten verteilen: die zweite Spalte bekommt den Rest, damit die Summe centgenau dem Beleg entspricht (538,63 → 269,32 + 269,31) */
    const splitCols = (it, v) => { const out = {}; const ps = persons.filter((p) => shareOf(it, p)); let rest = r2(v); ps.forEach((p, i) => { const x = i === ps.length - 1 ? rest : r2(v * shareOf(it, p)); out[colOf(p)] = (out[colOf(p)] || 0) + x; rest = r2(rest - x); }); return out; };
    byType('consumerLoan').forEach((it) => { const d = it.data || {}; const sp = splitCols(it, num(d.interets)); Object.keys(sp).forEach((c) => { sumIns[c] += sp[c]; }); const base = 1401 + intLines * 5; if (intLines < 7) { set('A.' + base, d.creancier || ''); set('A.' + (base + 1), d.relation || 'Konsumkredit'); if (d.dette !== undefined && d.dette !== '') set('N.' + (base + 2), num(d.dette)); Object.keys(sp).forEach((c) => add('N.' + (c === 'A' ? base + 3 : base + 4), sp[c])); } intLines++; });
    /* Versicherungen: 8 Formularzeilen. Bei mehr Verträgen je Bescheinigung (gleicher Versicherer, gleicher Beleg) eine Zeile, notfalls je Versicherer – die Summen bleiben gleich */
    { let rowsI = byType('insurance').map((it) => { const d = it.data || {}; const sp = splitCols(it, num(d.prime)); Object.keys(sp).forEach((c) => { sumIns[c] += sp[c]; }); return { comp: d.compagnie || '', risque: d.risque || '', sp, k1: String(d.compagnie || '').toLowerCase().trim() + '|' + (it.docId || it.id), k2: String(d.compagnie || '').toLowerCase().trim(), n: 1 }; });
      const merge = (rows, key) => { const m = new Map(); rows.forEach((r) => { const g = m.get(r[key]); if (!g) { m.set(r[key], Object.assign({}, r, { sp: Object.assign({}, r.sp) })); return; } g.n += r.n; Object.keys(r.sp).forEach((c) => { g.sp[c] = r2((g.sp[c] || 0) + r.sp[c]); }); g.risque = `${g.n} Verträge laut Bescheinigung`; }); return [...m.values()]; };
      /* nur so viel zusammenfassen wie nötig: zuerst die Bescheinigung mit den meisten Zeilen */
      for (const key of ['k1', 'k2']) { while (rowsI.length > 8) { const cnt = {}; rowsI.forEach((r) => { cnt[r[key]] = (cnt[r[key]] || 0) + 1; }); const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (!top || cnt[top] < 2) break; const grp = rowsI.filter((r) => r[key] === top); const take = grp.slice(-Math.min(grp.length, rowsI.length - 8 + 1)); const at = rowsI.indexOf(take[0]); const g = merge(take, key)[0]; rowsI = rowsI.filter((r) => !take.includes(r)); rowsI.splice(Math.min(at, rowsI.length), 0, g); } }
      rowsI.forEach((r) => { const base = 1436 + insLines * 4; if (insLines < 8) { set('A.' + base, r.comp); set('A.' + (base + 1), r.risque); Object.keys(r.sp).forEach((c) => add('N.' + (c === 'A' ? base + 2 : base + 3), r.sp[c])); } insLines++; }); }
    const insTotal = r2(sumIns.A + sumIns.B); const plafIns = P.plafondAssur * nPersDS; const insDed = Math.min(insTotal, plafIns);
    if (insTotal) { set('T.1468', sumIns.A); if (sumIns.B) set('T.1469', sumIns.B); set('N.1470', plafIns); set('N.1471', insDed); L('DS', `Versicherungsprämien + Konsumkreditzinsen ${insTotal.toFixed(2)} € (Höchstbetrag 672 € × ${nPersDS})`, insDed); if (insTotal < plafIns) tips.push({ text: `Höchstbetrag Versicherungen/Konsumkreditzinsen nicht ausgeschöpft: noch ${fmtE(plafIns - insTotal)} abziehbar (Haftpflicht, Leben, Unfall, Zusatzkranken, Restschuld).`, amount: plafIns - insTotal }); }
    // freiwillige Beiträge
    let vol = { A: 0, B: 0 }; byType('volontaire').forEach((it) => persons.forEach((p) => { const s = shareOf(it, p); if (s) vol[colOf(p)] += num((it.data || {}).montant) * s; }));
    if (vol.A) set('N.1501', vol.A); if (vol.B) set('N.1502', vol.B); const volT = vol.A + vol.B; if (volT) L('DS', 'Freiwillige Sozialversicherungsbeiträge', volT);
    // Prévoyance-vieillesse (111bis)
    /* Altersvorsorge (Art. 111bis): Der Vordruck hat zwei Zeilen mit je einer Spalte für beide Personen. Bei mehr als zwei Verträgen kommen Verträge mit gleichem Beginn in eine Zeile (z. B. je ein Vertrag der beiden Partner), der Rest in die zweite. */
    let prev = { A: 0, B: 0 };
    { const pv = byType('prevoyance'); let groups = pv.map((it) => [it]);
      if (pv.length > 2) { const m = new Map(); pv.forEach((it) => { const k = (it.data && it.data.debut) || 'x' + String((it.data && it.data.compagnie) || '').split(' ')[0].toLowerCase(); if (!m.has(k)) m.set(k, []); m.get(k).push(it); }); groups = Array.from(m.values()); if (groups.length > 2) groups = [groups[0], [].concat(...groups.slice(1))]; }
      pv.forEach((it) => { const d = it.data || {}; persons.forEach((p) => { const sh = shareOf(it, p); if (sh) prev[colOf(p)] += num(d.montant) * sh; }); });
      groups.slice(0, 2).forEach((g, gi) => { const base = 1503 + gi * 5; const d0 = g[0].data || {}; const names = g.map((it) => String((it.data || {}).compagnie || '')); const head = names[0].split(' · ')[0]; const nos = names.map((n) => (n.match(/\d{2}\/\d{5,}/) || [''])[0]).filter(Boolean);
        set('A.' + base, g.length === 1 ? names[0] : (names.every((n) => n.split(' · ')[0] === head) && nos.length === g.length ? head + ' · ' + nos.slice().sort().join(' + ') : names.join(' + '))); if (d0.debut) set('D.' + (base + 1), fmtDate(d0.debut)); { const fins = g.map((it) => (it.data || {}).fin).filter(Boolean).sort(); if (fins.length) set('D.' + (base + 2), fmtDate(fins[fins.length - 1])); }
        g.forEach((it) => persons.forEach((p) => { const sh = shareOf(it, p); if (sh) add('N.' + (colOf(p) === 'A' ? base + 3 : base + 4), num((it.data || {}).montant) * sh); })); }); }
    const prevDed = { A: Math.min(prev.A, P.prevoyance), B: Math.min(prev.B, P.prevoyance) };
    if (prev.A || prev.B) { set('T.1513', prev.A); if (prev.B) set('T.1514', prev.B); set('N.1527', prevDed.A); if (collective) set('N.1528', prevDed.B); L('DS', 'Private Altersvorsorge (Art. 111bis, max. 3.200 €/Person)', prevDed.A + prevDed.B); }
    persons.forEach((p) => { const used = prev[colOf(p)]; if (used < P.prevoyance && totP_any()) tips.push({ text: `Private Altersvorsorge (Art. 111bis) ${p === 'A' ? (state.hh?.A?.prenom || 'Steuerpflichtiger') : (state.hh?.B?.prenom || 'Partner/in')}: ${fmtE(P.prevoyance - used)} des Höchstbetrags von 3.200 € ungenutzt.`, amount: P.prevoyance - used }); });
    // Bausparen
    // Bausparbeiträge (Art. 111 L.I.R.): Der Vordruck hat vier Zeilen. Bei mehr Verträgen werden Verträge derselben Kasse und desselben Unterzeichners
    // in einer Zeile zusammengefasst, damit die Summe im Formular alle Beiträge enthält.
    let ep = { A: 0, B: 0 }; let epRows = byType('epargneLogement').map((it) => { const d = it.data || {}; const r = { caisse: d.caisse || '', sous: String(d.souscripteur || '').replace(/\D/g, ''), debut: d.debut || '', A: 0, B: 0, n: 1 }; persons.forEach((p) => { const s = shareOf(it, p); if (s) r[colOf(p)] += num(d.montant) * s; }); return r; }).filter((r) => r.A || r.B);
    const mergeRows = (rows, key) => { const out = []; rows.forEach((r) => { const k = key(r); const o = k !== null && out.find((x) => x.k === k); if (o) { o.A += r.A; o.B += r.B; o.n += r.n; if (r.debut && (!o.debut || r.debut < o.debut)) o.debut = r.debut; } else out.push(Object.assign({ k }, r)); }); return out; };
    if (epRows.length > 4) epRows = mergeRows(epRows, (r) => r.caisse.toLowerCase() + '|' + r.sous);
    if (epRows.length > 4) { const rest = mergeRows(epRows.slice(3), () => 'rest')[0]; rest.caisse = 'Weitere Verträge (siehe Beiblatt)'; rest.sous = ''; rest.debut = ''; rest.n = 1; epRows = epRows.slice(0, 3).concat([rest]); }
    epRows.forEach((r, i) => { const base = 1529 + i * 5; ep.A += r.A; ep.B += r.B; set('A.' + base, r.caisse + (r.n > 1 ? ` (${r.n} Verträge)` : '')); if (r.sous) set('F.' + (base + 1), r.sous); if (r.debut) set('D.' + (base + 2), fmtDate(r.debut)); if (r.A) set('N.' + (base + 3), r.A); if (r.B) set('N.' + (base + 4), r.B); });
    ep.A = r2(ep.A); ep.B = r2(ep.B);
    let epDed = { A: 0, B: 0 };
    if (ep.A || ep.B) {
      // Höchstbetrag: 1.344 € je Person, wenn der jüngste erwachsene Unterzeichner am 1.1. höchstens 40 Jahre alt ist, sonst 672 € –
      // vervielfacht für den zusammen veranlagten Partner und jedes Kind im Haushalt. Es ist EIN Höchstbetrag für den Haushalt, nicht je Spalte.
      const ageOf = (p) => { const per = state.hh?.[p] || {}; const b = per.naissance || birthFromMatricule(per.matricule); return ageAt(b, 2025, 1, 1); };
      const ages = persons.map(ageOf).filter((a) => a !== null && a >= 18); const young = ages.length > 0 && Math.min.apply(null, ages) <= 40;
      const unit = young ? P.epLogJung : P.epLog, heads = persons.length + nKids, capTotal = unit * heads, tot = ep.A + ep.B, ded = Math.min(tot, capTotal);
      epDed.A = tot ? r2(ded * ep.A / tot) : 0; epDed.B = r2(ded - epDed.A);
      set('T.1549', ep.A); if (ep.B) set('T.1550', ep.B); set('N.1551', epDed.A); if (collective) set('N.1552', epDed.B);
      L('DS', `Bausparbeiträge ${tot.toFixed(2)} €, Höchstbetrag ${heads} × ${unit} € = ${capTotal} € (${young ? 'jüngster Erwachsener am 1.1. höchstens 40 Jahre' : 'über 40 Jahre'}, je Person im Haushalt)`, epDed.A + epDed.B, 'Art. 111 L.I.R.; Vordruck 100 Felder 1529–1552');
      if (tot > capTotal + 0.005) tips.push(`Bausparbeiträge: ${r2(tot - capTotal).toFixed(2)} € liegen über dem Höchstbetrag von ${capTotal} € und wirken sich nicht aus.`);
    }
    const ds1 = r2(insDed + volT + prevDed.A + (collective ? prevDed.B : 0) + epDed.A + epDed.B);
    const bothSal = collective && persons.every((p) => per[p].salaried);
    const forfait = bothSal ? 2 * P.dsForfait : P.dsForfait;
    const ds1Final = Math.max(ds1, forfait);
    set('T.1553a', ds1); set('N.1554', ds1Final);
    L('DS', `Sonderausgaben mit Mindestpauschale (${forfait} €)`, ds1Final, ds1 < forfait ? 'Pauschale greift' : 'tatsächliche Beträge > Pauschale');
    // Pflichtbeiträge
    persons.forEach((p) => { const cp = colOf(p); if (per[p].cotis) set('N.' + col(cp, '1601', '1602'), per[p].cotis); });
    const cotisT = r2(persons.reduce((s, p) => s + per[p].cotis, 0)); if (cotisT) L('DS', 'Pflichtbeiträge Sozialversicherung (lt. Bescheinigungen)', cotisT);
    // Zusatzrente Arbeitnehmerbeiträge
    byType('regCompl').forEach((it) => { if (samePens(it)) return; persons.forEach((p) => { const s = shareOf(it, p); if (s) per[p].regC += num((it.data || {}).montant) * s; }); });
    let regT = 0; persons.forEach((p) => { const cp = colOf(p); const v = Math.min(per[p].regC, P.regCompl); if (per[p].regC) { set('N.' + col(cp, '1605', '1606'), v); regT += v; } });
    if (regT) L('DS', 'Eigenbeiträge betriebliche Zusatzrente (max. 1.200 €)', regT);
    // Spenden
    let dons = { A: 0, B: 0 }, donLine = 0; byType('don').forEach((it) => { const d = it.data || {}; persons.forEach((p) => { const s = shareOf(it, p); if (s) dons[colOf(p)] += num(d.montant) * s; }); const base = 1615 + donLine * 3; if (donLine < 6) { set('A.' + base, d.beneficiaire || ''); persons.forEach((p) => { const s = shareOf(it, p); if (s) add('N.' + (colOf(p) === 'A' ? base + 1 : base + 2), num(d.montant) * s); }); } donLine++; });
    const donT = dons.A + dons.B; let donDed = 0;
    if (donT) { set('N.1633', dons.A); if (dons.B) set('N.1634', dons.B); donDed = donT < P.donMin ? 0 : Math.min(donT, P.donPct * pos(totalNet), P.donMax); L('DS', `Spenden ${donT.toFixed(2)} € (min. 120 €, max. 20 % der Einkünfte)`, donDed); if (donT < P.donMin) warn.push('Spenden unter 120 € insgesamt sind nicht abziehbar.'); }
    let pertes = 0; byType('pertes').forEach((it) => pertes += num((it.data || {}).montant)); if (pertes) { set('N.1635', pertes); L('DS', 'Verlustvortrag', pertes); }
    const dsTotal = r2(ds1Final + cotisT + regT + donDed + pertes);
    set('T.1639', dsTotal); set('T.2037', dsTotal); // 2037 ist Formelfeld
    const revImp = r2(totalNet - dsTotal); set('T.2038', revImp);
    L('TOT', 'Summe der Einkünfte', totalNet); L('TOT', 'Sonderausgaben gesamt', -dsTotal); L('TOT', 'Einkommen (revenu imposable, Feld 2038)', revImp);

    // --- Steuerklasse ---
    const nMod = kidsHH.filter((k) => k.modA !== false).length; // Kinder mit Steuerermäßigung im Haushalt
    let cls = '1';
    if (collective) cls = '2';
    else {
      const p = persons[0]; const pp = state.hh?.[p] || {};
      const age = ageAt(pp.naissance || birthFromMatricule(pp.matricule), 2025, 1, 1);
      // Gemeinsame Kinder: nur der Elternteil, dem die Steuerermäßigung (Kindergeld-Empfänger) zusteht, erhält 1a (ACD, Partenariat)
      const myKids = kidsHH.filter((k) => (k.attributaire || 'A') === p || k.attributaire === 'AB');
      const marriedIndiv = hh.regime === 'married' || hh.etatCivil === 'marie';
      if (!marriedIndiv && (myKids.length || hh.etatCivil === 'veuf')) cls = '1a';
      if (age !== null && age > 64) cls = '1a';
    }
    if (hh.classeManuelle && hh.classeManuelle !== 'auto') cls = hh.classeManuelle;

    // --- Abzüge vom Einkommen (Verwaltung) ---
    let abat = 0;
    // Kinderbetreuung / Haushaltshilfe: Pauschale
    let garde = 0, gardeReal = 0, gardeMonths = 0;
    /* Rechnungen je Monat (Chèque-Service): Pauschale höchstens 450 € je Monat und nie mehr als die in diesem Monat selbst bezahlten Kosten (Rundschreiben L.I.R. 127/1bis) */
    const perMonth = {}; let gardeCap = 0;
    byType('childcare').forEach((it) => { const d = it.data || {}; if (Array.isArray(d.factures) && d.factures.length) { d.factures.forEach((f) => { const m = f.mois || 'x'; perMonth[m] = (perMonth[m] || 0) + num(f.parents); gardeReal += num(f.parents); }); return; } const a = num(d.annuel) || num(d.mensuel) * num(d.mois || 12); gardeReal += a; gardeMonths = Math.max(gardeMonths, num(d.mois || 12)); gardeCap += Math.min(a, P.gardeMois * num(d.mois || 12)); });
    { const ms = Object.keys(perMonth); if (ms.length) { gardeMonths = Math.max(gardeMonths, ms.length); ms.forEach((m) => { gardeCap += Math.min(perMonth[m], P.gardeMois); }); } }
    gardeReal = r2(gardeReal);
    if (gardeReal) {
      garde = Math.min(gardeReal, P.garde, gardeCap);
      const it0 = byType('childcare')[0]; const d0 = it0.data || {};
      set('C.1715', true); set('A.1716', d0.prestataire || 'Maison relais / Crèche'); set('N.1718', r2(gardeReal / Math.max(1, gardeMonths))); set('N.1720', gardeMonths); set('N.1722', gardeReal);
      abat += garde; L('CE', `Kinderbetreuung/Haushaltshilfe: Kosten ${gardeReal.toFixed(2)} € → Pauschale (max. 450 €/Monat, 5.400 €/Jahr)`, -garde, 'Feld 1715–1723; nur Kinder < 14 J. am 1.1.2025');
      const tooOld = kidsHH.filter((k) => { const a = ageAt(k.naissance || birthFromMatricule(k.matricule), 2025, 1, 1); return a !== null && a >= 14; }); if (tooOld.length === kidsHH.length && kidsHH.length) warn.push('Kinderbetreuungspauschale nur für Kinder unter 14 Jahren am 1.1.2025.');
    }
    // Außergewöhnliche Belastungen (Art. 127)
    let ceAmt = 0; byType('extraCharge').forEach((it) => ceAmt += num((it.data || {}).montant));
    let ceAbat = 0; if (ceAmt) { const th = ceThreshold(revImp, cls, nMod); ceAbat = r2(pos(ceAmt - th * revImp)); set('C.1701', true); set('N.1702', ceAmt); byType('extraCharge').slice(0, 4).forEach((it, i) => set('A.' + (1704 + i), `${(it.data || {}).description || 'Belastung'}: ${num((it.data || {}).montant).toFixed(2)} €`)); abat += ceAbat; L('CE', `Außergewöhnliche Belastungen ${ceAmt.toFixed(2)} € − zumutbare Belastung ${(th * 100).toFixed(0)} % von ${revImp.toFixed(0)} €`, -ceAbat, 'Art. 127 L.I.R.'); }
    // Kinder außerhalb des Haushalts (Art. 127bis)
    let hors = 0; byType('childOutside').forEach((it, i) => { const d = it.data || {}; const v = Math.min(num(d.montant), P.enfHors); hors += v; const b = [1725, 1728, 1731][i]; if (b) { set('C.1724', true); set('A.' + b + 'a', d.nom || ''); set('A.' + b + 'b', d.prenom || ''); set('N.' + (b + 1), num(d.montant)); } });
    if (hors) { abat += hors; L('CE', 'Unterhalt für Kinder außerhalb des Haushalts (max. 5.424 €/Kind)', -hors); }
    // Abattement extra-professionnel
    let aep = 0; if (collective && persons.every((p) => per[p].prof)) { aep = P.aep; abat += aep; L('CE', 'Abattement extra-professionnel (beide Partner berufstätig)', -aep, 'Art. 129b L.I.R.'); }
    const ria = r2(pos(revImp - abat));
    L('TOT', 'Bereinigtes zu versteuerndes Einkommen (revenu imposable ajusté)', ria);

    // --- Steuer ---
    /* Ausländische Quellensteuer nach Rundschreiben L.I.R. 115/8: angerechnet wird höchstens die Luxemburger Steuer, die auf diese Erträge entfällt; vom nicht anrechenbaren Rest ist bei zur Hälfte befreiten Dividenden die Hälfte, sonst alles als Werbungskosten abziehbar. Schritt a) (opt.pre) ermittelt den Gesamtsteuersatz. */
    const fxB = fx.bh + fx.bf + fx.bn; let fxI = 0, fxD = 0, fxRate = 0;
    if (fxB > 0) {
      if (opt && opt.pre) fxD = fx.bh / 2 + fx.bf + fx.bn;
      else {
        fxRate = Math.min(.6, pos(compute(state, scope, { pre: true }).summary.fxRate));
        const parts = foreignCredit(fx, persons.reduce((a, p) => a + (cmDed[p] || 0), 0), fxRate); fxI = parts.i; fxD = parts.d;
      }
    }
    const riaTax = r2(pos(ria - fxD));
    if (fxD && !(opt && opt.pre)) L('TOT', 'Nicht anrechenbare ausländische Quellensteuer, als Werbungskosten abziehbar (Rundschreiben L.I.R. 115/8)', -r2(fxD));
    const T = impot(riaTax, cls, exemptTotal);
    if (opt && opt.pre) fxRate = totalNet - fxD > 0 ? T.total / (totalNet - fxD) : 0;
    L('TAX', `Einkommensteuer Klasse ${cls}${exemptTotal ? ' (Progressionsvorbehalt ' + exemptTotal.toFixed(0) + ' €)' : ''} auf ${T.r} €`, T.base);
    L('TAX', `Beitrag Beschäftigungsfonds ${(T.feRate * 100).toFixed(0)} %`, T.fe);
    // Steuerkredite (rückzahlbar)
    let credDue = 0, credPaid = 0; const credLines = [];
    persons.forEach((p) => {
      const nm = p === 'A' ? (state.hh?.A?.prenom || 'Steuerpflichtiger') : (state.hh?.B?.prenom || 'Partner/in');
      if (per[p].salaried) { const c = cisFor(per[p].gross); credDue += c.cis + c.co2; credPaid += per[p].cisB + per[p].co2B; credLines.push([`CIS + CI-CO2 ${nm} (Bruttolohn ${per[p].gross.toFixed(0)} €)`, c.cis + c.co2, per[p].cisB + per[p].co2B]); }
      else if (per[p].indep > 0 && !per[p].P) { const c = cisFor(per[p].indep); if (c.cis) { credDue += c.cis + c.co2; credLines.push([`CII + CI-CO2 Selbständige ${nm}`, c.cis + c.co2, 0]); } }
      if (per[p].cissmB) { credDue += per[p].cissmB; credPaid += per[p].cissmB; credLines.push([`CISSM ${nm} (lt. Bescheinigung)`, per[p].cissmB, per[p].cissmB]); }
      if (per[p].cipB) { credDue += per[p].cipB; credPaid += per[p].cipB; credLines.push([`CIP ${nm} (lt. Bescheinigung)`, per[p].cipB, per[p].cipB]); }
    });
    if (cls === '1a' && !collective && hh.cimDemande) { const c = cimFor(ria); credDue += c; credLines.push(['Steuerkredit für Alleinerziehende (CIM)', c, num(hh.cimBonifie)]); credPaid += num(hh.cimBonifie); set('C.0228', true); }
    credLines.forEach(([l, due, paid]) => L('CRED', l, -due, paid ? `bereits über Arbeitgeber erhalten: ${paid.toFixed(2)} €` : ''));
    const taxNet = r2(T.total - credDue);
    // Anrechnungen
    const rts = r2(persons.reduce((s, p) => s + per[p].rts + per[p].rtsP, 0));
    const whtLux = r2(persons.reduce((s, p) => s + per[p].whtLux, 0));
    const cmNet = persons.reduce((s, p) => s + per[p].CM, 0);
    const avgRate = T.r > 0 ? T.total / T.r : 0;
    let foreign = r2(fxI);
    { const paid = r2(persons.reduce((x, p) => x + per[p].foreignCap + per[p].foreignNon, 0)); if (paid > foreign + 0.005) warn.push(`Ausländische Quellensteuer: von ${fmtE(paid)} werden voraussichtlich ${fmtE(foreign)} angerechnet (höchstens die Luxemburger Steuer auf diese Erträge); vom Rest sind ${fmtE(r2(fxD))} als Werbungskosten abziehbar. Die genaue Rechnung macht das Steuerbüro.`); }
    persons.forEach((p) => { const cp = colOf(p); if (per[p].foreignCap) set('N.' + col(cp, '1907', '1908'), r2(per[p].foreignCap)); if (per[p].foreignNon) set('N.' + col(cp, '1909', '1910'), r2(per[p].foreignNon)); });
    let avances = 0; byType('avance').forEach((it) => avances += num((it.data || {}).montant));
    if (rts) L('IMP', 'Einbehaltene Lohn-/Rentensteuer (RTS)', -rts);
    if (whtLux) L('IMP', 'Luxemburger Quellensteuer 15 % auf Dividenden', -whtLux);
    if (foreign) L('IMP', 'Anrechenbare ausländische Quellensteuer (begrenzt auf die Luxemburger Steuer auf diese Erträge)', -foreign);
    if (avances) L('IMP', 'Geleistete Steuervorauszahlungen', -avances);
    if (credPaid) L('IMP', 'Bereits ausgezahlte Steuerkredite (Rückrechnung)', credPaid);
    const solde = r2(taxNet - rts - whtLux - foreign - avances + credPaid);
    // Pflegeversicherung auf Vermögenseinkünfte
    let cadepBase = 0; persons.forEach((p) => { const cp = colOf(p); const cm = pos(per[p].CM), l = per[p].L, dd = per[p].D; const b = pos(cm + l + dd); cadepBase += b; });
    const cadep = r2(cadepBase * P.cadep);
    if (cadep) L('CAD', 'Beitrag Pflegeversicherung 1,4 % auf Vermögenseinkünfte (wird mit dem Bescheid erhoben)', cadep);

    // Grenzsteuersatz
    const mr = (() => { const t0 = impot(ria, cls, exemptTotal).total, t1 = impot(pos(ria - 1000), cls, exemptTotal).total; return r2((t0 - t1) / 1000); })();
    // Spar-Tipps mit Wert
    const tipsV = tips.map((t) => ({ text: t.text, saving: t.amount ? r2(t.amount * mr) : null }));

    // Formular-Grunddaten
    const A = state.hh?.A || {}, B = state.hh?.B || {};
    const pA = scope === 'B' ? B : A;
    set('A.0101', pA.nom); set('A.0103', pA.prenom); if (pA.matricule) set('F.0105', String(pA.matricule).replace(/\D/g, ''));
    set('A.0107', pA.lieuNaissance); set('A.0110', pA.profession); set('A.0112', pA.tel); set('A.0114', pA.email);
    if (collective) { set('A.0102', B.nom); set('A.0104', B.prenom); if (B.matricule) set('F.0106', String(B.matricule).replace(/\D/g, '')); set('A.0108', B.lieuNaissance); set('A.0111', B.profession); set('A.0113', B.tel); set('A.0115', B.email); }
    const ad = hh.adresse || {}; set('A.0116', ad.numero); set('A.0117', ad.rue); set('A.0120', ad.cp); set('A.0121', ad.localite); set('A.0124', ad.pays || 'Luxembourg');
    // Zusammen veranlagte Ehepartner/Partner: gleiche Anschrift auch in der Spalte des Partners
    if (collective) { set('A.0118', ad.numero); set('A.0119', ad.rue); set('A.0122', ad.cp); set('A.0123', ad.localite); set('A.0125', ad.pays || 'Luxembourg'); }
    if (hh.dossier) { set('F.0109', String(hh.dossier).replace(/\D/g, '')); set('F.1', String(hh.dossier).replace(/\D/g, '').slice(0, 11)); }      /* F.1 = Aktennummer im Kopf der Seiten 2–20: Im amtlichen Vordruck überträgt sie ein Skript, das außerhalb von Acrobat nicht läuft */
    // Kinder
    const kidA = kidsHH.filter((k) => ageAt(k.naissance || birthFromMatricule(k.matricule), 2025, 1, 1) === null || ageAt(k.naissance || birthFromMatricule(k.matricule), 2025, 1, 1) < 21);
    kidA.slice(0, 4).forEach((k, i) => { const b = 201 + i * 3; set('A.' + String(b).padStart(4, '0') + 'a', k.nom); set('A.' + String(b).padStart(4, '0') + 'b', k.prenom); set('D.' + String(b + 1).padStart(4, '0'), String(k.matricule || '').replace(/\D/g, '') || (k.naissance || '').replace(/-/g, '')); });
    // Familienstand
    const ec = hh.etatCivil || (collective ? 'marie' : 'celibataire'); set('R.0301', { celibataire: 'celibataire', marie: 'marie', divorce: 'divorce', veuf: 'veuf' }[ec] || 'celibataire');
    if (ec === 'marie' && hh.mariage) set('D.0305', fmtDate(hh.mariage));      /* Datum der Eheschließung, aus dem Vordruck des Vorjahres */
    if (collective && hh.regime === 'partners') { set('C.0312', true); if (hh.partenariatDate) set('D.0313', fmtDate(hh.partenariatDate)); }
    set('R.1915', 'DAC6N');

    const summary = { scope, cls, totalNet, dsTotal, revImp, abat, ria, impot: T.base, fe: T.fe, taxTotal: T.total, credDue: r2(credDue), credPaid: r2(credPaid), taxNet, rts, whtLux, foreign, avances, solde, cadep, soldeInklCadep: r2(solde + cadep), marginal: mr, avgRate: r2(avgRate), exemptTotal, fxRate, fxCredit: r2(fxI), fxDeduct: r2(fxD) };
    return { cases: C, lines, summary, warn, tips: tipsV, rentals, per };
  }
  function fmtE(v) { return new Intl.NumberFormat('de-LU', { maximumFractionDigits: 0 }).format(v) + ' €'; }
  function fmtDate(s) { if (!s) return ''; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(s); }

  // Felder für Anlage 190/210 je Objekt
  function cases190(it, state, R) {
    const d = it.data || {}; const C = {}; const s = (k, v) => { if (v === undefined || v === null || v === '' || (typeof v === 'number' && !isFinite(v))) return; C[k] = typeof v === 'number' ? r2(v) : v; };
    const A = state.hh?.A || {}, B = state.hh?.B || {}; const both = it.person === 'AB' || it.person === 'common';
    // Unveränderliche Angaben aus der Anlage des Vorjahres (Aktennummer, Steuerbüro, Kaufpreisblock, Eigentümer) wörtlich übernehmen
    const F = d.form && typeof d.form === 'object' ? d.form : {}; Object.keys(F).forEach((k) => s(k, F[k]));
    const nm = (P) => [P.prenom, P.nom].filter(Boolean).join(' ');
    if (!F['A.p1NomContribuable']) s('A.p1NomContribuable', both && nm(B) ? nm(A) + ' / ' + nm(B) : [A.nom, A.prenom].filter(Boolean).join(' '));
    if (both && !F['A.113'] && nm(A) && nm(B)) { const sa = it.shareA === undefined || it.shareA === '' ? 50 : num(it.shareA); s('A.113', nm(A)); s('F.p1113', String(A.matricule || '').replace(/\D/g, '')); s('A.p1113a', sa); s('A.114', nm(B)); s('F.p1114', String(B.matricule || '').replace(/\D/g, '')); s('A.p1114a', 100 - sa); }
    // Kauf vom Plan: gezahlte Aktkosten (Feld 206); abschreibbar ist nur der Anteil für die beim Kauf schon fertiggestellten Bauten (Feld 207 = Aktkosten × 201 ÷ (200 + 201))
    if (!num(d.prix) && num(d.fraisActe) && (num(F['A.p2200']) || num(F['A.p2201']) || num(F['A.p2202']))) { s('A.p2206', num(d.fraisActe)); const f201 = num(F['A.p2201']), f200 = num(F['A.p2200']); if (f201 > 0 && !num(F['A.p2207'])) s('A.p2207', r2(num(d.fraisActe) * f201 / (f200 + f201))); }
    if (d.etage) s('A.0102', d.etage);
    if (!F['F.1'] && state.hh?.dossier) s('F.1', String(state.hh.dossier).replace(/\D/g, ''));      // Aktennummer und Steuerbüro wie im Vordruck 100, falls die Anlage des Vorjahres sie nicht liefert
    if (!F['A.p1Bureau_Imposition'] && state.hh?.bureau) s('A.p1Bureau_Imposition', state.hh.bureau); { const no = String(d.numero || '').trim(), ad = String(d.adresse || ''); s('A.p1100', no); s('A.p1101', no && ad.startsWith(no + ' ') ? ad.slice(no.length + 1) : ad); } s('A.p1103', d.cp || ''); s('A.p1104', d.localite || ''); s('A.p1105', d.pays || 'Luxembourg'); s('A.p1106', d.cadastre || '');
    s('D.p1107', fmtDate(d.acheve)); s('D.p1108', fmtDate(d.achete)); s('D.p1111', fmtDate(d.premiereLocation)); s('R.110', 'non');
    if (num(d.prix)) { s('A.p2209', num(d.prix)); s('A.p2210', num(d.fraisActe)); s('A.p2211', num(d.prix) + num(d.fraisActe)); s('A.p2212', num(d.terrain)); s('A.p2213', num(d.prix) + num(d.fraisActe) - num(d.terrain)); s('A.p2214', num(d.tvaRemb)); s('A.p2215', num(d.investissements)); s('A.p2216', num(d.amortBase)); }
    s('A.p2217', num(d.mois || 12)); s('A.p2218', num(d.loyers)); if (num(d.loyersAnt)) s('A.p2219', num(d.loyersAnt)); if (num(d.garages)) s('A.p2220', num(d.garages)); if (num(d.caution)) s('A.p2221', num(d.caution)); if (num(d.chargesLoc)) s('A.p2222', num(d.chargesLoc)); s('T.p2223', R.loyers);
    (d.entretien || []).slice(0, 4).forEach((e, i) => { const b = 300 + i * 6; s('A.p3' + b, e.entreprise || ''); s('A.p3' + (b + 1), e.nature || ''); if (e.date) s('D.p3' + (b + 2), fmtDate(e.date)); s('A.p3' + (b + 3), num(e.montant)); s('A.p3' + (b + 4), num(e.qp === undefined || e.qp === '' ? 100 : e.qp)); s('A.p3' + (b + 5), r2(num(e.montant) * num(e.qp === undefined || e.qp === '' ? 100 : e.qp) / 100)); });
    if (R.entretien) s('T.p3324', R.entretien);
    if (R.amort) { s('A.p3351', d.amortDesignation || 'Gebäude / Wohnung'); const tx = (r) => (d.tauxFraction ? r2(num(r) / 100 * 1e4) / 1e4 : num(r)), qpv = num(d.quotePart === undefined || d.quotePart === '' ? 100 : d.quotePart), mf = num(d.amortMois || 12) / 12;
      if (R.amort1) { s('A.p3352', tx(d.amortRate)); s('A.p3353', num(d.amortBase)); s('A.p3354', r2(num(d.amortBase) * num(d.amortRate) / 100 * mf)); s('A.p3355', qpv); s('A.p3356', R.amort1); }
      if (R.amort2) { s('A.p3357', d.amort2Desc || 'Einrichtung'); s('A.p3358', tx(d.amort2Rate)); s('A.p3359', num(d.amort2Base)); s('A.p3360', r2(num(d.amort2Base) * num(d.amort2Rate) / 100 * mf)); s('A.p3361', qpv); s('A.p3362', R.amort2); }
      s('T.p3369', R.amort); }
    (d.fraisD || []).slice(0, 4).forEach((e, i) => { const b = 370 + i * 4; s('A.p3' + b, e.description || ''); s('A.p3' + (b + 1), num(e.montant)); s('A.p3' + (b + 2), 100); s('A.p3' + (b + 3), num(e.montant)); });
    if (num(d.fraisDTotal) && !(d.fraisD || []).length) { s('A.p3370', 'Nicht umgelegte Nebenkosten / Versicherung'); s('A.p3371', num(d.fraisDTotal)); s('A.p3372', 100); s('A.p3373', num(d.fraisDTotal)); }
    if (R.fraisD) s('T.p3386', R.fraisD);
    s('T.p4400', R.couverts); s('R.401', d.forfait && R.forfaitPossible ? 'oui' : 'non'); s('A.p4402', R.part402);
    if (num(d.interets)) { s('A.p4403', d.banque || ''); s('A.p4404', d.relation || 'Erwerb Mietobjekt'); s('A.p4405', num(d.dette)); s('A.p4406', num(d.interets)); s('A.p4407', num(d.interetsQP === undefined || d.interetsQP === '' ? 100 : d.interetsQP)); s('A.p4408', R.interets); s('T.p4421', R.interets); }
    if (num(d.rentes)) { s('A.p4422', num(d.rentes)); s('A.p4423', 100); s('A.p4424', num(d.rentes)); }
    if (num(d.gerance)) { s('A.p4425', num(d.gerance)); s('A.p4426', 100); s('A.p4427', num(d.gerance)); }
    if (num(d.impotFoncier)) { s('A.p4428', num(d.impotFoncier)); s('A.p4429', 100); s('A.p4430', num(d.impotFoncier)); }
    if (num(d.autresF)) { s('A.p4431', d.autresFDesc || 'Sonstige'); s('A.p4432', num(d.autresF)); s('A.p4433', 100); s('A.p4434', num(d.autresF)); }
    if (R.autres) s('T.p4439', R.autres); s('T.p4440', R.non); s('T.p4441', R.frais);      /* gedruckt als Feld 442: Werbungskosten (402 + 440); 441 (Summe der Mieten) ist das zweite Feld von T.p2223 */ if (R.exo90) s('A.p4442', R.exo90);
    return C;
  }

  const api = { cases180, foreignCredit, P, tarif, tarif1a, impot, cisFor, cimFor, compute, rental, cases190, habitCap, suggestAmortRate, birthFromMatricule, ageAt, num, fmtDate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TaxEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
