/* Steuererklärung Luxemburg 2025 – App */
(function () {
  'use strict';
  const E = window.TaxEngine;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (v, d) => (v === null || v === undefined || v === '' || isNaN(v)) ? '–' : new Intl.NumberFormat('de-LU', { minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 }).format(v) + ' €';
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const deepGet = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const deepSet = (o, p, v) => { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach((k) => { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; };

  // ---------- Belegtypen ----------
  const TYPES = {
    salary: { label: 'Lohnbescheinigung', group: 'Einkünfte', icon: 'S', fields: [['employer', 'Arbeitgeber', 't'], ['brut', 'Bruttolohn gesamt (inkl. Sachbezüge, 13. Monat)', 'n'], ['cotis', 'Pflichtbeiträge Sozialversicherung', 'n'], ['rts', 'Einbehaltene Lohnsteuer (RTS)', 'n'], ['cis', 'Ausgezahlter CIS', 'n'], ['co2', 'Ausgezahlter CI-CO2', 'n'], ['cissm', 'Ausgezahlter CISSM', 'n'], ['fd', 'Fahrtkostenabzug FD (Steuerkarte, max. 2.574 €)', 'n'], ['heuresSupp', 'Steuerfreie Überstunden', 'n'], ['nuitDim', 'Zuschläge Nacht/Sonn-/Feiertag', 'n'], ['autresExo', 'Sonstige steuerfreie Bezüge', 'n'], ['autresExoDesc', 'Bezeichnung der steuerfreien Bezüge', 't'], ['bonifInt', 'davon Zinsvergütung des Arbeitgebers', 'n'], ['bonifHabit', 'davon für den Kredit der eigenen Wohnung (leer = alles)', 'n'], ['regCompl', 'Eigenbeiträge Betriebsrente (max. 1.200 €)', 'n'], ['lieu', 'Arbeitsort (Gemeinde)', 't'], ['exempt', 'Lohn im Ausland steuerpflichtig (DBA)', 'b']] },
    pension: { label: 'Rentenbescheinigung', group: 'Einkünfte', icon: 'P', fields: [['caisse', 'Rentenkasse', 't'], ['brut', 'Rente brutto', 'n'], ['cotis', 'Pflichtbeiträge', 'n'], ['rts', 'Einbehaltene Steuer', 'n'], ['cip', 'Ausgezahlter CIP', 'n']] },
    liberal: { label: 'Freiberufliche Tätigkeit', group: 'Einkünfte', icon: 'I', fields: [['activite', 'Tätigkeit', 't'], ['recettes', 'Einnahmen 2025', 'n'], ['depenses', 'Betriebsausgaben 2025', 'n'], ['cotis', 'Sozialversicherungsbeiträge (Selbständige)', 'n']] },
    commercial: { label: 'Gewerbebetrieb', group: 'Einkünfte', icon: 'C', fields: [['activite', 'Betrieb', 't'], ['recettes', 'Betriebseinnahmen', 'n'], ['depenses', 'Betriebsausgaben', 'n'], ['cotis', 'Sozialversicherungsbeiträge (Selbständige)', 'n']] },
    jetons: { label: 'Sitzungsgelder', group: 'Einkünfte', icon: 'J', fields: [['payeur', 'Auszahlende Stelle (Gemeinde, Kammer …)', 't'], ['brut', 'Sitzungsgelder brutto', 'n'], ['frais', 'Abzug für Auslagen (pauschal 15 € je Sitzung, max. 45 €/Monat und 540 €/Jahr – oder tatsächliche Kosten)', 'n'], ['rts', 'Einbehaltene Steuer', 'n']] },
    capital: { label: 'Kapitalerträge', group: 'Einkünfte', icon: 'CM', fields: [['broker', 'Bank / Broker', 't'], ['kind', 'Art', 's', [['dtt_div', 'Dividenden Aktien aus DBA-Staat (50 % frei)'], ['lux_div', 'Dividenden Luxemburger AG (50 % frei, 15 % QSt)'], ['dtt_other', 'Fonds/ETF-Ausschüttungen aus DBA-Staat (voll)'], ['lux_fund', 'Ausschüttungen Luxemburger Fonds/SICAV'], ['nondtt', 'Erträge aus Nicht-DBA-Staaten'], ['interest', 'Zinsen (ohne 20 % RELIBI)'], ['other', 'Sonstige Kapitalerträge']]], ['gross', 'Bruttoertrag', 'n'], ['whtLux', 'Luxemburger Quellensteuer', 'n'], ['whtForeign', 'Ausländische Quellensteuer', 'n'], ['dttRate', 'Anrechenbarer DBA-Satz in % (Standard 15)', 'n'], ['fees', 'Depot-/Bankgebühren', 'n']] },
    speculation: { label: 'Spekulationsgewinne (≤ 6 Monate)', group: 'Einkünfte', icon: 'D', fields: [['description', 'Beschreibung', 't'], ['gain', 'Netto-Gewinn (Verluste negativ)', 'n']] },
    rental: { label: 'Vermietetes Objekt (190/210)', group: 'Immobilien', icon: 'L', fields: [['adresse', 'Straße + Hausnummer', 't'], ['cp', 'PLZ', 't'], ['localite', 'Ort', 't'], ['etage', 'Etage', 't'], ['cadastre', 'Kataster / Urkunde', 't'], ['acheve', 'Fertigstellung', 'd'], ['achete', 'Kaufdatum', 'd'], ['premiereLocation', 'Erste Vermietung', 'd'], ['mois', 'Monate vermietet 2025', 'n'], ['loyers', 'Kaltmiete 2025 (ohne Nebenkosten)', 'n'], ['garages', 'Miete Garage/Stellplatz (separat)', 'n'], ['chargesLoc', 'Nebenkosten ohne Abrechnung an Mieter', 'n'], ['prix', 'Kaufpreis (Urkunde)', 'n'], ['fraisActe', 'Notarkosten / Aktkosten (Feld 206 bzw. 210)', 'n'], ['terrain', 'Anteil Grundstück (oft 20 %)', 'n'], ['tvaRemb', 'Rückerstattete TVA', 'n'], ['amortBase', 'AfA-Basis (Gebäudeanteil)', 'n'], ['amortRate', 'AfA-Satz %', 'n'], ['amort2Desc', '2. Abschreibung: Bezeichnung (z. B. Küche)', 't'], ['amort2Base', '2. Abschreibung: Wert', 'n'], ['amort2Rate', '2. Abschreibung: Satz in %', 'n'], ['entretienTotal', 'Instandhaltung/Reparaturen', 'n'], ['fraisDTotal', 'Nicht umgelegte Kosten (Versicherung, Strom, Fonds de travaux)', 'n'], ['banque', 'Kreditinstitut Mietobjekt', 't'], ['dette', 'Restschuld 31.12.2025', 'n'], ['interets', 'Schuldzinsen 2025', 'n'], ['gerance', 'Verwaltungskosten (Gérance)', 'n'], ['impotFoncier', 'Grundsteuer, Kanal, Müll', 'n'], ['autresFDesc', 'Sonstige Kosten: Bezeichnung', 't'], ['autresF', 'Sonstige Kosten', 'n'], ['forfait', 'Pauschale 35 % (nur Gebäude ≥ 15 Jahre)', 'b'], ['quotePart', 'Vermieteter Anteil % (Standard 100)', 'n'], ['exempt', 'Objekt im Ausland (DBA-befreit)', 'b']] },
    homeLoan: { label: 'Kredit Eigenheim (Zinsen)', group: 'Immobilien', icon: 'L2', fields: [['banque', 'Kreditinstitut', 't'], ['relation', 'Zweck (Kauf, Bau, Renovierung)', 't'], ['dette', 'Restschuld 31.12.2025', 'n'], ['interets', 'Gezahlte Schuldzinsen 2025', 'n'], ['subvention', 'Zinszuschuss / Bonifikation', 'n'], ['habitation', 'Wohnung (Bezeichnung)', 't'], ['numero', 'Hausnummer', 't'], ['rue', 'Straße + Nr.', 't'], ['localite', 'Ort', 't'], ['annee', 'Jahr der Verfügbarkeit (Einzug/Fertigstellung)', 'n'], ['dispo', 'Verfügbar seit (genaues Datum, Feld 1051)', 'd']] },
    consumerLoan: { label: 'Konsumkredit (Zinsen)', group: 'Sonderausgaben', icon: 'DS', fields: [['creancier', 'Kreditgeber', 't'], ['relation', 'Zweck (Auto, PV-Anlage …)', 't'], ['dette', 'Restschuld 31.12.2025', 'n'], ['interets', 'Gezahlte Zinsen 2025', 'n']] },
    insurance: { label: 'Versicherung', group: 'Sonderausgaben', icon: 'DS', fields: [['compagnie', 'Versicherer', 't'], ['risque', 'Risiko (Leben, Haftpflicht, Unfall, Kranken …)', 't'], ['prime', 'Prämie 2025 (inkl. Steuern)', 'n']] },
    prevoyance: { label: 'Private Altersvorsorge (111bis)', group: 'Sonderausgaben', icon: 'DS', fields: [['compagnie', 'Anbieter', 't'], ['debut', 'Vertragsbeginn', 'd'], ['fin', 'Vertragsende', 'd'], ['montant', 'Einzahlung 2025', 'n']] },
    epargneLogement: { label: 'Bausparvertrag', group: 'Sonderausgaben', icon: 'DS', fields: [['caisse', 'Bausparkasse', 't'], ['souscripteur', 'Kennnummer Unterzeichner', 't'], ['debut', 'Vertragsbeginn', 'd'], ['montant', 'Beiträge 2025', 'n']] },
    regCompl: { label: 'Betriebsrente Eigenbeiträge', group: 'Sonderausgaben', icon: 'DS', fields: [['montant', 'Eigenbeiträge 2025', 'n'], ['inSalaire', 'Nur ankreuzen, wenn genau dieser Beitrag auf der Lohnbescheinigung schon als steuerfrei steht (dann wird er dort herausgenommen, nicht doppelt)', 'b']] },
    volontaire: { label: 'Freiwillige Sozialbeiträge', group: 'Sonderausgaben', icon: 'DS', fields: [['montant', 'Beiträge 2025', 'n']] },
    don: { label: 'Spende', group: 'Sonderausgaben', icon: 'DS', fields: [['beneficiaire', 'Empfänger (anerkannte Organisation)', 't'], ['montant', 'Betrag 2025', 'n']] },
    childcare: { label: 'Kinderbetreuung / Haushaltshilfe', group: 'Belastungen', icon: 'CE', fields: [['prestataire', 'Einrichtung (Crèche, Maison relais, Tagesmutter)', 't'], ['annuel', 'Eigene Kosten 2025 (nach Chèque-Service)', 'n'], ['mensuel', 'oder: monatliche Kosten', 'n'], ['mois', 'Monate', 'n']] },
    extraCharge: { label: 'Außergewöhnliche Belastung', group: 'Belastungen', icon: 'CE', fields: [['description', 'Art (z. B. Krankheitskosten)', 't'], ['montant', 'Selbst getragener Betrag', 'n']] },
    childOutside: { label: 'Kind außerhalb des Haushalts', group: 'Belastungen', icon: 'CE', fields: [['nom', 'Name', 't'], ['prenom', 'Vorname', 't'], ['montant', 'Unterhalt 2025', 'n']] },
    avance: { label: 'Steuervorauszahlung', group: 'Zahlungen', icon: 'RD', fields: [['description', 'Quartal / Bescheid', 't'], ['montant', 'Gezahlter Betrag', 'n']] },
    pertes: { label: 'Verlustvortrag', group: 'Zahlungen', icon: 'DS', fields: [['montant', 'Vortragsfähiger Verlust', 'n']] },
    note: { label: 'Info (nicht steuerrelevant)', group: 'Sonstiges', icon: 'i', fields: [['text', 'Notiz', 't']] }
  };
  const GROUPS = ['Einkünfte', 'Immobilien', 'Sonderausgaben', 'Belastungen', 'Zahlungen', 'Sonstiges'];

  // Feldbezeichnungen für die Formularansicht (Spalte Steuerpflichtiger; +1 = Partner)
  const LBL = { '0101': 'Name', '0103': 'Vorname', '0105': 'Matrikelnummer', '0107': 'Geburtsort', '0109': 'Aktennummer', '0110': 'Beruf', '0112': 'Telefon', '0114': 'E-Mail', '0116': 'Hausnummer – Straße', '0120': 'Postleitzahl', '0121': 'Ort', '0124': 'Land', '0201': 'Kind 1', '0202': 'Kind 1 Matrikel/Geburt', '0204': 'Kind 2', '0205': 'Kind 2 Matrikel/Geburt', '0207': 'Kind 3', '0208': 'Kind 3 Matrikel/Geburt', '0210': 'Kind 4', '0211': 'Kind 4 Matrikel/Geburt', '0228': 'Antrag CIM', '0301': 'Familienstand', '0312': 'Zusammenveranlagung Partner', '0313': 'Datum Partnerschaft', '0501': 'Gewinn Gewerbebetrieb', '0525': 'Summe Gewerbe', '0532': 'Gewinn Gewerbe → S. 20', '0605': 'Einnahmen freiberuflich', '0609': 'Betriebsausgaben', '0629': 'Summe A–D', '0641': 'Summe A–E', '0648': 'Gewinn freiberuflich → S. 20', '0701': 'Bruttolohn 1. Arbeitsverhältnis', '0703': 'Steuerfreier Lohn (DBA)', '0705': 'Bruttolohn 2. Arbeitsverhältnis', '0713': 'Sonstige (Bezeichnung)', '0714': 'Bruttolohn weitere', '0718': 'Summe A–D', '0726': 'Summe A–E', '0730': 'Überstunden (steuerfrei)', '0734': 'Nacht-/Sonntagszuschläge', '0738': 'Sonstige Befreiungen', '0742': 'Bezeichnung Befreiungen', '0743': 'Werbungskosten (Pauschale 540 €)', '0747': 'Fahrtkosten (99 €/Einheit, max. 2.574 €)', '0751': 'Arbeitsort', '0755': 'Summe Abzüge', '0759': 'Nettoeinkünfte Lohn → S. 20', '0761': 'Steuerfrei (DBA)', '0801': 'Rente brutto', '0805': 'Rente 2 brutto', '0809': 'Summe Renten', '0848': 'Summe A+B+C', '0852': 'Werbungskosten Rente (300 €)', '0856': 'Nettoeinkünfte Rente → S. 20', '0901': 'Dividenden LU (nach 50 %)', '0903': 'Erträge aus DBA-Staaten', '0907': 'Erträge Nicht-DBA', '0911': 'Erträge lux. Fonds', '0915': 'Zinsen', '0919': 'Sonstige Kapitalerträge', '0923': 'Summe B+C+D', '0927': 'Werbungskosten Kapital', '0931': 'Freibetrag (1.500 €)', '0935': 'Nettoeinkünfte Kapital → S. 20', '1001': 'Vermietung (lt. 190/210)', '1003': 'Vermietung steuerfrei (DBA)', '1021': 'Schuldzinsen Eigenheim (abzugsfähig)', '1029': 'Summe Vermietung → S. 20', '1033': 'Kreditinstitut 1', '1034': 'Zweck 1', '1035': 'Restschuld 1', '1036': 'Zinsen Kredit 1', '1038': 'Kreditinstitut 2', '1039': 'Zweck 2', '1040': 'Restschuld 2', '1041': 'Zinsen Kredit 2', '1043': 'Kreditinstitut 3', '1044': 'Zweck 3', '1045': 'Restschuld 3', '1046': 'Zinsen Kredit 3', '1048': 'Wohnung A in', '1050': 'Wohnung A Straße', '1051': 'Wohnung A verfügbar seit', '1052': 'Wohnung B in', '1054': 'Wohnung B Straße', '1055': 'Wohnung B verfügbar seit', '1109': 'Spekulationsgewinn', '1133': 'Sonstige Einkünfte → S. 20', '1401': 'Kreditgeber 1', '1402': 'Zweck 1', '1403': 'Restschuld 1', '1404': 'Zinsen 1', '1406': 'Kreditgeber 2', '1407': 'Zweck 2', '1408': 'Restschuld 2', '1409': 'Zinsen 2', '1411': 'Kreditgeber 3', '1412': 'Zweck 3', '1413': 'Restschuld 3', '1414': 'Zinsen 3', '1436': 'Versicherer 1', '1437': 'Risiko 1', '1438': 'Prämie 1', '1440': 'Versicherer 2', '1441': 'Risiko 2', '1442': 'Prämie 2', '1444': 'Versicherer 3', '1445': 'Risiko 3', '1446': 'Prämie 3', '1448': 'Versicherer 4', '1449': 'Risiko 4', '1450': 'Prämie 4', '1452': 'Versicherer 5', '1453': 'Risiko 5', '1454': 'Prämie 5', '1456': 'Versicherer 6', '1457': 'Risiko 6', '1458': 'Prämie 6', '1460': 'Versicherer 7', '1461': 'Risiko 7', '1462': 'Prämie 7', '1464': 'Versicherer 8', '1465': 'Risiko 8', '1466': 'Prämie 8', '1468': 'Summe Zinsen + Prämien', '1470': 'Höchstbetrag (672 € × Personen)', '1471': 'Abziehbar', '1501': 'Freiwillige Beiträge', '1503': 'Vorsorgevertrag 1', '1504': 'Beginn', '1505': 'Ende', '1506': 'Einzahlung 2025', '1508': 'Vorsorgevertrag 2', '1511': 'Einzahlung 2025', '1513': 'Summe Altersvorsorge', '1527': 'Abziehbar (max. 3.200 €)', '1529': 'Bausparkasse 1', '1530': 'Kennnummer', '1531': 'Beginn', '1532': 'Beiträge 2025', '1549': 'Summe Bausparen', '1551': 'Abziehbar Bausparen', '1553': 'Zwischensumme Sonderausgaben', '1554': 'Sonderausgaben (mind. Pauschale)', '1601': 'Pflichtbeiträge Sozialversicherung', '1605': 'Betriebsrente Eigenbeiträge', '1615': 'Spendenempfänger 1', '1616': 'Spende 1', '1633': 'Summe Spenden', '1635': 'Verlustvortrag', '1639': 'Sonderausgaben gesamt → S. 20', '1701': 'Antrag außergewöhnliche Belastungen', '1702': 'Belastungen gesamt', '1704': 'Erläuterung 1', '1705': 'Erläuterung 2', '1715': 'Antrag Haushaltshilfe / Kinderbetreuung', '1716': 'Einrichtung', '1718': 'Monatliche Kosten', '1720': 'Monate', '1722': 'Jahreskosten', '1724': 'Antrag Kinder außerhalb Haushalt', '1726': 'Unterhalt', '1901': 'Einbehaltene Lohnsteuer', '1903': 'Einbehaltene Rentensteuer', '1905': 'Quellensteuer Kapitalerträge LU', '1907': 'Anrechenbare ausländische Steuer', '1915': 'DAC6', '2001': 'Gewerbe', '2009': 'Freiberuf', '2013': 'Lohn', '2017': 'Renten', '2021': 'Kapital', '2025': 'Vermietung', '2029': 'Sonstige', '2033': 'Summe der Einkünfte', '2035': 'Steuerfreie Einkünfte', '2037': 'Sonderausgaben', '2038': 'Einkommen (revenu imposable)' };
  const PAIRS = new Set(['0701', '0703', '0705', '0714', '0718', '0726', '0730', '0734', '0738', '0743', '0747', '0751', '0755', '0759', '0761', '0801', '0805', '0809', '0848', '0852', '0856', '0501', '0525', '0532', '0605', '0609', '0629', '0641', '0648', '0901', '0903', '0907', '0911', '0915', '0919', '0923', '0927', '0931', '0935', '1001', '1003', '1021', '1029', '1036', '1041', '1046', '1109', '1133', '1468', '1501', '1513', '1527', '1549', '1551', '1601', '1605', '1633', '1901', '1903', '1905', '1907', '2001', '2009', '2013', '2017', '2021', '2025', '2029', '2033', '2035', '0101', '0103', '0105', '0107', '0110', '0112', '0114']);
  function labelOf(no) {
    const n = no.replace(/[ab]$/, ''); if (LBL[n]) return LBL[n] + (/a$/.test(no) ? ' – Name' : /b$/.test(no) ? ' – Vorname' : '');
    const prev = String(+n - 1).padStart(4, '0'); if (PAIRS.has(prev) && LBL[prev]) return LBL[prev] + ' (Partner/in)';
    // Detailzeilen (Versicherung/Kredite) Partner-Spalte
    const p2 = String(+n - 1).padStart(4, '0'); if (LBL[p2]) return LBL[p2] + ' (Partner/in)';
    return 'Feld ' + n;
  }
  const SECTIONS = [['01', 'Personalien', 1], ['02', 'Kinder', 2], ['03', 'Familienstand', 3], ['05', 'Gewerbe (C/A)', 5], ['06', 'Freiberuf (I)', 6], ['07', 'Lohn (S)', 7], ['08', 'Renten (P)', 8], ['09', 'Kapitalvermögen (CM)', 9], ['10', 'Vermietung (L)', 10], ['11', 'Sonstige Einkünfte (D)', 11], ['13', 'Sonderausgaben (DS)', 13], ['14', 'Sonderausgaben (DS)', 14], ['15', 'Sonderausgaben (DS)', 15], ['16', 'Sonderausgaben (DS)', 16], ['17', 'Außergewöhnliche Belastungen (CE)', 17], ['18', 'Diverse Anträge (DD)', 18], ['19', 'Quellensteuern (RD)', 19], ['20', 'Einkommen', 20]];

  // ---------- Zustand ----------
  function defaultState() { return { v: 1, year: 2025, hh: { regime: 'single', collective: false, etatCivil: 'celibataire', classeManuelle: 'auto', A: {}, B: {}, adresse: { pays: 'Luxembourg' } }, children: [], items: [], docs: [], settings: { lang: 'D' }, wiz: { up: 1, step: 0, layout: 2, ans: {} }, updated: null }; }
  // Gespeicherte Stände älterer Programmversionen auf die aktuelle Struktur bringen.
  // REGEL: Felder nur ergänzen. Wird eine Struktur umgebaut, hier einen Schritt anhängen und SCHEMA erhöhen – nie den Speicher-Schlüssel ändern.
  const SCHEMA = 1;
  // REGEL: READER erhöhen, sobald ein Leser (Lohnbescheinigung, Sitzungsgelder, Textsuche, OCR) besser wird – dann liest das Programm nicht vollständig gelesene Belege nach dem Update von selbst neu.
  const READER = 29;
  const MIGRATIONS = { /* 1: (s) => { ... Umbau von Schema 1 auf 2 ... } */ };
  // Kauf vom Plan (Felder 200–208 der Anlage): Lag die bisherige AfA-Basis genau um einen kleinen Betrag über Feld 208, waren das die Aktkosten des Notars.
  // Der Vordruck lässt sie nur für den beim Kauf schon gebauten Teil zu (Feld 207). Sie kommen in Feld 206, die AfA-Basis wird Feld 208 (+ Anteil 207).
  // Greift nicht, wenn der Nutzer die AfA-Basis selbst geändert hat (afaManual).
  function vefaRule(i) {
    if (!i || i.type !== 'rental' || !i.data || i.data.afaManual) return; const d = i.data, f = d.form || {}; const n = (k) => +E.num(f[k]) || 0;
    if (!(n('A.p2202') > 0 || n('A.p2201') > 0) || n('A.p2207') > 0) return;
    const f208 = n('A.p2201') + n('A.p2202') + n('A.p2203') + n('A.p2204') + n('A.p2205'), base = +E.num(d.amortBase) || 0, gap = Math.round((base - f208) * 100) / 100;
    if (+E.num(d.prix)) return; let acte = +E.num(d.fraisActe) || n('A.p2206'); if (!acte && gap > 1 && gap <= f208 * 0.05) acte = gap; if (!acte) return; d.fraisActe = acte;
    const share = n('A.p2201') > 0 ? Math.round(acte * n('A.p2201') / (n('A.p2200') + n('A.p2201')) * 100) / 100 : 0;
    if (Math.abs(base - (f208 + acte)) < 1 && Math.abs(acte - share) > 1) { d.afaAuto = { from: base, acte, share }; d.amortBase = Math.round((f208 + share) * 100) / 100; }
  }
  /* Anschrift des Haushalts fehlt: In fast jedem Beleg steht sie direkt unter dem Namen der Person (Bank, Versicherung, Gemeinde).
     Gesucht wird nur hinter dem Familiennamen einer Person des Haushalts – so wird nie die Anschrift des Absenders genommen. Häufigster Treffer gewinnt; nur leere Felder werden gefüllt. */
  function learnAddress(s) {
    const hh = s.hh || {}; const ad = hh.adresse || {}; if (String(ad.rue || '').trim() && String(ad.cp || '').trim()) return false;
    const plain = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const names = ['A', 'B'].map((p) => plain(hh[p] && hh[p].nom).trim().toLowerCase()).filter((x) => x.length >= 3); if (!names.length) return false;
    const KIND = "(?:rue|route|rte|avenue|av\\.|boulevard|bd|place|chemin|allee|impasse|montee|cite|val|quai|sentier|op|um|an|am|bei|a|in)"; const NO = '(\\d{1,4}\\s?[a-zA-Z]?)';
    const reS = new RegExp('(?:^|[\\s,;])(?:' + NO + '\\s*,?\\s+)?(' + KIND + "\\s[a-z' .-]{2,38}?)(?:\\s*,?\\s*" + NO + ')?(?=\\s{2,}|\\s*\\n|\\s*,|\\s+(?:l|lu)\\s?-\\s?\\d{4}|$)', 'i'); const reP = /(?:^|[\s,;])(?:l|lu)\s?-\s?(\d{4})\s+([a-z][a-z' -]{1,28}?)(?=\s{2,}|\s*\n|\s*[,;.(]|\s+\d|$)/i;
    const votes = {}; (s.docs || []).forEach((d) => { if (!d || d.prev || !d.text) return; const t = plain(d.text); const low = t.toLowerCase(); const seen = new Set();
      names.forEach((nm) => { let at = -1; while ((at = low.indexOf(nm, at + 1)) >= 0) { const win = t.slice(at + nm.length, at + nm.length + 260); const pm = win.match(reP); if (!pm) continue; const head = win.slice(0, pm.index + 1); const sm = head.match(reS); if (!sm) continue; const no = (sm[1] || sm[3] || '').replace(/\s/g, ''); if (!no) continue;
        const rue = sm[2].replace(/\s+/g, ' ').trim(), loc = pm[2].replace(/\s+/g, ' ').trim(); const key = pm[1] + '|' + rue.toLowerCase().replace(/[^a-z]/g, ''); if (seen.has(key)) continue; seen.add(key); const v = votes[key] = votes[key] || { n: 0, no: {}, rue, cp: pm[1], loc }; v.n++; v.no[no] = (v.no[no] || 0) + 1; if (rue !== rue.toUpperCase()) v.rue = rue; if (loc !== loc.toUpperCase()) v.loc = loc; } }); });
    const best = Object.values(votes).sort((x, y) => y.n - x.n)[0]; if (!best) return false; const small = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'et', 'sur', 'rue', 'route', 'rte', 'avenue', 'boulevard', 'place', 'chemin', 'allee', 'impasse', 'montee', 'cite', 'val', 'quai', 'sentier', 'op', 'um', 'an', 'am', 'bei', 'in']);
    const cap = (x, keepSmall) => (x === x.toUpperCase() || x === x.toLowerCase() ? x.toLowerCase().replace(/[a-z]+/g, (w) => (keepSmall && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))) : x); const no = Object.entries(best.no).sort((x, y) => y[1] - x[1])[0][0];
    s.hh.adresse = Object.assign({}, ad, { rue: String(ad.rue || '').trim() || cap(best.rue, true).replace(/^Rue /, 'rue ').replace(/^Route /, 'route '), numero: String(ad.numero || '').trim() || no, cp: String(ad.cp || '').trim() || best.cp, localite: String(ad.localite || '').trim() || cap(best.loc, false) }); s.hh.adresseFrom = 'belege'; return true;
  }
  // Hausnummer des Haushalts fehlt: aus der Straßenzeile oder aus den gelesenen Belegen ablesen (Zahl direkt vor dem Straßennamen, häufigster Treffer)
  function learnHouseNo(s) {
    const plain = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); const leadOf = (x) => String(x || '').match(/^\s*(\d{1,4}\s?[a-zA-Z]?)\s*[, ]\s*(\D.*)$/);
    // häufigste Zahl, die in den gelesenen Belegen direkt vor dem Straßennamen steht
    const find = (rue) => { const street = plain(rue).trim(); if (street.length < 4) return ''; const re = new RegExp('(?:^|[^\\d.,/-])(\\d{1,4}\\s?[a-zA-Z]?)\\s*,?\\s*' + street.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'i'); const hits = {};
      (s.docs || []).forEach((d) => { const m = plain(d && d.text).match(re); if (m) { const n = m[1].replace(/\s/g, ''); hits[n] = (hits[n] || 0) + 1; } }); const best = Object.entries(hits).sort((x, y) => y[1] - x[1])[0]; return best ? best[0] : ''; };
    let ad = (s.hh && s.hh.adresse) || {};
    if (!String(ad.numero || '').trim() && ad.rue) { const lead = leadOf(ad.rue); const n = lead ? lead[1].replace(/\s/g, '') : find(ad.rue); if (n) { ad = s.hh.adresse = Object.assign({}, ad, { numero: n }, lead ? { rue: lead[2].trim() } : {}); } }
    // eigene Wohnung (Felder 1048–1050): Die Nummer steht beim Eintrag selbst, damit sie auch ohne Haushaltsanschrift im Formular landet
    const nz = (x) => plain(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    (s.items || []).forEach((i) => { if (!i || i.type !== 'homeLoan' || !i.data || !i.data.rue || String(i.data.numero || '').trim() || leadOf(i.data.rue)) return;
      const same = ad.rue && (nz(i.data.rue).includes(nz(ad.rue)) || nz(ad.rue).includes(nz(i.data.rue))); const n = find(i.data.rue) || (same ? String(ad.numero || '').trim() : ''); if (n) i.data.numero = n; });
  }
  // Belege, die eine ältere Programmversion gelesen hat: Der Text fehlt im Speicher, die Datei liegt aber auf dem Gerät → Text nachtragen (für Angaben wie die Hausnummer)
  async function fillTexts() {
    const todo = S.docs.filter((d) => d && !d.prev && !d.attach && !d.text && d.kept && /\.pdf$/i.test(d.name || '') && !/^(liest|OCR)/.test(d.status || '')); if (!todo.length) return; let n = 0;      /* nicht die Formulare des Vorjahres: Ihre Werte stehen in Formularfeldern, der Seitentext wäre nur der Vordruck */
    for (const d of todo) { try { const f = await Files.get(d.id); if (!f) continue; const r = await pdfToInputs(f, 0); if (r && r.text) { d.text = r.text.slice(0, 90000); n++; } } catch (e) { /* Beleg bleibt, wie er ist */ } }
    if (n) { learnHouseNo(S); touch(); render(); }
  }
  // Konsumkredit: Vorlage aus dem Vorjahr und Bescheinigung 2025 desselben Kredits zusammenführen (sonst zählen die Zinsen doppelt).
  // Derselbe Kredit, wenn (a) ein Namensteil des Kreditgebers der Vorlage im neuen Eintrag oder auf dem Beleg steht, oder (b) der Beleg sagt, dass der Kredit vor dem Steuerjahr gewährt wurde, es genau eine offene Vorlage gibt und die Zinsen nicht gestiegen sind.
  function mergeLoanTemplates(s) {
    const STOP = new Set(['credit', 'bank', 'banque', 'services', 'service', 'financial', 'finance', 'luxembourg', 'societe', 'anonyme', 'group', 'groupe', 'kredit', 'pret', 'konsumkredit']); const toks = (v) => nrm(v).split(' ').filter((w) => w.length >= 4 && !STOP.has(w));
    const fromPrev = (i) => !!(i.prevYear || (i.docId && (s.docs.find((d) => d.id === i.docId) || {}).prev));      // Vorlage aus der Vorjahreserklärung – auch wenn sie schon mit „Geprüft“ bestätigt wurde
    const tpls = () => s.items.filter((i) => i.type === 'consumerLoan' && fromPrev(i) && !i.disabled); const news = s.items.filter((i) => i.type === 'consumerLoan' && !fromPrev(i) && !i.disabled && i.docId);
    news.forEach((n) => { const doc = s.docs.find((d) => d.id === n.docId) || {}; const hay = ' ' + nrm([n.data && n.data.creancier, doc.text || ''].join(' ')) + ' '; const all = tpls(); if (!all.length) return;
      let t = all.find((x) => toks(x.data && x.data.creancier).some((w) => hay.includes(' ' + w + ' ')));
      if (!t && all.length === 1) { const ym = String(doc.text || '').match(/(?:accord[ée]e?|gew[äa]hrt|abgeschlossen)[^.]{0,40}?(20\d\d)/i); const nI = +E.num(n.data && n.data.interets) || 0, tI = +E.num(all[0].data && all[0].data.interets) || 0; if (ym && +ym[1] < 2025 && nI > 0 && (!tI || nI <= tI * 1.05)) t = all[0]; }
      if (!t) return; if (!(n.data.relation) && t.data && t.data.relation) n.data.relation = t.data.relation; if (t.person && n.person === 'A' && t.person !== 'A' && !n.edited) { n.person = t.person; if (t.shareA !== undefined) n.shareA = t.shareA; }
      s.items = s.items.filter((i) => i !== t); });
  }
  // Versicherung / Altersvorsorge: Eintrag aus der Vorjahreserklärung (auch schon bestätigt), den eine Bescheinigung 2025 desselben Versicherers mit gleicher Prämie abdeckt, entfällt – sonst zählt der Vertrag doppelt.
  // Deckt auch den Fall ab, dass die Altersvorsorge (Art. 111bis) im Vorjahr als gewöhnliche Versicherung geführt wurde.
  function mergeInsuranceTemplates(s) {
    const fromPrev = (i) => !!(i.prevYear || (i.docId && (s.docs.find((d) => d.id === i.docId) || {}).prev)); const amt = (i) => +E.num(i.data && (i.type === 'insurance' ? i.data.prime : i.data.montant)) || 0; const near = (a, b) => a > 0 && Math.abs(a - b) < 1.5;
    const news = s.items.filter((i) => (i.type === 'insurance' || i.type === 'prevoyance') && !fromPrev(i) && !i.disabled && i.docId && !(i.data && i.data.src === 'avis'));
    news.forEach((n) => { const k = insKey(n.data && n.data.compagnie); if (!k) return; const cand = (x) => x !== n && fromPrev(x) && !x.edited && (x.type === 'insurance' || x.type === 'prevoyance') && insKey(x.data && x.data.compagnie) === k && (x.type === n.type || (n.type === 'prevoyance' && x.type === 'insurance')) && (x.type !== 'prevoyance' || x.person === n.person);
      let t = s.items.find((x) => cand(x) && near(amt(n), amt(x)));
      // Prämie geändert (z. B. Krankenversicherung): genau ein Vorjahres-Eintrag und genau ein neuer Eintrag dieses Versicherers und dieser Art gehören zusammen
      if (!t) { const ts = s.items.filter((x) => cand(x) && x.type === n.type), ns = news.filter((x) => x.type === n.type && insKey(x.data && x.data.compagnie) === k); if (ts.length === 1 && ns.length === 1) t = ts[0]; }
      if (t) s.items = s.items.filter((i) => i !== t); });
  }
  // Bausparen: Einträge aus der Vorjahreserklärung (auch schon bestätigt) entfallen, sobald ein Jahresauszug 2025 derselben Bausparkasse für denselben Unterzeichner vorliegt –
  // die Vorjahreserklärung fasst Verträge oft zusammen oder setzt nur den Höchstbetrag an, daher passt der Betrag nicht zwingend. Ohne Kennnummer zählt der gleiche Vertragsbeginn bei derselben Person.
  function mergeEpargneTemplates(s) {
    const fromPrev = (i) => !!(i.prevYear || (i.docId && (s.docs.find((d) => d.id === i.docId) || {}).prev)); const ck = (i) => nrm(i.data && i.data.caisse).split(' ')[0] || ''; const sv = (i) => String((i.data && i.data.souscripteur) || '').replace(/\D/g, '');
    const news = s.items.filter((i) => i.type === 'epargneLogement' && !fromPrev(i) && !i.disabled && i.docId);
    const drop = s.items.filter((t) => t.type === 'epargneLogement' && fromPrev(t) && !t.edited && !t.disabled && news.some((n) => ck(n) === ck(t) && (sv(t).length === 13 ? sv(n) === sv(t) : (n.person === t.person && t.data && t.data.debut && n.data && n.data.debut === t.data.debut))));
    if (drop.length) s.items = s.items.filter((i) => !drop.includes(i));
  }
  // Stände früherer Programmversionen in Ordnung bringen. Läuft bei jedem Laden und fasst nur eindeutige Fälle an.
  function heal(s) {
    // 0) Vorjahr: nur feste Angaben behalten – frühere Vorlagen mit Beträgen aus der Vorjahreserklärung (Versicherungen, Vorsorge, Bausparen, Lohn …) entfernen, solange sie nicht für 2025 bestätigt oder geändert wurden; beim Eigenheimkredit nur die Stammdaten behalten
    { const prevDoc = (i) => !!(i.docId && (s.docs.find((d) => d.id === i.docId) || {}).prev); const tpl = (i) => (i.prevYear || prevDoc(i)) && !i.y2025 && !i.edited;
      s.items = s.items.filter((i) => !(tpl(i) && i.type !== 'rental' && i.type !== 'homeLoan'));
      s.items.forEach((i) => { if (i.type === 'homeLoan' && tpl(i) && i.data) Object.keys(i.data).forEach((k) => { if (!['banque', 'relation', 'habitation', 'numero', 'rue', 'localite', 'annee', 'dispo', 'dette'].includes(k)) delete i.data[k]; }); }); }
    const docOf = (id) => s.docs.find((d) => d.id === id) || {}; const isSP = (i) => i.type === 'salary' || i.type === 'pension'; const brut = (i) => +E.num(i.data && i.data.brut) || 0;
    // 1) Beleg wurde schon von einer früheren Version rechnerisch geprüft, die Einträge standen damals aber grundsätzlich auf „prüfen“ → gelten jetzt als erledigt
    s.docs.forEach((d) => { if (d.verified || d.prev || d.status !== 'fertig' || !/^Gelesen und rechnerisch geprüft/.test(d.summary || '')) return; d.verified = true; s.items.forEach((i) => { if (i.docId === d.id && i.status === 'review' && !i.prevYear) i.status = 'ok'; }); });
    // 2) Rest einer unvollständigen Lesung: Lohn-/Renteneintrag ohne Brutto, obwohl dieselbe Person einen geprüften Eintrag hat → Arbeitsort übernehmen, Rest entfernen
    const good = (i) => isSP(i) && !i.prevYear && !i.disabled && brut(i) > 0 && docOf(i.docId).verified;
    s.items = s.items.filter((j) => {
      if (!isSP(j) || j.prevYear || j.edited || !j.docId || brut(j) > 0) return true;
      const g = s.items.find((i) => i !== j && i.type === j.type && i.person === j.person && good(i)); if (!g) return true;
      if (j.data && j.data.lieu && !g.data.lieu) g.data.lieu = j.data.lieu; return false;
    });
    // 2b) Mietobjekt aus einer älteren Version: Abschreibungssatz stand als Bruchteil (0,02 statt 2 %) → wurde hundertfach zu niedrig gerechnet; offene Vorjahreswerte kennzeichnen
    s.items.forEach((i) => { if (i.type !== 'rental' || !i.data) return; const d = i.data;
      ['amortRate', 'amort2Rate'].forEach((k) => { const r = +E.num(d[k]) || 0; if (r > 0 && r < 1) { d[k] = Math.round(r * 1e6) / 1e4; d.tauxFraction = true; } });
      if (i.prevYear && !i.tplYear) i.tplYear = i.prevYear;
      if (i.prevYear && !Array.isArray(i.stale)) i.stale = ['loyers', 'garages', 'chargesLoc', 'interets', 'dette', 'gerance', 'impotFoncier', 'entretienTotal', 'fraisDTotal', 'autresF'].filter((k) => d[k] !== undefined && d[k] !== '' && d[k] !== null); });
    // 2b2) Vorjahr: Jahreswerte, die noch aus der Vorjahres-Anlage stammen, werden gelöscht – nur die Stammdaten bleiben (Wunsch: keine Vermischung 2024/2025)
    s.items.forEach((i) => { if (i.type !== 'rental' || !i.data || !Array.isArray(i.stale) || !i.stale.length) return; i.stale.forEach((k) => { if (i.editedF && i.editedF[k]) return; if (k === 'dette' && i.data.dette != null && i.data.dette0 == null) i.data.dette0 = i.data.dette; delete i.data[k]; }); i.stale = []; });
    // 2c) Mietobjekt, bei dem nur noch die Grundsteuer aus dem Vorjahr stammt und dessen Belege geprüft sind → erledigt
    s.items.forEach((i) => { if (i.type !== 'rental' || !Array.isArray(i.stale) || !i.patches || !Object.keys(i.patches).length) return; if (i.stale.some((k) => k !== 'impotFoncier')) return; const ds = Object.keys(i.patches).map((id) => s.docs.find((d) => d.id === id)).filter(Boolean); if (!ds.length || !ds.every((d) => d.verified)) return; if (i.prevYear) i.prevYear = undefined; if (i.status === 'review') i.status = 'ok'; });
    // 2d) In einer älteren Version mit „Geprüft“ bestätigte Vorjahreswerte blieben als „Vorlage“ markiert (kein Knopf mehr, Schritt dauerhaft gelb) → gelten als bestätigt
    s.items.forEach((i) => { if (i.prevYear && i.status === 'ok' && !(isSP(i) && !(brut(i) > 0)) && i.type !== 'rental') i.prevYear = undefined; });
    learnHouseNo(s); s.items.forEach(vefaRule);
    // 2f) Konsumkredit ohne Restschuld, dessen Bescheinigung Nettobetrag, Raten und Laufzeit nennt → Restschuld nachrechnen
    s.items.forEach((i) => { if (i.type !== 'consumerLoan' || !i.docId || !i.data || (i.data.dette !== undefined && i.data.dette !== '' && +E.num(i.data.dette) > 0)) return; const dc = s.docs.find((d) => d.id === i.docId); if (!dc || !dc.text) return; try { const cb = creditBalance(dc.text, 2025, +E.num(i.data.interets) || null); if (cb) i.data.dette = cb.dette; } catch (e) { /* bleibt leer */ } }); try { mergeLoanTemplates(s); mergeInsuranceTemplates(s); mergeEpargneTemplates(s); } catch (e) { /* Vorlagen bleiben stehen */ }
    // 2e) Bankkredit im Schritt „Versicherungen & Konsumkredite“ hochgeladen, von einer älteren Version aber als Eigenheim-Kredit angelegt → Konsumkredit; der Zweck wird noch erfragt
    s.items.forEach((i) => { if (i.type !== 'homeLoan' || i.edited || i.prevYear || i.tpl || i.tplYear || !i.docId || (i.data && (i.data.annee || i.data.rue))) return; const dc = docOf(i.docId); if (dc.step !== 'ins') return; const d = i.data || {};
      i.type = 'consumerLoan'; i.data = { creancier: d.banque || '', dette: d.dette, interets: Math.round(((+E.num(d.interets) || 0) - (+E.num(d.subvention) || 0)) * 100) / 100 }; i.status = 'review'; });
    // 2f) Derselbe Bausparauszug aus zwei Dateien (frühere Versionen verglichen nur wortgleiche Einträge): den zweiten entfernen, fehlende Angaben in den ersten übernehmen
    { const drop = new Set(); const ep = s.items.filter((i) => i.type === 'epargneLogement' && !i.disabled && !i.prevYear && i.docId);
      ep.forEach((a, ai) => { if (drop.has(a)) return; ep.slice(ai + 1).forEach((b) => { if (drop.has(b) || !sameEpargne(a, b.data, b.docId)) return; const keep = b.edited && !a.edited ? b : a, gone = keep === a ? b : a; if (keep !== a) return; ['debut', 'souscripteur'].forEach((k) => { if (!keep.data[k] && gone.data[k]) keep.data[k] = gone.data[k]; }); if (keep.person === 'AB' && gone.person !== 'AB' && !keep.edited) { keep.person = gone.person; delete keep.shareA; } drop.add(gone); }); });
      if (drop.size) s.items = s.items.filter((i) => !drop.has(i)); }
    // 3) Derselbe Beleg steht zweimal in der Liste (alt und ohne Ergebnis, neu und geprüft) → den alten Listeneintrag entfernen
    s.docs = s.docs.filter((d) => d.prev || d.verified || d.status === 'liest …' || s.items.some((i) => i.docId === d.id) || !s.docs.some((o) => o !== d && o.verified && o.name === d.name && (d.size === undefined || o.size === d.size)));
  }
  function migrate(raw) {
    const s = Object.assign(defaultState(), raw || {}); const d = defaultState();
    for (let v = +s.v || 1; v < SCHEMA; v++) { if (MIGRATIONS[v]) MIGRATIONS[v](s); }
    s.v = SCHEMA;
    if (!s.hh || typeof s.hh !== 'object') s.hh = d.hh; ['A', 'B', 'adresse'].forEach((k) => { if (!s.hh[k] || typeof s.hh[k] !== 'object') s.hh[k] = d.hh[k]; });
    ['children', 'items', 'docs'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
    if (!s.settings || typeof s.settings !== 'object') s.settings = d.settings;
    if (!s.wiz || typeof s.wiz !== 'object') s.wiz = d.wiz; if (!s.wiz.ans || typeof s.wiz.ans !== 'object') s.wiz.ans = {}; if (!s.wiz.layout) { s.wiz.step = Math.max(0, (+s.wiz.step || 0) - 2); s.wiz.layout = 2; }      /* Start, Vorjahr und Familie sind ein Schritt geworden */
    /* Schritt „Alles hochladen“ steht seit 30.12.2026 ganz vorn: Wer schon Daten hat, bleibt auf seinem Schritt (Nummer + 1) */
    if (!s.wiz.up) { if (s.docs.length || s.items.length || +s.wiz.step > 0) s.wiz.step = (+s.wiz.step || 0) + 1; s.wiz.up = 1; }
    s.wiz.step = Math.max(0, Math.min(+s.wiz.step || 0, WSTEPS.length - 1));
    try { heal(s); } catch (e) { /* unerwarteter Stand: nichts anfassen */ }
    // Auslesen, das durch Schließen/Neuladen unterbrochen wurde
    s.docs.forEach((x) => { if (/^(liest|OCR)/.test(x.status || '')) { x.status = 'Fehler'; x.error = 'Das Auslesen wurde unterbrochen – bitte die Datei noch einmal hochladen.'; } });
    return s;
  }
  let S = defaultState();
  const UI = { tab: 'wizard', settings: false, resultScope: null, open: {}, busy: 0, lastResult: null, saveState: 'lokal', review: null, forms: {} };
  const CAP = { db: null, user: null, uid: null, sample: null, limits: null, downloads: null };

  function scopes() { const hh = S.hh; if ((hh.regime === 'married' || hh.regime === 'partners') && hh.collective) return ['AB']; const s = ['A']; if (hasB()) s.push('B'); return s; }
  function hasB() { return S.hh.regime !== 'single' && (S.hh.B?.prenom || S.hh.B?.nom || S.items.some((i) => i.person === 'B' || i.person === 'AB')); }
  function nameOf(p) { if (p === 'A') return S.hh.A?.prenom || 'Person A'; if (p === 'B') return S.hh.B?.prenom || 'Person B'; return 'Gemeinsam'; }
  /* GRUNDREGEL (gilt für jedes Steuerjahr): Werte aus der Vorjahreserklärung kommen NICHT in die neue Erklärung.
     Sie bleiben im Hintergrund als Kontrollliste („Was hattest du letztes Jahr – fehlt dafür noch ein Beleg?“).
     In die Erklärung kommt ein Eintrag aus dem Vorjahr erst, wenn ein Beleg des neuen Jahres ihn ersetzt, wenn du ihn änderst
     oder wenn du ausdrücklich „Gilt auch 2025“ wählst. Fest bleibende Angaben (Personen, Anschrift, Kinder, Kaufdaten und
     Abschreibung eines Mietobjekts) werden weiter übernommen; nur Jahresbeträge nicht. */
  const INCOME = new Set(['salary', 'pension', 'rental', 'capital', 'liberal', 'commercial', 'jetons']);
  function fromPrevDoc(i) { return !!(i && i.docId && (S.docs.find((d) => d.id === i.docId) || {}).prev); }
  function isRef(i) {
    if (!i || i.disabled || i.y2025) return false;
    if (i.edited) return false;
    if (i.type === 'rental') return !!i.prevYear;      // Mietobjekt: wird aktiv, sobald die Jahreswerte 2025 da sind (settleRental)
    // Feld 1501 (freiwillige Beiträge zur gesetzlichen Sozialversicherung) braucht einen Beleg 2025 oder deine ausdrückliche Bestätigung – sonst ist es der Wert aus dem Vorjahr, auch wenn eine ältere Programmversion ihn als „geprüft“ oder „geändert“ führt
    return !!(i.prevYear || fromPrevDoc(i));
  }
  // Arbeitskopie für Rechnung und Formular: ohne Vorjahres-Einträge; bei Mietobjekten ohne die noch nicht erneuerten Jahreswerte
  function effState() {
    const x = Object.assign({}, S); x.items = S.items.filter((i) => !isRef(i)).map((i) => { if (i.type !== 'rental' || !Array.isArray(i.stale) || !i.stale.length || i.edited) return i; const c = Object.assign({}, i, { data: Object.assign({}, i.data) }); i.stale.forEach((k) => { delete c.data[k]; }); return c; });
    return x;
  }
  // Schritt Vorsorge: eigene Beiträge zur Betriebsrente (Zusatzpensionsregime, Feld 1605/1606) direkt eintragen
  function regBox(st) {
    if (st.k !== 'vors' || S.items.some((i) => i.type === 'regCompl' && !i.disabled && !isRef(i))) return '';
    const ps = S.hh.collective && S.hh.B && (S.hh.B.nom || S.hh.B.prenom) ? ['A', 'B'] : ['A'];
    return `<div class="need"><b>Zahlst du selbst in eine Betriebsrente (Zusatzpensionsregime)?</b><p>Eigene Beiträge 2025, z. B. 100 € im Monat = 1.200 € (abziehbar bis 1.200 € je Person, Feld 1605). Nur eintragen, was <b>du</b> einzahlst – nicht den Anteil des Arbeitgebers.</p><div class="btnrow">${ps.map((p) => `<label class="fld" style="max-width:220px"><span>${esc(nameOf(p))}</span><input type="text" inputmode="decimal" id="regAmt_${p}" placeholder="z. B. 1.200"></label>`).join('')}<button class="btn sm primary" id="regAdd">Übernehmen</button></div></div>`;
  }
  function computeAll() {
    const S0 = S; S = effState(); try {
    const out = {}; for (const sc of scopes()) out[sc] = E.compute(S, sc);
    let cmp = null;
    if (S.hh.regime === 'married' || S.hh.regime === 'partners') {
      const coll = E.compute(S, 'AB'); const sB = JSON.parse(JSON.stringify(S)); sB.hh.collective = false; const a = E.compute(sB, 'A'), b = E.compute(sB, 'B');
      cmp = { coll: coll.summary, indiv: { A: a.summary, B: b.summary, total: a.summary.soldeInklCadep + b.summary.soldeInklCadep, tax: a.summary.taxTotal + b.summary.taxTotal } };
    }
    UI.lastResult = { out, cmp }; return UI.lastResult;
    } finally { S = S0; }
  }

  // ---------- Speichern ----------
  let saveTimer = null, saving = false, saveAgain = false;
  function touch() { S.updated = new Date().toISOString(); try { localStorage.setItem('lux-steuer-2025', JSON.stringify(S)); } catch (e) { /* ignorieren */ } clearTimeout(saveTimer); saveTimer = setTimeout(saveRemote, 1200); setSaveState('ändert …'); refreshLive(); if (window.FormSync) window.FormSync(); if (window.FileSync) window.FileSync.changed(); if (window.ServerSync) window.ServerSync.changed(); }
  async function saveRemote() {
    if (!CAP.db || !CAP.uid) { setSaveState(CAP.dbTried ? 'nur in diesem Browser' : 'lokal'); return; }
    if (saving) { saveAgain = true; return; }
    saving = true; setSaveState('speichert …');
    try { await CAP.db.collection('data/users/' + CAP.uid).doc('steuer2025').set({ json: JSON.stringify(S), updated: S.updated }); setSaveState('gespeichert'); }
    catch (e) { setSaveState(e && e.code === 'quota_exceeded' ? 'Speicher voll – Sicherung exportieren' : 'nur in diesem Browser'); }
    saving = false; if (saveAgain) { saveAgain = false; saveRemote(); }
  }
  function setSaveState(t) { UI.saveState = t; const el = $('#saveState'); if (el) el.textContent = t; }

  // ---------- Rendering ----------
  const TABS = [['start', 'Übersicht'], ['dokumente', 'Dokumente'], ['haushalt', 'Haushalt'], ['belege', 'Belege & Beträge'], ['berechnung', 'Berechnung'], ['formular', 'Formular & PDF'], ['regeln', 'Regeln & Quellen']];
  function render() {
    const r = computeAll();
    $('#nav').innerHTML = stepper();
    S.wiz = S.wiz || { step: 0, up: 1, ans: {} }; S.wiz.ans = S.wiz.ans || {};
    $('#side').innerHTML = previewNote() + (UI.viewer ? vViewer() : UI.settings ? vSettings(r) : UI.assign ? vAssign() : vStep(r));
    { const app = document.querySelector('.app'); if (app) app.classList.toggle('viewing', !!UI.viewer); if (UI.viewer) { const h = document.querySelector('#side .docpage.hit'); if (h && UI.viewer.scrolled !== UI.viewer.idx + ':' + h.src) { UI.viewer.scrolled = UI.viewer.idx + ':' + h.src; h.scrollIntoView({ block: 'start' }); } } }
    refreshLive();
    if (window.WIZ_onChange) window.WIZ_onChange();
  }
  function primary(r) { const k = Object.keys(r.out)[0]; return r.out[k]; }
  function refreshLive() {
    const r = computeAll(); const scs = Object.keys(r.out);
    const total = scs.reduce((s, k) => s + r.out[k].summary.soldeInklCadep, 0);
    const el = $('#live'); if (!el) return;
    const refund = total < 0;
    el.innerHTML = `<div class="live-k">${refund ? 'Voraussichtliche Erstattung' : total > 0 ? 'Voraussichtliche Nachzahlung' : 'Saldo'}</div><div class="live-v ${refund ? 'good' : total > 0 ? 'bad' : ''}">${eur(Math.abs(total), 0)}</div><div class="live-s">${scs.map((k) => `Klasse ${r.out[k].summary.cls}${scs.length > 1 ? ' (' + nameOf(k) + ')' : ''} · Steuer ${eur(r.out[k].summary.taxTotal, 0)}`).join('<br>')}</div><div class="live-save">Stand: <span id="saveState">${esc(UI.saveState)}</span></div>${syncLine()}`;
  }
  // Projektdatei auf dem PC (js/filesync.js): darüber kann Claude in der Desktop-App direkt mitarbeiten
  function syncLine() {
    const V = window.ServerSync; if (!V) return ''; const st = V.status();
    if (st.state === 'on') return '<div class="live-sync on" title="Stand und Belege liegen geschützt auf deinem Server; Änderungen von Claude kommen von selbst">Server-Speicher: verbunden ✓</div>';
    if (st.state === 'connecting') return '<div class="live-sync">Server-Speicher: verbindet …</div>';
    if (st.state === 'offline') return '<div class="live-sync">Server-Speicher: gerade nicht erreichbar – wird nachgeholt</div>';
    return '';
  }

  function projectFileLine() {
    const F = window.FileSync; if (!F || !F.supported) return '';
    const s = F.status();
    if (s.state === 'on') return `<div class="live-sync on" title="Jeder Stand wird auch in dieser Datei gespeichert; Änderungen darin übernimmt das Programm von selbst.">Projektdatei: <b>${esc(s.name)}</b> ✓<br><small>Claude kann darin mitarbeiten</small></div>`;
    if (s.state === 'needs') return `<div class="live-sync"><button class="btn sm primary" id="syncReconnect">Projektdatei wieder verbinden</button><small>„${esc(s.name)}“ – ein Klick, dann „Bei jedem Besuch zulassen“</small></div>`;
    return `<div class="live-sync"><button class="btn sm" id="syncConnect">Projektdatei auf dem PC anlegen</button><small>Damit Claude direkt eintragen kann</small></div>`;
  }
  function syncBox() {
    const I = window.FileSync && window.FileSync.inbox; if (!I) return ''; const s = I.status(); if (!s.supported || s.state === 'on') return '';
    return `<div class="need notebox"><b>Claude soll Belege und Korrekturen direkt eintragen können?</b><p>Gib einmal einen Ordner frei – am besten <b>Desktop → Déclaration Impots 2025</b>. Das Programm legt darin den Unterordner „Claude-Eingang“ an. Was Claude (Claude-Desktop-App) dort hineinlegt – Belege oder Korrekturen, um die du ihn bittest –, liest das Programm nach wenigen Sekunden selbst ein und zeigt an, was geändert wurde. Nichts geht über den Server.</p><div class="btnrow">${s.state === 'needs' ? '<button class="btn sm primary" id="inboxReconnect">Ordner für Claude wieder freigeben</button>' : '<button class="btn sm primary" id="inboxConnect">Ordner für Claude freigeben</button>'}</div><small class="muted">Edge fragt danach, ob die Seite den Ordner bearbeiten darf: „Bei jedem Besuch zulassen“ wählen, dann musst du das nie wieder bestätigen.</small></div>`;
  }
  function projectFileBox() {
    const F = window.FileSync; if (!F || !F.supported || F.status().state === 'on') return '';
    return `<div class="need notebox"><b>Claude direkt eintragen lassen</b><p>Lege einmal eine Projektdatei auf deinem <b>Desktop</b> an. Das Programm speichert jeden Stand auch dort, und was Claude (Claude-Desktop-App) in diese Datei schreibt, erscheint hier nach wenigen Sekunden – mit einem Hinweis, was geändert wurde. Die Daten bleiben auf deinem PC.</p><div class="btnrow">${F.status().state === 'needs' ? '<button class="btn sm primary" id="syncReconnect">Projektdatei wieder verbinden</button>' : '<button class="btn sm primary" id="syncConnect">Projektdatei auf dem Desktop anlegen</button>'}</div><small class="muted">Edge fragt danach, ob die Seite die Datei bearbeiten darf: „Bei jedem Besuch zulassen“ wählen, dann musst du das nie wieder bestätigen.</small></div>`;
  }

  function tile(k, v, sub, cls) { return `<div class="tile ${cls || ''}"><div class="tk">${k}</div><div class="tv">${v}</div>${sub ? `<div class="ts">${sub}</div>` : ''}</div>`; }
  function vStart(r) {
    const scs = Object.keys(r.out);
    const docsTodo = checklist();
    let h = `<section class="hero"><div><h1>Einkommensteuererklärung 2025</h1><p class="lead">Unterlagen hochladen oder fotografieren, Beträge prüfen, offiziellen Vordruck 100 ausgefüllt herunterladen. Abgabe bis <b>31.12.2026</b> über MyGuichet.lu (PDF-Upload) oder per Post.</p></div>
      <div class="hero-act"><label class="btn primary" for="fileIn">Dokumente hinzufügen</label><label class="btn" for="prevIn">Vorjahreserklärung hochladen</label><button class="btn" data-go="haushalt">Haushalt erfassen</button></div></section>`;
    for (const sc of scs) {
      const s = r.out[sc].summary; const ref = s.soldeInklCadep < 0;
      h += `<section><h2>${scs.length > 1 ? 'Erklärung ' + esc(nameOf(sc)) : sc === 'AB' ? 'Zusammenveranlagung ' + esc(nameOf('A')) + ' & ' + esc(nameOf('B')) : 'Ergebnis'}</h2><div class="tiles">
        ${tile(ref ? 'Erstattung' : s.soldeInklCadep > 0 ? 'Nachzahlung' : 'Saldo', eur(Math.abs(s.soldeInklCadep), 0), s.totalNet ? 'inkl. Pflegeversicherung ' + eur(s.cadep, 0) : 'Noch keine Einkünfte erfasst', ref ? 'good' : s.soldeInklCadep > 0 ? 'bad' : '')}
        ${tile('Steuer + Beschäftigungsfonds', eur(s.taxTotal, 0), 'Klasse ' + s.cls + ' · Ø ' + (s.avgRate * 100).toFixed(1) + ' %')}
        ${tile('Bereinigtes Einkommen', eur(s.ria, 0), 'Einkünfte ' + eur(s.totalNet, 0))}
        ${tile('Grenzsteuersatz', (s.marginal * 100).toFixed(1) + ' %', 'Wert jedes weiteren Abzugs je 100 €: ' + eur(s.marginal * 100, 0))}
      </div></section>`;
    }
    if (r.cmp) {
      const c = r.cmp; const better = c.coll.taxTotal <= c.indiv.tax ? 'coll' : 'indiv'; const diff = Math.abs(c.coll.taxTotal - c.indiv.tax);
      h += `<section class="note-box"><h3>Zusammen- oder Einzelveranlagung?</h3><p>Zusammen (Klasse 2): <b>${eur(c.coll.taxTotal, 0)}</b> Steuer · Einzeln (Klasse 1, je eigene Einkünfte): <b>${eur(c.indiv.tax, 0)}</b>. ${better === 'coll' ? 'Die Zusammenveranlagung' : 'Die Einzelveranlagung'} ist um <b>${eur(diff, 0)}</b> günstiger. Umschalten unter „Haushalt“.</p></section>`;
    }
    const all = scs.flatMap((k) => r.out[k].warn.map((w) => [k, w])); const tips = scs.flatMap((k) => r.out[k].tips.map((t) => [k, t]));
    const review = S.items.filter((i) => i.status === 'review').length;
    h += `<section class="cols"><div><h3>Noch zu tun</h3><ul class="todo">${docsTodo.map((t) => `<li class="${t.ok ? 'ok' : ''}"><span class="chk">${t.ok ? '✓' : ''}</span><div><b>${esc(t.t)}</b><small>${esc(t.d)}</small></div></li>`).join('')}${review ? `<li><span class="chk warn">!</span><div><b>${review} ${review === 1 ? 'Position' : 'Positionen'} aus KI-Erkennung prüfen</b><small>Unter „Belege & Beträge“ gelb markiert.</small></div></li>` : ''}</ul></div>
      <div><h3>Hinweise & Spartipps</h3><ul class="tips">${all.map(([k, w]) => `<li class="w">${esc(w)}</li>`).join('')}${tips.map(([k, t]) => `<li>${esc(t.text)}${t.saving ? ` <span class="pill good">bis ${eur(t.saving, 0)} Steuer</span>` : ''}</li>`).join('') || '<li class="muted">Noch keine Hinweise.</li>'}</ul>
      <div class="ai-review"><button class="btn" id="aiReview">KI-Prüfung auf vergessene Abzüge</button><div id="aiReviewOut" class="ai-out">${UI.review ? md(UI.review) : ''}</div></div></div></section>`;
    return h;
  }
  function checklist() {
    const hasT = (t, p) => S.items.some((i) => i.type === t && (!p || i.person === p || i.person === 'AB'));
    const hasPay = (p) => S.items.some((i) => (i.type === 'salary' || i.type === 'pension') && i.person === p && +E.num(i.data?.brut) > 0);
    const L = [];
    L.push({ t: 'Haushalt & Personalien', d: 'Namen, Matrikelnummern, Adresse, Familienstand, Kinder', ok: !!(S.hh.A?.nom && S.hh.A?.matricule && S.hh.adresse?.cp) });
    L.push({ t: `Lohnbescheinigung 2025 ${nameOf('A')}`, d: 'Certificat de rémunération (Pflichtanlage)', ok: hasPay('A') });
    if (S.hh.regime !== 'single') L.push({ t: `Lohnbescheinigung 2025 ${nameOf('B')}`, d: 'Certificat de rémunération / Gehaltsbescheinigung CGPO', ok: hasPay('B') });
    L.push({ t: 'Kreditbescheinigungen', d: 'Zinsen 2025 + Restschuld 31.12. (Eigenheim, Mietobjekt, Konsumkredite)', ok: hasT('homeLoan') || hasT('consumerLoan') || S.items.some((i) => i.type === 'rental' && +i.data?.interets > 0) });
    L.push({ t: 'Versicherungsbescheinigungen', d: 'Leben, Haftpflicht, Unfall, Zusatzkranken, Restschuld', ok: hasT('insurance') });
    L.push({ t: 'Mietobjekt: Abrechnung der Verwaltung', d: 'Mieteinnahmen, Gérance, Nebenkosten, Kaufurkunde für AfA', ok: hasT('rental') });
    L.push({ t: 'Kapitalerträge', d: 'Jahressteuerbescheinigung Broker: Dividenden, Quellensteuer', ok: hasT('capital') });
    if (S.children.length) L.push({ t: 'Kinderbetreuung', d: 'Rechnungen Maison relais / Crèche (eigene Kosten nach Chèque-Service)', ok: hasT('childcare') });
    return L;
  }

  function vDocs() {
    const lim = CAP.limits; const canAI = !!CAP.sample;
    let h = `<section><h1>Dokumente</h1><p class="lead">PDFs, Fotos oder Scans hochladen. Die KI erkennt die Belegart, liest die Beträge aus und legt Positionen an, die du anschließend prüfst. Bilder werden nicht gespeichert – nur die erkannten Werte.</p>
      <label class="drop" id="drop" for="fileIn"><b>Dateien hierher ziehen oder auswählen</b><span>PDF, JPG, PNG, WebP · Lohnbescheinigungen, Kredit- und Versicherungsbescheinigungen, Verwalterabrechnung, Broker-Steuerbescheinigung, Rechnungen Kinderbetreuung …</span></label>
      <div class="prevbox"><div><b>Vorjahreserklärung als Basis</b><span>Lade deine Erklärung 2024 (oder älter) bzw. den Steuerbescheid hoch. Übernommen werden Personalien, Matrikelnummern, Adresse, Aktennummer, Familienstand, Kinder sowie wiederkehrende Verträge (Kredite, Versicherungen, Vorsorge, Bausparen, Mietobjekt, Kinderbetreuung) als Vorlage. Am besten das ausgefüllte PDF aus MyGuichet.lu – das wird ohne KI exakt gelesen; Scans und Fotos liest die KI.</span></div><label class="btn primary" for="prevIn">Vorjahreserklärung hochladen</label></div>
      ${canAI ? '' : '<p class="warnline">KI-Erkennung ist in dieser Ansicht nicht verfügbar. Beträge können unter „Belege & Beträge“ manuell eingetragen werden.</p>'}
      <div class="textin"><label for="freeText"><b>Oder Angaben als Text eingeben</b> – z. B. „Lebensversicherung Foyer 1.240 € für Anna, Spende Caritas 150 €“</label><textarea id="freeText" rows="3" placeholder="Freitext …"></textarea><button class="btn" id="freeTextGo" ${canAI ? '' : 'disabled'}>Text auswerten</button></div>
    </section>`;
    h += `<section><h2>Verarbeitete Dokumente</h2>${S.docs.length ? '' : '<p class="muted">Noch keine Dokumente.</p>'}<div class="doclist">${S.docs.slice().reverse().map((d) => {
      const its = S.items.filter((i) => i.docId === d.id);
      return `<div class="doc ${d.status}"><div class="doc-h"><b>${esc(d.name)}</b><span class="pill ${d.status === 'fertig' ? 'good' : d.status === 'Fehler' ? 'bad' : 'warn'}">${esc(d.status)}</span></div>
        ${d.docType ? `<div class="doc-t">${esc(d.docType)}${d.issuer ? ' · ' + esc(d.issuer) : ''}</div>` : ''}${d.error ? `<p class="bad">${esc(d.error)}</p>` : ''}
        ${(d.warnings || []).map((w) => `<p class="warnline">${esc(w)}</p>`).join('')}
        ${its.length ? `<ul class="mini">${its.map((i) => `<li><span class="tag">${esc(TYPES[i.type]?.label || i.type)}</span> ${esc(nameOf(i.person))}: ${esc(itemHeadline(i))}</li>`).join('')}</ul>` : ''}
        <div class="doc-a">${d.status !== 'liest …' && !d.prev ? `<button class="btn sm" data-redo="${d.id}" title="Datei erneut wählen und neu auslesen">Neu lesen</button>` : ''}<button class="btn sm ghost" data-deldoc="${d.id}">Entfernen (inkl. Positionen)</button></div></div>`;
    }).join('')}</div></section>`;
    return h;
  }
  function itemHeadline(i) { const d = i.data || {}; const n = (k) => (d[k] !== undefined && d[k] !== '' ? eur(+d[k]) : ''); const map = { salary: () => (n('brut') ? `${d.employer || ''} brutto ${n('brut')}` : 'Platzhalter – Lohnbescheinigung 2025 fehlt'), pension: () => `brutto ${n('brut')}`, capital: () => `${d.broker || ''} ${n('gross')}`, rental: () => `${d.adresse || ''} Miete ${n('loyers')}`, homeLoan: () => `${d.banque || ''} Zinsen ${n('interets')}`, consumerLoan: () => `${d.creancier || ''} Zinsen ${n('interets')}`, insurance: () => `${d.compagnie || ''} ${d.risque || ''} ${n('prime')}`, childcare: () => `${d.prestataire || ''} ${n('annuel') || n('mensuel')}`, liberal: () => `${d.activite || ''} ${n('recettes')}`, commercial: () => `${d.activite || ''} ${n('recettes')}`, jetons: () => `${d.payeur || ''} brutto ${n('brut')}` }; return (map[i.type] ? map[i.type]() : (d.description || d.beneficiaire || d.compagnie || d.caisse || '') + ' ' + (n('montant') || n('gain'))).trim(); }

  function inp(path, label, type, opts) {
    const v = deepGet(S, path); const id = 'f_' + path.replace(/\./g, '_');
    if (type === 's') return `<label class="fld"><span>${label}</span><select id="${id}" data-bind="${path}">${opts.map(([k, l]) => `<option value="${k}" ${String(v ?? '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    if (type === 'b') return `<label class="chkfld"><input type="checkbox" id="${id}" data-bind="${path}" ${v ? 'checked' : ''}> <span>${label}</span></label>`;
    return `<label class="fld"><span>${label}</span><input id="${id}" data-bind="${path}" type="${type === 'd' ? 'date' : 'text'}" value="${esc(v ?? '')}" ${type === 'n' ? 'inputmode="decimal"' : ''}></label>`;
  }
  function vHaushalt() {
    const hh = S.hh; const pers = (p) => `<div class="card"><h3>${p === 'A' ? 'Steuerpflichtige/r' : 'Ehepartner/in / Partner/in'}</h3><div class="grid">${inp(`hh.${p}.nom`, 'Name', 't')}${inp(`hh.${p}.prenom`, 'Vorname', 't')}${inp(`hh.${p}.matricule`, 'Nationale Matrikelnummer (13 Ziffern)', 't')}${inp(`hh.${p}.lieuNaissance`, 'Geburtsort (Ort / Land)', 't')}${inp(`hh.${p}.profession`, 'Beruf', 't')}${inp(`hh.${p}.tel`, 'Telefon (tagsüber)', 't')}${inp(`hh.${p}.email`, 'E-Mail', 't')}</div></div>`;
    let h = `<section><h1>Haushalt</h1>
      <div class="card"><h3>Familienstand & Veranlagung</h3><div class="grid">
        ${inp('hh.regime', 'Lebenssituation', 's', [['single', 'Alleinstehend'], ['married', 'Verheiratet'], ['partners', 'Eingetragene Partnerschaft (PACS)'], ['cohab', 'Unverheiratet zusammenlebend']])}
        ${inp('hh.etatCivil', 'Familienstand (Formular)', 's', [['celibataire', 'Ledig'], ['marie', 'Verheiratet'], ['divorce', 'Geschieden'], ['veuf', 'Verwitwet']])}
        ${(hh.regime === 'married' || hh.regime === 'partners') ? inp('hh.collective', 'Zusammenveranlagung (Klasse 2)', 'b') : ''}
        ${hh.regime === 'partners' ? inp('hh.partenariatDate', 'Datum der Partnerschaftserklärung', 'd') : ''}
        ${inp('hh.classeManuelle', 'Steuerklasse', 's', [['auto', 'automatisch ermitteln'], ['1', '1'], ['1a', '1a'], ['2', '2']])}
        ${inp('hh.dossier', 'Aktennummer (falls vorhanden)', 't')}
        ${inp('hh.bureau', 'Steuerbüro (bureau d’imposition)', 't')}
        ${hh.regime === 'single' || hh.regime === 'cohab' ? inp('hh.cimDemande', 'CIM beantragen (alleinerziehend, anderer Elternteil wohnt nicht im Haushalt)', 'b') : ''}
      </div>${hh.regime === 'partners' && hh.collective ? '<p class="hint">Partner: Zusammenveranlagung nur, wenn die Partnerschaft das ganze Jahr 2025 bestand und ein gemeinsamer Wohnsitz bestand. Beim ersten Mal Partnerschaftserklärung beilegen.</p>' : ''}${hh.regime === 'cohab' ? '<p class="hint">Unverheiratete Paare geben getrennte Erklärungen ab. Gemeinsame Kinder geben nur dem Elternteil, dem die Steuerermäßigung zusteht, die Klasse 1a.</p>' : ''}</div>
      ${pers('A')}${hh.regime !== 'single' ? pers('B') : ''}
      <div class="card"><h3>Wohnsitz</h3><div class="grid">${inp('hh.adresse.numero', 'Hausnummer', 't')}${inp('hh.adresse.rue', 'Straße', 't')}${inp('hh.adresse.cp', 'Postleitzahl', 't')}${inp('hh.adresse.localite', 'Ort', 't')}${inp('hh.adresse.pays', 'Land', 't')}</div></div>
      <div class="card"><h3>Kinder</h3>${S.children.map((k, i) => `<div class="kid"><div class="grid">${inp(`children.${i}.nom`, 'Name', 't')}${inp(`children.${i}.prenom`, 'Vorname', 't')}${inp(`children.${i}.matricule`, 'Matrikelnummer', 't')}${inp(`children.${i}.naissance`, 'Geburtsdatum', 'd')}${inp(`children.${i}.household`, 'Lebt im Haushalt', 'b')}${hh.regime === 'cohab' ? inp(`children.${i}.attributaire`, 'Steuerermäßigung bei', 's', [['A', nameOf('A')], ['B', nameOf('B')]]) : ''}</div><button class="btn sm ghost" data-delkid="${i}">Kind entfernen</button></div>`).join('')}<button class="btn" id="addKid">Kind hinzufügen</button></div>
    </section>`;
    return h;
  }
  function personSel(it) {
    const opts = S.hh.regime === 'single' ? [['A', nameOf('A')]] : [['A', nameOf('A')], ['B', nameOf('B')], ['AB', 'Gemeinsam']];
    return `<label class="fld sm"><span>Person</span><select data-ip="${it.id}" data-f="person">${opts.map(([k, l]) => `<option value="${k}" ${it.person === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>${it.person === 'AB' ? `<label class="fld sm"><span>Anteil ${esc(nameOf('A'))} %</span><input data-ip="${it.id}" data-f="shareA" value="${esc(it.shareA ?? 50)}" inputmode="decimal"></label>` : ''}`;
  }
  // Kredit aus einer Bankbescheinigung: Der Zweck steht nicht auf dem Beleg – ein Klick ordnet ihn zu (Konsumkredit mit Zweck oder eigene Wohnung)
  function purposeBtns(it) { const b = (what, label) => `<button class="btn sm" data-purpose="${it.id}|${what}">${label}</button>`; return `<span class="purpose">${b('Auto', 'Auto')}${b('PV-Anlage', 'PV-Anlage')}${b('Konsumkredit', 'Anderer Konsum')}${b('home', 'Eigene Wohnung')}</span>`; }
  function setPurpose(id, what) {
    const it = S.items.find((i) => i.id === id); if (!it || (it.type !== 'homeLoan' && it.type !== 'consumerLoan')) return; const d = it.data || {};
    if (what === 'home') { if (it.type === 'consumerLoan') { it.type = 'homeLoan'; it.data = { banque: d.creancier || '', dette: d.dette, interets: d.interets }; } }
    else { if (it.type === 'homeLoan') { it.type = 'consumerLoan'; it.data = { creancier: d.banque || '', dette: d.dette, interets: Math.round((E.num(d.interets) - E.num(d.subvention)) * 100) / 100 }; } it.data.relation = what; }
    Object.keys(it.data).forEach((k) => (it.data[k] === undefined || it.data[k] === '') && delete it.data[k]); it.status = 'ok'; it.edited = true; UI.open[it.id] = false; touch(); render();
  }
  function originOf(it) { const dc = it.docId && S.docs.find((d) => d.id === it.docId); if (dc && dc.prev) return 'Erklärung ' + (dc.prevYear || 'des Vorjahres') + (it.y2025 ? ' – von dir für 2025 übernommen' : ''); if (dc) return 'Beleg „' + dc.name + '“'; if (it.docId) return 'Beleg (nicht mehr vorhanden)' + (it.y2025 ? ' – von dir bestätigt' : ''); return it.y2025 ? 'von dir eingetragen' : 'ohne Beleg (ältere Programmversion)'; }
  function itemCard(it) {
    const T = TYPES[it.type] || TYPES.note; const open = UI.open[it.id] ?? (it.status === 'review' || !it.docId);
    const extra = it.type === 'rental' ? rentalInfo(it) : it.type === 'homeLoan' ? homeInfo(it) : '';
    return `<div class="item ${it.status === 'review' ? 'review' : ''} ${it.disabled ? 'off' : ''}" id="it_${it.id}"><div class="item-h" data-toggle="${it.id}"><span class="badge">${T.icon}</span><div class="item-t"><b>${esc(T.label)}</b><small>${esc(nameOf(it.person))} · ${esc(itemHeadline(it) || '—')}</small></div>${it.prevYear ? `<span class="pill">${it.type === 'rental' ? 'Stammdaten ' : 'Vorlage '}${esc(it.prevYear)}</span>` : ''}${(it.status === 'review' || it.prevYear) && !(it.type === 'rental' && it.prevYear) ? `<button class="btn sm primary okbtn" data-ok="${it.id}" title="Angaben stimmen – als geprüft markieren">Geprüft ✓</button>` : it.docId ? '<span class="pill">aus Dokument</span>' : ''}<span class="chev">${open ? '▾' : '▸'}</span></div>
      ${open ? `<div class="item-b"><div class="grid">${personSel(it)}${T.fields.map(([k, l, ty, op]) => fieldFor(it, k, l, ty, op)).join('')}</div>${it.prevYear && (it.type === 'salary' || it.type === 'pension') ? `<p class="warnline">Platzhalter aus ${esc(it.prevYear)} (Arbeitsort, Fahrtkosten). Lohnbescheinigung 2025 hochladen – sie ersetzt diesen Eintrag automatisch.</p>` : it.type === 'rental' && it.prevYear ? `<p class="warnline">Stammdaten aus ${esc(it.prevYear)}. Mieten, Zinsen und Kosten 2025 fehlen – Abrechnung 2025 hochladen.</p>` : it.prevYear ? `<p class="warnline">Werte aus ${esc(it.prevYear)} – auf 2025 aktualisieren.</p>` : ''}<p class="evi">Aus: ${esc(originOf(it))}</p>${extra}
        ${(it.type === 'homeLoan' || it.type === 'consumerLoan') && it.docId && !it.prevYear && !(it.data && it.data.annee) ? `<p class="hint">Wofür ist dieser Kredit? ${purposeBtns(it)}</p>` : ''}
        <div class="item-a">${(it.status === 'review' || it.prevYear) && !(it.type === 'rental' && it.prevYear) ? `<button class="btn sm primary" data-ok="${it.id}">Geprüft</button>` : ''}<button class="btn sm" data-dis="${it.id}">${it.disabled ? 'Aktivieren' : 'Nicht berücksichtigen'}</button><button class="btn sm ghost" data-del="${it.id}">Löschen</button></div></div>` : ''}</div>`;
  }
  function fieldFor(it, k, l, ty, op) {
    const v = it.data?.[k];
    if (ty === 's') return `<label class="fld"><span>${l}</span><select data-ip="${it.id}" data-f="data.${k}">${op.map(([a, b]) => `<option value="${a}" ${v === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
    if (ty === 'b') return `<label class="chkfld"><input type="checkbox" data-ip="${it.id}" data-f="data.${k}" ${v ? 'checked' : ''}> <span>${l}</span></label>`;
    return `<label class="fld"><span>${l}</span><input data-ip="${it.id}" data-f="data.${k}" type="${ty === 'd' ? 'date' : 'text'}" value="${esc(v ?? '')}" ${ty === 'n' ? 'inputmode="decimal"' : ''}></label>`;
  }
  function rentalInfo(it) {
    const R = E.rental(it); const sug = E.suggestAmortRate(it.data?.acheve, it.data?.achete);
    return `<div class="calcbox"><div>Mieteinnahmen <b>${eur(R.loyers)}</b></div><div>Werbungskosten ${R.forfait ? '(Pauschale)' : ''} <b>${eur(R.part402)}</b> + Zinsen/Sonstige <b>${eur(R.non)}</b></div><div>davon AfA <b>${eur(R.amort)}</b></div><div class="res">Einkünfte <b>${eur(R.net)}</b></div><p class="hint">AfA-Vorschlag: ${sug.rate} % – ${esc(sug.why)}.${!it.data?.amortBase && it.data?.prix ? ' AfA-Basis = (Kaufpreis + Notar − Grundstück − TVA-Rückerstattung).' : ''} ${R.hint ? esc(R.hint) : ''}</p>${(+it.data?.amortRate || 0) === 0 ? `<button class="btn sm" data-amort="${it.id}">AfA ${sug.rate} % und Basis übernehmen</button>` : ''}</div>`;
  }
  function homeInfo(it) { const c = E.habitCap(it.data?.annee); const n = ((S.hh.collective && (S.hh.regime === 'married' || S.hh.regime === 'partners')) ? 2 : 1) + S.children.filter((k) => k.household !== false).length; return `<div class="calcbox"><div>${esc(c.label)} × ${n} Personen = <b>${c.cap === Infinity ? 'unbegrenzt' : eur(c.cap * n, 0)}</b></div><p class="hint">Jahr der Verfügbarkeit = Jahr, ab dem die Wohnung selbst genutzt werden konnte (Festsetzung des Nutzungswerts). Der Nutzungswert beträgt 0 €.</p></div>`; }
  function vBelege() {
    let h = `<section><h1>Belege & Beträge</h1><p class="lead">Alle Positionen, die in die Berechnung eingehen. Gelb = von der KI erkannt, bitte gegen den Beleg prüfen.</p>
      <div class="addbar"><select id="addType">${GROUPS.map((g) => `<optgroup label="${g}">${Object.entries(TYPES).filter(([, t]) => t.group === g).map(([k, t]) => `<option value="${k}">${t.label}</option>`).join('')}</optgroup>`).join('')}</select><button class="btn primary" id="addItem">Position hinzufügen</button>${S.items.some((i) => i.status === 'review') ? '<button class="btn" id="okAll">Alle als geprüft markieren</button>' : ''}</div></section>`;
    for (const g of GROUPS) { const its = S.items.filter((i) => (TYPES[i.type] || TYPES.note).group === g); if (!its.length) continue; h += `<section><h2>${g}</h2>${its.map(itemCard).join('')}</section>`; }
    if (!S.items.length) h += '<section><p class="muted">Noch keine Positionen. Lade Dokumente hoch oder füge Positionen manuell hinzu.</p></section>';
    return h;
  }
  const SECN = { S: 'Lohn', P: 'Renten', C: 'Gewerbe', I: 'Freiberuf', CM: 'Kapital', L: 'Vermietung', D: 'Sonstige', DS: 'Sonderausgaben', TOT: 'Summen', CE: 'Abzüge vom Einkommen', TAX: 'Steuer', CRED: 'Steuerkredite', IMP: 'Anrechnung', CAD: 'Pflegeversicherung' };
  function vCalc(r) {
    let h = '<section><h1>Berechnung</h1><p class="lead">Jeder Schritt mit Rechtsgrundlage. Barème 2025 (Art. 118 L.I.R.), geprüft gegen die amtlichen Steuertabellen 2025.</p></section>';
    for (const [sc, res] of Object.entries(r.out)) {
      const s = res.summary;
      h += `<section><h2>${sc === 'AB' ? 'Zusammenveranlagung' : 'Erklärung ' + esc(nameOf(sc))} · Klasse ${s.cls}</h2><table class="calc"><tbody>${res.lines.map((l) => `<tr class="${l.sec}"><td class="sec">${SECN[l.sec] || l.sec}</td><td>${esc(l.label)}${l.note ? `<small>${esc(l.note)}</small>` : ''}</td><td class="num">${l.amount === null ? '' : eur(l.amount)}</td></tr>`).join('')}
        <tr class="final"><td class="sec">Ergebnis</td><td>${s.solde < 0 ? 'Erstattung' : 'Nachzahlung'} Einkommensteuer${s.cadep ? ' + Pflegeversicherung' : ''}</td><td class="num">${eur(Math.abs(s.soldeInklCadep))}</td></tr></tbody></table></section>`;
    }
    if (r.cmp) h += `<section class="note-box"><h3>Vergleich Zusammen- vs. Einzelveranlagung</h3><table class="calc"><tr><td>Zusammen (Klasse 2)</td><td class="num">${eur(r.cmp.coll.taxTotal)}</td></tr><tr><td>Einzeln ${esc(nameOf('A'))} (Klasse ${r.cmp.indiv.A.cls})</td><td class="num">${eur(r.cmp.indiv.A.taxTotal)}</td></tr><tr><td>Einzeln ${esc(nameOf('B'))} (Klasse ${r.cmp.indiv.B.cls})</td><td class="num">${eur(r.cmp.indiv.B.taxTotal)}</td></tr></table><p class="hint">Einzelveranlagung von Ehepaaren (Art. 3ter): reine Individualbesteuerung, gemeinsame Posten 50/50. Die Variante „mit Reallokation“ ist nicht simuliert.</p></section>`;
    return h;
  }
  function vForm(r) {
    let h = `<section><h1>Formular & PDF</h1><p class="lead">Die Werte werden in den offiziellen ACD-Vordruck 100 (und je Mietobjekt in die Anlage 190/210) eingetragen. Das PDF kann über MyGuichet.lu („ACD (Modèle 100) – dépôt PDF“) hochgeladen oder unterschrieben per Post geschickt werden.</p>
      <div class="card"><div class="grid">${inp('settings.lang', 'Formularsprache', 's', [['D', 'Deutsch (Vordruck 100 D)'], ['F', 'Französisch (modèle 100 F)']])}</div>
      <div class="pdfsrc" id="pdfsrc"></div>
      <div class="btnrow" id="pdfBtns"></div><p class="hint">Vor dem Absenden: PDF öffnen, Seite 20 unterschreiben (beide Partner bei Zusammenveranlagung), Lohnbescheinigungen und ggf. Kreditbescheinigung beilegen. Summenfelder berechnet Acrobat beim Öffnen automatisch neu.</p></div></section>`;
    for (const [sc, res] of Object.entries(r.out)) {
      const groups = {}; Object.entries(res.cases).forEach(([k, v]) => { const no = k.split('.')[1]; if (!/^\d{4}/.test(no)) return; const sec = no.slice(0, 2); (groups[sec] = groups[sec] || []).push([no, k, v]); });
      h += `<section><h2>Eingabehilfe ${sc === 'AB' ? '(gemeinsam)' : esc(nameOf(sc))} – Vordruck 100</h2><p class="hint">Gleiche Feldnummern wie im MyGuichet-Assistenten und im Papierformular.</p>`;
      for (const [pre, title, page] of SECTIONS) { const g = groups[pre]; if (!g) continue; g.sort((a, b) => a[0].localeCompare(b[0])); h += `<h4>${title} <small>Seite ${page}</small></h4><table class="cases">${g.map(([no, k, v]) => `<tr><td><span class="box">${no.replace(/[ab]$/, '')}</span></td><td>${esc(labelOf(no))}</td><td class="num">${typeof v === 'number' ? eur(v) : v === true ? '☒' : esc(fmtRadio(v))}</td><td><button class="copy" data-copy="${typeof v === 'number' ? v.toFixed(2).replace('.', ',') : esc(String(v))}" title="Kopieren">⧉</button></td></tr>`).join('')}</table>`; }
      res.rentals.forEach((rt) => { const c = E.cases190(rt.it, S, rt.R); h += `<h4>Anlage 190/210 – ${esc(rt.label)}</h4><table class="cases">${Object.entries(c).filter(([k]) => /\d/.test(k)).map(([k, v]) => `<tr><td><span class="box">${k.split('.')[1].replace(/^p\d/, '')}</span></td><td>${esc(k.split('.')[1])}</td><td class="num">${typeof v === 'number' ? eur(v) : esc(String(v))}</td><td></td></tr>`).join('')}</table>`; });
      h += '</section>';
    }
    return h;
  }
  function fmtRadio(v) { return { marie: 'verheiratet', celibataire: 'ledig', divorce: 'geschieden', veuf: 'verwitwet', DAC6N: 'nein', oui: 'ja', non: 'nein' }[v] || v; }
  function vRegeln() {
    const P = E.P;
    const rows = [['Steuertarif 2025', '0 % bis 13.230 €, 8–38 % in 2.205–2.295-€-Stufen, 39 % ab 54.090 €, 40 % ab 117.450 €, 41 % ab 176.160 €, 42 % ab 234.870 €', 'https://impotsdirects.public.lu/fr/az/t/tarif_pers.html'], ['Klasse 2', 'Splitting: 2 × Tarif(Einkommen/2)', 'https://impotsdirects.public.lu/fr/az/c/class_resid.html'], ['Klasse 1a', 'Tarif auf Einkommen minus ¼ der Differenz zu 79.380 €, Grenzsatz max. 39/40/41/42 % (Art. 120bis)', 'https://impotsdirects.public.lu/fr/az/c/class_resid.html'], ['Beschäftigungsfonds', '7 % der Steuer, 9 % ab 150.000 € (Kl. 1/1a) bzw. 300.000 € (Kl. 2)', 'https://impotsdirects.public.lu/fr/az/t/tarif_pers.html'], ['Werbungskosten Lohn', '540 € Pauschale je Arbeitnehmer; Fahrtkosten 99 €/Entfernungseinheit ab der 5., max. 2.574 €', 'https://impotsdirects.public.lu/fr/az/f/frais-deplacement-forfaitaires.html'], ['Sonderausgaben-Pauschale', '480 € (960 € bei Zusammenveranlagung, wenn beide Arbeitnehmer)', ''], ['Versicherungen + Konsumkreditzinsen', '672 € je Haushaltsmitglied (Erwachsene + Kinder)', 'https://impotsdirects.public.lu/fr/az/a/assurances.html'], ['Altersvorsorge 111bis', '3.200 € je Person', 'https://impotsdirects.public.lu/fr/az/p/prevoyance_vieillesse.html'], ['Bausparen', '672 € (1.344 € bei 18–40 Jahren am 1.1.2025), + 672 € je Kind', 'https://impotsdirects.public.lu/fr/az/c/cotis-epargne-logement.html'], ['Betriebsrente', 'Eigenbeiträge bis 1.200 €', ''], ['Spenden', 'mind. 120 €, max. 20 % der Einkünfte bzw. 1 Mio. €', ''], ['Eigenheim-Zinsen ab 2024', 'Einzugsjahr + 1 Folgejahr voll, dann 4.000 € (4 Jahre), 3.000 € (5 Jahre), danach 2.000 € – je Haushaltsmitglied', 'https://impotsdirects.public.lu/fr/az/h/habit_pers.html'], ['Vermietung', 'Abschreibung 2 % Regelsatz (4 %/6 % beschleunigt), Pauschale 35 % max. 2.700 € nur für Gebäude ≥ 15 Jahre', 'https://impotsdirects.public.lu/dam-assets/fr/formulaires/pers_physiques/2024/190-210-annexe-f.pdf'], ['Kapitalerträge', 'Dividenden voll steuerpflichtiger Gesellschaften 50 % frei; Freibetrag 1.500 € (3.000 € zusammen); Pauschale 25 €', ''], ['Kinderbetreuung/Haushaltshilfe', 'Pauschale bis 5.400 €/Jahr, max. 450 €/Monat, Kinder unter 14 Jahren', 'https://impotsdirects.public.lu/fr/az/a/abat_forf_dom.html'], ['Außergewöhnliche Belastungen', 'Abzug über der zumutbaren Belastung (0–10 % je Einkommen/Kinderzahl)', 'https://impotsdirects.public.lu/fr/az/c/charg_extra.html'], ['Abattement extra-professionnel', '4.500 €, wenn beide Partner berufstätig und zusammen veranlagt', 'https://impotsdirects.public.lu/fr/az/a/abat_extrapro.html'], ['CIS / CI-CO2 2025', 'CIS 600 € bei 11.266–40.000 € Bruttolohn, auslaufend bis 80.000 €; CI-CO2 192 €', 'https://impotsdirects.public.lu/fr/az/c/credit-impot-salaries/cis2025.html'], ['CIM 2025', '3.504 € bis 60.000 €, dann linear auf 750 € bei 105.000 €', 'https://impotsdirects.public.lu/fr/az/c/cim.html'], ['Pflegeversicherung', '1,4 % auf Kapital-, Miet- und sonstige Einkünfte', 'https://impotsdirects.public.lu/fr/az/a/assur_depen.html'], ['PV-Anlage', 'Bis 30 kWp gilt die Stromerzeugung als Liebhaberei – keine Angabe nötig', 'https://klima-agence.lu/de/steuerliche-behandlung-natuerlicher-personen-die-eine-photovoltaikanlage-betreiben'], ['Frist', 'Abgabe 7.4.2026 bis 31.12.2026', 'https://guichet.public.lu/de/citoyens/fiscalite/declaration-impot-decompte/activite-professionnelle/declaration-revenus/declaration-impot.html']];
    return `<section><h1>Regeln & Quellen</h1><p class="lead">Rechenparameter Steuerjahr ${P.year}. Grundlage: L.I.R., ACD-Seiten, offizieller Vordruck 100 und Anlage 190/210 (Stand 2025).</p><table class="calc">${rows.map(([a, b, c]) => `<tr><td><b>${a}</b></td><td>${b}${c ? `<br><a href="${c}" target="_blank" rel="noopener">Quelle</a>` : ''}</td></tr>`).join('')}</table>
      <h3>Nicht abgedeckt</h3><ul class="tips"><li>Außerordentliche Einkünfte (Abfindungen, Art. 131/132) – Sondersatz wird nicht berechnet.</li><li>Gewinnermittlung Gewerbe (Vordruck 110) und Gewerbesteuer – nur Gewinnübernahme.</li><li>Nichtansässige / Assimilation, Einzelveranlagung mit Reallokation.</li><li>Veräußerung von Immobilien (Vordruck 700) – nur Spekulationsgewinne aus Wertpapieren.</li></ul>
      <h3>Datenschutz</h3><p>Bilder und PDFs bleiben in deinem Browser; zur Erkennung werden Seitenbilder bzw. -text einmalig an Claude geschickt. Gespeichert werden nur die erkannten Werte, in deinem privaten Bereich dieser Seite (für niemanden sonst lesbar) und lokal im Browser.</p>
      ${window.FileSync && window.FileSync.supported ? (window.FileSync.status().state === 'off' ? '<p>Optional: eine <b>Projektdatei auf deinem PC</b>. Das Programm speichert jeden Stand auch dort und übernimmt Änderungen darin von selbst – so kann Claude über die Desktop-App direkt eintragen.</p><div class="btnrow"><button class="btn" id="syncConnect">Projektdatei anlegen</button></div>' : `<p>Projektdatei auf dem PC: <b>${esc(window.FileSync.status().name)}</b>${window.FileSync.status().state === 'on' ? ' – verbunden' : ' – Verbindung muss bestätigt werden'}.</p><div class="btnrow">${window.FileSync.status().state === 'needs' ? '<button class="btn" id="syncReconnect">Wieder verbinden</button>' : ''}<button class="btn ghost" id="syncOff">Verbindung trennen</button></div>`) : ''}
      ${window.ServerSync ? (window.ServerSync.hasKey() ? `<p><b>Server-Speicher:</b> ${window.ServerSync.status().state === 'on' ? 'verbunden – Stand und Belege liegen geschützt auf deinem Server (nur mit Schlüssel lesbar).' : esc(window.ServerSync.status().error || 'noch nicht verbunden')}</p><div class="btnrow"><button class="btn ghost" id="srvOff">Server-Speicher trennen</button></div>` : '<p><b>Server-Speicher:</b> aus. Mit dem Server-Schlüssel (gelbe Leiste oben im Schritt) liegen Stand und Belege zusätzlich geschützt auf deinem Server.</p>') : ''}
      <div class="btnrow"><button class="btn" id="exportJson">Sicherung exportieren (JSON)</button><label class="btn" for="importJson">Sicherung laden</label><input type="file" id="importJson" accept=".json,application/json" hidden><button class="btn ghost" id="resetAll">Alles zurücksetzen</button></div></section>`;
  }

  // ---------- PDF ----------
  async function getFormBytes(kind) {
    const lang = S.settings.lang === 'F' ? 'f' : 'd';
    const file = kind === '100' ? `100${lang}-2025.pdf` : `190-210${lang}-2025.pdf`;
    if (UI.forms[file]) return UI.forms[file];
    try { const r = await fetch('forms/' + file); if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()); if (b.length > 10000) { UI.forms[file] = b; return b; } } } catch (e) { /* nicht gebündelt */ }
    return null;
  }
  async function initFormTab() {
    const box = $('#pdfsrc'), btns = $('#pdfBtns'); if (!box) return;
    const b100 = await getFormBytes('100'); const b190 = await getFormBytes('190');
    const lang = S.settings.lang === 'F' ? 'f' : 'd';
    if (!b100 || (!b190 && S.items.some((i) => i.type === 'rental'))) {
      box.innerHTML = `<p class="warnline">Leeres Formular-PDF fehlt. Bitte die offiziellen Vordrucke von der ACD laden und hier auswählen: <a href="https://impotsdirects.public.lu/fr/formulaires/pers_physiques.html" target="_blank" rel="noopener">impotsdirects.public.lu → Formulaires → Personnes physiques</a> (100${lang.toUpperCase()} 2025${S.items.some((i) => i.type === 'rental') ? `, 190-210${lang.toUpperCase()} 2025` : ''}).</p><label class="btn" for="formIn">Leere Formulare auswählen</label><input type="file" id="formIn" accept="application/pdf" multiple hidden>`;
    } else box.innerHTML = '<p class="okline">Offizielle Vordrucke 2025 bereit.</p>';
    const r = UI.lastResult || computeAll();
    const parts = [];
    for (const [sc] of Object.entries(r.out)) parts.push(`<button class="btn primary" data-pdf100="${sc}" ${b100 ? '' : 'disabled'}>Vordruck 100${sc === 'AB' ? '' : ' ' + esc(nameOf(sc))} als PDF</button>`);
    S.items.filter((i) => i.type === 'rental' && !i.disabled).forEach((it) => parts.push(`<button class="btn" data-pdf190="${it.id}" ${b190 ? '' : 'disabled'}>Anlage 190/210 ${esc(it.data?.adresse || '')}</button>`));
    parts.push('<button class="btn ghost" id="copyAll">Alle Werte als Text kopieren</button>');
    btns.innerHTML = parts.join('') + '<div id="pdfMsg" class="hint"></div>';
  }
  async function makePdf(kind, ref) {
    const msg = $('#pdfMsg'); const set = (t) => { if (msg) msg.textContent = t; };
    if (!window.PDFLib) { set('PDF-Bibliothek nicht geladen.'); return; }
    const bytes = await getFormBytes(kind); if (!bytes) { set('Leeres Formular fehlt.'); return; }
    set('PDF wird erstellt …');
    let cases, name;
    const r = computeAll();
    if (kind === '100') { cases = r.out[ref].cases; name = `Modele100_2025_${(ref === 'B' ? S.hh.B?.nom : S.hh.A?.nom) || 'Erklaerung'}${ref === 'B' ? '_' + (S.hh.B?.prenom || '') : ''}.pdf`; }
    else { const it = S.items.find((i) => i.id === ref); cases = E.cases190(it, S, E.rental(it)); name = `Anlage190-210_2025_${(it.data?.adresse || 'Objekt').replace(/[^\w]+/g, '_')}.pdf`; }
    try {
      const res = await window.PdfFill.fillPdf(window.PDFLib, bytes.slice(0), cases);
      if (!CAP.downloads) { set(`Erstellt (${res.done.length} Felder), aber Download ist in dieser Ansicht nicht verfügbar. Werte über „Alle Werte als Text kopieren“ übernehmen.`); return; }
      await CAP.downloads.save({ filename: name, data: new Blob([res.bytes], { type: 'application/pdf' }) });
      set(`${res.done.length} Felder eingetragen.${res.errors.length ? ' Nicht übernommen: ' + res.errors.join('; ') : ''}`);
    } catch (e) { set(e && e.code === 'declined' ? 'Download abgebrochen.' : 'Fehler: ' + (e.message || e.code || e)); }
  }

  // ---------- KI-Erkennung ----------
  const SCHEMA_TXT = Object.entries(TYPES).filter(([k]) => k !== 'note').map(([k, t]) => `- ${k} (${t.label}): ${t.fields.map(([f, l, ty, op]) => `${f}${ty === 'n' ? ':Zahl' : ty === 'd' ? ':YYYY-MM-DD' : ty === 'b' ? ':bool' : ''}${op ? ' [' + op.map((o) => o[0]).join('|') + ']' : ''}`).join(', ')}`).join('\n');
  function householdCtx() {
    const k = S.children.map((c) => `${c.prenom || ''} ${c.nom || ''}`.trim()).filter(Boolean).join(', ');
    const props = S.items.filter((i) => i.type === 'rental').map((i) => `Mietobjekt: ${i.data?.adresse || ''} ${i.data?.localite || ''}`).concat(S.items.filter((i) => i.type === 'homeLoan').map((i) => `Eigenheim: ${i.data?.rue || ''} ${i.data?.localite || ''}`));
    return `Person A = ${[S.hh.A?.prenom, S.hh.A?.nom].filter(Boolean).join(' ') || '(unbekannt)'}; Person B = ${[S.hh.B?.prenom, S.hh.B?.nom].filter(Boolean).join(' ') || '(keine/unbekannt)'}; Lebenssituation: ${S.hh.regime}; Wohnadresse: ${[S.hh.adresse?.rue, S.hh.adresse?.localite].filter(Boolean).join(' ') || '(unbekannt)'}; Kinder: ${k || 'keine erfasst'}. ${props.join('; ')}`;
  }
  function extractionPrompt(name, text) {
    return `Du bist Experte für luxemburgische Einkommensteuer (Steuerjahr 2025, Vordruck/modèle 100). Lies das folgende Dokument (Bilder${text ? ' und extrahierter Text' : ''}) und extrahiere alle für die Steuererklärung 2025 relevanten Angaben.

Haushalt: ${householdCtx()}
Dateiname: ${name}
${text ? 'Extrahierter PDF-Text (kann unvollständig sein):\n"""\n' + text.slice(0, 24000) + '\n"""\n' : ''}
Positionstypen und Felder (data):
${SCHEMA_TXT}

Regeln:
- Beträge als Zahl in EUR (Punkt als Dezimaltrenner, ohne Tausendertrennzeichen). Nur Werte für das Jahr 2025. Felder weglassen, die nicht im Dokument stehen – nichts erfinden.
- person: "A", "B" oder "AB" (gemeinsam, dann shareA in %), anhand der Namen im Dokument. Unklar → "A" und in warnings vermerken.
- Certificat de rémunération / Lohnbescheinigung: brut = Rémunération brute (Bruttolohn gesamt inkl. Sachbezüge), cotis = Cotisations sociales (Kranken-, Renten-, Pflegeversicherung), rts = Retenue d'impôt, cis/co2/cissm = bonifiés, fd = Frais de déplacement (FD), heuresSupp/nuitDim = steuerfreie Anteile. Gehaltsbescheinigung Staatsbeamte (CGPO) analog.
- Kreditbescheinigung (certificat d'intérêts): Eigenheim (Wohnadresse) → homeLoan; Mietobjekt → Werte in rental (banque, dette, interets) nur wenn das Objekt eindeutig ist, sonst homeLoan mit warning; Auto/PV/sonstige → consumerLoan.
- Versicherungen: nur Leben, Tod, Unfall, Invalidität, Krankheit, Haftpflicht (bei Kfz NUR Haftpflichtanteil). Hausrat, Feuer, Diebstahl, Kasko, Glasbruch NICHT aufnehmen. Restschuldversicherung (assurance solde restant dû) als insurance mit risque "Restschuld".
- Verwalterabrechnung (z. B. décompte de gérance) → rental mit loyers, garages, gerance, impotFoncier, fraisDTotal (nicht vom Mieter erstattete Kosten), entretienTotal.
- Broker-/Bank-Steuerbescheinigung → capital, aggregiert je Art (kind): Aktiendividenden aus DBA-Staaten (USA, Kanada, Japan, EU …) = dtt_div; Fonds/ETF-Ausschüttungen = dtt_other bzw. lux_fund; Zinsen mit 20 % RELIBI weglassen. Verkäufe mit Haltedauer ≤ 6 Monate → speculation.
- Rechnungen Maison relais/Crèche → childcare (annuel = vom Haushalt selbst bezahlter Betrag 2025).
- Bescheinigung Vorsorgevertrag (Art. 111bis) → prevoyance; Bausparkasse → epargneLogement; Steuervorauszahlungen/Avances → avance.
- Steuerbescheid oder Steuerkarte: household-Angaben (Matrikelnummer, Aktennummer, Adresse) übernehmen, fd aus der Steuerkarte als Hinweis.
- PV-Einspeiseabrechnung (≤ 30 kWp) → note (steuerfrei).

Antworte ausschließlich mit JSON in dieser Form:
{"docType":"kurze deutsche Bezeichnung","issuer":"Aussteller","year":2025,"summary":"1–2 Sätze auf Deutsch","household":{"A":{"nom":"","prenom":"","matricule":""},"B":{},"adresse":{"numero":"","rue":"","cp":"","localite":""},"dossier":""},"items":[{"type":"salary","person":"A","shareA":null,"data":{"employer":"…","brut":0},"confidence":0.9,"evidence":"wo im Dokument"}],"warnings":["…"]}
household nur mit Werten befüllen, die im Dokument stehen.`;
  }
  const PDF_MAX = 60;      /* so viele Seiten einer Datei werden gelesen – war 12: Monatsabrechnungen (24 Blätter) wurden halb gelesen */
  async function pdfToInputs(file, maxImg, maxPx) {
    const data = new Uint8Array(await file.arrayBuffer());
    const pdf = await window.pdfjsLib.getDocument({ data, isEvalSupported: false }).promise;
    let text = ''; const imgs = []; const layout = [];
    const n = Math.min(pdf.numPages, PDF_MAX);      /* Text aller Seiten; Bilder nur bis maxImg */
    for (let p = 1; p <= n; p++) {
      const page = await pdf.getPage(p);
      try { const tc = await page.getTextContent(); text += `\n--- Seite ${p} ---\n` + joinPdfItems(tc.items); const v1 = page.getViewport({ scale: 1 }); layout.push({ w: v1.width, h: v1.height, items: tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width, h: i.height || Math.abs(i.transform[3]) })) }); } catch (e) { /* kein Text */ }
      if (imgs.length < maxImg) { const vp = page.getViewport({ scale: 1 }); const scale = Math.min(maxPx ? 4 : 2, (maxPx || 1700) / Math.max(vp.width, vp.height)); const v2 = page.getViewport({ scale }); const c = document.createElement('canvas'); c.width = v2.width; c.height = v2.height; await page.render({ canvasContext: c.getContext('2d'), viewport: v2 }).promise; imgs.push(await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.82))); }
    }
    return { text: text.replace(/[ \t]+/g, ' ').trim(), imgs, pages: pdf.numPages, layout };
  }
  /* Text einer PDF-Seite aus pdf.js-Stücken: Manche PDFs setzen Buchstaben mit Akzent als eigenes Stück („pr“ „é“ „voyance“).
     Berühren sich die Stücke auf derselben Zeile, kommt kein Leerzeichen dazwischen – sonst wie bisher eines. */
  function joinPdfItems(items) {
    let out = '', prev = null;
    (items || []).forEach((i) => {
      if (prev && !prev.hasEOL) { const t0 = prev.transform || [], t1 = i.transform || []; const gap = (t1[4] || 0) - ((t0[4] || 0) + (prev.width || 0)); const touch = Math.abs((t1[5] || 0) - (t0[5] || 0)) < 1 && gap > -1.5 && gap < 0.8 && (/[À-ÿ]$/.test(prev.str || '') || /^[À-ÿ]/.test(i.str || '')); out += touch ? '' : ' '; }
      out += i.str || ''; if (i.hasEOL) out += '\n'; prev = i;
    });
    return out + ' ';
  }
  async function imageToBlob(file) {
    const okTypes = CAP.limits?.images?.mediaTypes || ['image/jpeg', 'image/png', 'image/webp'];
    const max = CAP.limits?.images?.maxInputBytes || 5e6;
    if (okTypes.includes(file.type) && file.size <= max) return file;
    const bmp = await createImageBitmap(file); const sc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = bmp.width * sc; c.height = bmp.height * sc; c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
  }
  // ---------- Hochgeladene Dateien bleiben auf diesem Gerät (IndexedDB des Browsers bzw. des Programms) ----------
  // So kann „Neu auslesen“ ohne erneute Dateiauswahl arbeiten, und eine neue Programmversion liest unvollständige Belege von selbst neu.
  const Files = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => { try { const r = indexedDB.open('lux-steuer-dateien', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }));
    const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('f', mode); const q = fn(t.objectStore('f')); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error); }); };
    return {
      put: (id, file) => tx('readwrite', (st) => st.put({ name: file.name, type: file.type, blob: file }, id)).then(() => true).catch(() => false),
      get: (id) => tx('readonly', (st) => st.get(id)).then((r) => (r && r.blob ? new File([r.blob], r.name || 'Datei', { type: r.type || r.blob.type || '' }) : null)).catch(() => null),
      del: (id) => tx('readwrite', (st) => st.delete(id)).then(() => true).catch(() => false)
    };
  })();
  async function readUnknown() {      // nicht erkannte Belege: sobald ein KI-Schlüssel da ist, liest Claude sie
    if (!CAP.sample) return;
    for (const d of S.docs.filter((x) => x.unknown && x.kept && !x.prev && !docItems(x.id).some((i) => i.edited))) { const f = await Files.get(d.id); if (f) await processFile(f, d.id, { step: d.step }); }
  }
  function keepFile(doc, file) { if (!file || file.size > 40e6) { doc.kept = false; return; } doc.kept = true; Files.put(doc.id, file).then((ok) => { if (!ok) doc.kept = false; }); if (window.ServerSync) window.ServerSync.putFile(doc.id, file); }
  // ---------- Mietobjekt: ein Eintrag je Objekt; Belege (Zinsbescheinigung, Mietaufstellung) ergänzen ihn, statt ein zweites Objekt anzulegen ----------
  const YEARLY = ['loyers', 'garages', 'chargesLoc', 'interets', 'dette', 'gerance', 'impotFoncier', 'entretienTotal', 'fraisDTotal', 'autresF'];      // ändern sich jedes Jahr
  const RLABEL = { loyers: 'Miete', garages: 'Miete Garage/Stellplatz', chargesLoc: 'Nebenkosten ohne Abrechnung', interets: 'Schuldzinsen', dette: 'Restschuld', gerance: 'Verwaltungskosten', impotFoncier: 'Grundsteuer', entretienTotal: 'Reparaturen', fraisDTotal: 'nicht umgelegte Kosten', autresF: 'sonstige Kosten' };
  const HIDDEN = { rental: ['numero', 'form', 'tauxFraction', 'relation', 'amortDesignation', 'autresFDesc'], capital: ['rows', 'whtPaid', 'missGross', 'noIsin', 'nonDta', 'adr', 'seatByName', 'grossUp'], insurance: ['no', 'src', 'alt', 'debut', 'fin'], prevoyance: ['no', 'src', 'alt'], childcare: ['factures'], regCompl: ['code'] };      // Angaben ohne eigenes Eingabefeld, die erhalten bleiben müssen
  const adrKey = (d) => nrm([d && d.adresse, d && d.cp].filter(Boolean).join(' '));
  function findRental(match) {
    const rs = S.items.filter((i) => i.type === 'rental' && !i.disabled); match = match || {};
    if (match.id) { const t = rs.find((i) => i.id === match.id); if (t) return t; }
    if (match.text) { const hay = ' ' + nrm(match.text) + ' '; const t = rs.filter((i) => { const a = nrm(i.data && i.data.adresse); return a.length > 4 && hay.includes(' ' + a + ' '); }); if (t.length === 1) return t[0]; }
    return rs.length === 1 ? rs[0] : null;
  }
  // Vorlage aus dem Vorjahr gilt als aktualisiert, sobald kein Vorjahreswert mehr offen ist; erledigt ist sie, wenn alle ergänzenden Belege rechnerisch geprüft sind
  const SOFT = ['impotFoncier'];      // fester Jahresbetrag, der sich selten ändert: bleibt als Hinweis stehen, hält den Schritt aber nicht auf
  const hardStale = (it) => (it.stale || []).filter((k) => !SOFT.includes(k));
  const rentYear = (it) => YEARLY.some((k) => k !== 'impotFoncier' && it.data && it.data[k] !== undefined && it.data[k] !== '' && it.data[k] !== null);
  function settleRental(it) {
    if (it.prevYear && rentYear(it)) it.prevYear = undefined;
    if (!it.prevYear) { const ds = Object.keys(it.patches || {}).map((id) => S.docs.find((d) => d.id === id)).filter(Boolean); if (ds.length && ds.every((d) => d.verified)) it.status = 'ok'; }      // eigene Änderungen des Nutzers gelten als geprüft
  }
  // Mietobjekt, dessen Vorjahres-Anlage noch von einer älteren Programmversion (ohne Kaufpreis-Block, zweite Abschreibung, Eigentümer) übernommen wurde
  const annexOld = (i) => i.type === 'rental' && !i.disabled && !!(i.prevYear || i.tplYear) && (i.r || 0) < 5 && !(i.data && i.data.form);
  const docItems = (id) => S.items.filter((i) => i.docId === id || (i.patches && i.patches[id]));
  // Einträge eines Belegs lösen (Beleg wird entfernt oder neu gelesen): Was aus einer Vorjahres-Vorlage entstanden ist, wird wieder zur Vorlage – der Rest wird entfernt
  function legacyTpl(it) {       // Stände älterer Programmversionen (ohne it.tpl): Lohnplatzhalter aus dem Vorjahr ist am Arbeitsort erkennbar
    const pd = S.docs.find((d) => d.prev); if (!pd || it.tpl || it.r || it.type !== 'salary' || !it.data || !it.data.lieu) return null;
    return { data: { employer: 'Arbeitgeber (Vorjahr)', lieu: it.data.lieu }, prevYear: pd.prevYear || 'Vorjahr', docId: pd.id };
  }
  function detachItems(docId) {
    // Ergänzungen an einem Mietobjekt zurücknehmen: vorherige Werte wiederherstellen
    S.items.forEach((it) => { const pv = it.patches && it.patches[docId]; if (!pv) return; const chain = Object.keys(it.patches); const earlier = chain.slice(0, chain.indexOf(docId)); /* Wert eines früheren Belegs dieses Jahres ist kein Vorjahreswert */ Object.keys(pv).forEach((k) => { if (pv[k] === null) delete it.data[k]; else it.data[k] = pv[k]; const fromDoc = earlier.some((id) => it.patches[id] && k in it.patches[id]); if (it.tplYear && YEARLY.includes(k) && pv[k] !== null && !fromDoc && !(it.stale || []).includes(k)) (it.stale = it.stale || []).push(k); }); delete it.patches[docId]; if (it.tplYear && hardStale(it).length) { it.prevYear = it.tplYear; it.status = 'review'; } });
    S.items.forEach((it) => { if (it.type !== 'childcare' || !it.data || !Array.isArray(it.data.factures) || !it.data.factures.some((f) => f.doc === docId)) return; it.data.factures = it.data.factures.filter((f) => f.doc !== docId); csaTotals(it.data); if (it.data.factures.length && it.docId === docId) it.docId = it.data.factures[0].doc; });
    S.items = S.items.filter((it) => { if (it.type === 'childcare' && it.data && Array.isArray(it.data.factures) && !it.data.factures.length) return false; return true; });
    S.items = S.items.filter((it) => {
      if (it.docId !== docId) return true;
      const t = it.tpl || legacyTpl(it); if (!t) return false;
      it.data = t.data || {}; it.prevYear = t.prevYear || 'Vorjahr'; it.docId = t.docId; it.status = 'review'; delete it.tpl; delete it.edited; delete it.confidence; delete it.evidence; return true;
    });
  }
  async function processFile(file, existingId, opts) {
    const doc = existingId ? S.docs.find((d) => d.id === existingId) : { id: uid(), name: file.name, size: file.size, added: new Date().toISOString(), step: UI.stepForFile || wStep().k };
    if (!doc) return;
    if (HASHES.get(file)) doc.hash = HASHES.get(file);
    if (!existingId) S.docs.push(doc); else { detachItems(doc.id); doc.name = file.name; doc.size = file.size; if (opts && opts.step) doc.step = opts.step; }
    Object.assign(doc, { status: 'liest …', error: '', summary: '', docType: '', warnings: [], reader: READER, verified: false, offline: false }); keepFile(doc, file); touch(); render();
    try {
      const hint = UI.stepHintFor || null;
      // 1) eigene Leser (Text-PDF, dann Texterkennung) – genau und ohne KI; 2) nur was sie nicht kennen, liest Claude (mit Schlüssel)
      const cert = await tryCert(file, doc);
      if (cert && (cert._verified || !CAP.sample)) { applyExtraction(doc, cert); doc.offline = true; touch(); render(); return; }
      let own = null; if (!cert) { try { own = await offlineExtract(file, doc, hint); } catch (e) { if (!CAP.sample) throw e; } }
      if (own && !own._heur && ((own.items || []).length || own._final)) { applyExtraction(doc, own); doc.offline = true; touch(); render(); return; }
      if (!CAP.sample) { applyExtraction(doc, own); doc.offline = true; doc.unknown = true; touch(); render(); return; }
      doc.unknown = false;
      const maxImg = CAP.limits?.images?.maxCount || 0;
      if (CAP.sample.pdfNative && (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) && file.size < 25e6) { const res = await CAP.sample.json(extractionPrompt(file.name, '') + hintText(hint), { pdf: file }); applyExtraction(doc, res); touch(); render(); return; }
      let text = '', imgs = [];
      if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) { const r = await pdfToInputs(file, Math.min(maxImg, 6)); text = r.text; imgs = r.imgs; doc.pages = r.pages; if (text.length > 400 && imgs.length > 2) imgs = imgs.slice(0, 2); }
      else if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|gif|heic)$/i.test(file.name)) { if (/heic/i.test(file.type + file.name)) throw new Error('HEIC wird nicht unterstützt – bitte als JPG exportieren.'); if (!maxImg) throw new Error('Bilder können in dieser Ansicht nicht ausgewertet werden.'); imgs = [await imageToBlob(file)]; }
      else if (/text|csv/.test(file.type) || /\.(txt|csv)$/i.test(file.name)) text = await file.text();
      else throw new Error('Dateityp nicht unterstützt.');
      const opts = { modelTier: 'complex' }; if (imgs.length) opts.images = imgs;
      const res = await CAP.sample.json(extractionPrompt(file.name, text) + hintText(hint), opts);
      applyExtraction(doc, res);
    } catch (e) {
      doc.status = 'Fehler'; doc.error = errText(e);
    }
    touch(); render();
  }
  // ---------- Amtliche Jahres-Lohnbescheinigung (Modell 160 und verwandte Ausdrucke) ----------
  const eur2 = (v) => new Intl.NumberFormat('de-LU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v || 0) + ' €';
  const nrm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const nice = (s) => { s = String(s || '').trim(); return s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase()) : s; };
  // Wem gehört der Beleg? Erst Matrikelnummer, dann Name; sonst die erste noch leere Person im Haushalt
  function whoIs(id, text) {
    const A = S.hh.A || {}, B = S.hh.B || {}; const dg = (s) => String(s || '').replace(/\D/g, ''); const m = dg(id && id.matricule);
    if (m.length === 13) { if (dg(A.matricule) === m) return 'A'; if (dg(B.matricule) === m) return 'B'; }
    const idText = nrm([id && id.nom, id && id.prenom].join(' ')); const hay = ' ' + (idText || nrm(text)) + ' ';
    const has = (v) => { const t = nrm(v); return t.length >= 2 && hay.includes(' ' + t + ' '); };
    const first = (v) => nrm(v).split(' ')[0]; const dp = nrm(id && id.prenom);
    // 9 = Matrikelnummer stimmt · 3 = Name und Vorname · 2 = nur Name · -1 = sicher jemand anderes (andere Matrikelnummer oder anderer Vorname)
    const cand = (P) => { const pm = dg(P.matricule); if (m.length === 13 && pm.length === 13) return pm === m ? 9 : -1; if (!has(P.nom)) return 0; const pp = nrm(P.prenom); if (!pp) return 2; const hit = hay.includes(' ' + first(pp) + ' '); if (dp) return (first(dp) === first(pp) || hit) ? 3 : -1; return hit ? 3 : 2; };
    const a = cand(A), b = cand(B);
    if (a >= 2 && a > b) return 'A'; if (b >= 2 && b > a) return 'B';
    const known = (P) => !!(P.nom || dg(P.matricule));
    if (!known(A)) return 'A'; if (!known(B) && (m.length === 13 || idText)) return 'B';
    return null;
  }
  function certToResult(c, text) {
    const id = c.identity || {}; const who = whoIs(id, text); const person = who || 'A'; const d = c.data; const name = [nice(id.prenom), nice(id.nom)].filter(Boolean).join(' ');
    const warnings = c.warnings.slice();
    if (!who) warnings.unshift(`Die Bescheinigung lautet auf ${name || 'eine andere Person'} – das passt zu keiner Person im Schritt „Familie“. Sie ist vorläufig der ersten Person zugeordnet; bitte beim Eintrag unter „Person“ korrigieren.`);
    else if (who === 'B' && S.hh.regime === 'single') warnings.unshift(`Diese Bescheinigung gehört zu einer zweiten Person${name ? ' (' + name + ')' : ''}. Im Schritt „Familie“ ist noch kein Ehepartner/Partner eingetragen – bitte dort ergänzen, sonst wird dieser Lohn nicht mitgerechnet.`);
    if (c.days && c.days < 360) warnings.push(`Zeitraum ${c.period} – kein ganzes Jahr. Gibt es für den Rest des Jahres eine weitere Bescheinigung?`);
    const household = {}; if (who) household[who] = { nom: nice(id.nom), prenom: nice(id.prenom), matricule: id.matricule };
    const parts = [`Brutto ${eur2(d.brut)}`, `Sozialbeiträge ${eur2(d.cotis)}`, `Lohnsteuer ${eur2(d.rts)}`]; if (d.fd) parts.push(`FD ${eur2(d.fd)}`); if (c.exemptions) parts.push(`steuerfrei ${eur2(c.exemptions)}`); if (d.cis) parts.push(`CIS ${eur2(d.cis)}`); if (d.co2) parts.push(`CI-CO2 ${eur2(d.co2)}`); if (d.regCompl) parts.push(`Betriebsrente ${eur2(d.regCompl)}`);
    const summary = `${c.verified ? 'Gelesen und rechnerisch geprüft' : 'Gelesen (Rechenprobe nicht möglich – bitte vergleichen)'}: ${parts.join(', ')}.${who && name ? ' Zugeordnet: ' + name + '.' : ''}${c.info.length ? ' ' + c.info.join('. ') + '.' : ''}`;
    return { docType: 'Jahres-Lohnbescheinigung' + (d.employer ? ' · ' + d.employer : ''), issuer: '', year: c.year || 2025, summary, household, items: [{ type: 'salary', person, personFixed: !!who, data: d, confidence: c.verified ? 0.97 : 0.6, evidence: c.verified ? 'Amtliche Lohnbescheinigung ohne KI gelesen; Brutto − Sozialbeiträge − Abzüge − Befreiungen = Bemessungsgrundlage geht auf' : 'Amtliche Lohnbescheinigung ohne KI gelesen – Beträge bitte mit dem Beleg vergleichen' }], warnings, _verified: c.verified };
  }
  async function tryCert(file, doc) {
    if (!window.Cert160 || !isPdfFile(file) || file.size > 40e6) return null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const viaFields = window.Cert160.fromFields(await readFormFields(bytes.slice(0)));
      const r = await pdfToInputs(file, 0); if (doc) { doc.text = (r.text || '').slice(0, 90000); doc.pages = r.pages; } OCRMODE = false;
      const c = viaFields || window.Cert160.parse(r.layout);
      if (c) return certToResult(c, r.text || '');
      { const dl = readDividendList(r.text || ''); if (dl) return dl; }
      const pw = readPagewise(String(r.text || '').split(/\n?--- Seite \d+ ---\n?/).filter((x) => x.trim())); if (pw) return pw;
      const tx = r.text || ''; return readJetons(tx) || readLoanCert(tx) || readImpotFoncier(tx) || readEpargne(tx) || readOwnerStatement(tx) || readCrgDossier(tx) || readRentSummary(tx) || readCreditAttest(tx) || readPremiumNotice(tx) || readInsurance(tx) || readCsaInvoice(tx);
    } catch (e) { return null; }
  }
  // ---------- Zinsbescheinigung der Bank („Certificat … pour l'Administration des contributions directes“) ----------
  // Wohin gehört der Kredit? Der Anfangssaldo wird mit der Restschuld des Vorjahres verglichen: Mietobjekt, Eigenheim oder sonstiger Kredit.
  const AMT2 = /(?<![\d.,])-?(?:\d{1,3}(?:[.\s\u00a0\u202f']\d{3})+|\d+),\d{2}(?!\d)/;      // 1.360,61 · 1 360,61 · 1360,61
  const num2 = (x) => parseFloat(String(x).replace(/[.\s\u00a0\u202f']/g, '').replace(',', '.'));
  function readLoanCert(text) {
    const t = String(text || ''); if (!/(solde (re)?d[ûu]|solde restant|capital restant|restschuld|restsaldo)/i.test(t) || !/int[ée]r[êe]ts|zinsen/i.test(t) || !/(certificat|attestation|bescheinigung|contributions directes)/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const amt = (re) => { for (let i = 0; i < lines.length; i++) { const k = lines[i].search(re); if (k < 0) continue; const m = lines[i].slice(k).match(AMT2) || (lines[i + 1] || '').match(AMT2); if (m) return num2(m[0]); } return null; };
    const fin = amt(/(solde (re)?d[ûu]|solde restant d[ûu]|capital restant d[ûu]|restschuld|restsaldo)[^\d]{0,12}31[./]12/i), deb = amt(/(solde (re)?d[ûu]|solde restant d[ûu]|capital restant d[ûu]|restschuld|restsaldo)[^\d]{0,12}(?!31[./]12)\d{1,2}[./]\d{1,2}[./]/i); const fresh = /(solde (re)?d[ûu]|solde restant d[ûu]|capital restant d[ûu]|restschuld|restsaldo)[^\d]{0,12}(?!31[./]12|0?1[./]0?1[./])\d{1,2}[./]\d{1,2}[./]/i.test(t);
    const int = amt(/int[ée]r[êe]ts ([ée]chus|d[ée]biteurs|pay[ée]s|d[ée]bit[ée]s)|(gezahlte|belastete|f[äa]llige) zinsen|sollzinsen/i); if (int == null || fin == null) return null;
    const sub = amt(/subvention|bonification|zinssubvention|zinsverg[üu]tung/i) || 0; const ym = t.match(/31[./]12[./](20\d\d)/); const year = ym ? +ym[1] : 2025;
    const ib = t.replace(/\s/g, '').match(/LU\d{2}(\d{3})/); const bank = (ib && { '001': 'BCEE (Spuerkeess)', '002': 'BIL', '003': 'BGL BNP Paribas' }[ib[1]]) || findName(t, BANKS) || '';
    const near = (a, b) => a != null && b != null && isFinite(a) && isFinite(b) && Math.abs(a - b) < 1; const debt = (i) => E.num(i.data && i.data.dette);
    // Treffer über den Endsaldo zählt nur bei Einträgen mit Vorjahres-Vorlage (erneutes Lesen desselben Belegs); ein Eintrag, den dieser Beleg selbst erst angelegt hat, ist kein Beweis für den Zweck
    const hit = (ty) => S.items.find((i) => i.type === ty && !i.disabled && (near(debt(i), deb) || (i.data && i.data.dette0 != null && near(E.num(i.data.dette0), deb)) || (near(debt(i), fin) && (i.tpl || i.prevYear || i.tplYear))));
    const rent = hit('rental'), home = hit('homeLoan'), cons = hit('consumerLoan'); const hint = UI.stepHintFor; const rentals = S.items.filter((i) => i.type === 'rental' && !i.disabled);
    const net = Math.round((int - sub) * 100) / 100; const base = `Zinsen ${year} ${eur2(int)}${sub ? ' (abzüglich Zuschuss ' + eur2(sub) + ')' : ''}, Restschuld am 31.12.${year} ${eur2(fin)}`; const warnings = [];
    if (rent || (!home && !cons && hint === 'rental' && rentals.length === 1)) {
      const tr = rent || rentals[0]; const data = { interets: net, dette: fin }; if (!(tr.data && tr.data.banque) && bank) data.banque = bank;
      if (!rent) warnings.push('Der Kredit wurde dem Mietobjekt zugeordnet, weil der Beleg in diesem Schritt hochgeladen wurde – bitte prüfen.');
      return { docType: 'Zinsbescheinigung der Bank' + (bank ? ' · ' + bank : ''), issuer: bank, year, summary: `${rent ? 'Gelesen und rechnerisch geprüft' : 'Gelesen'}: ${base}. Dem Mietobjekt „${tr.data.adresse || ''}“ zugeordnet${rent ? ' – der Anfangssaldo stimmt mit der Restschuld aus der Anlage des Vorjahres überein' : ''}. Eintrag in der Anlage 190/210, Abschnitt E.`, household: {}, items: [{ type: 'rental', patch: true, match: { id: tr.id }, person: tr.person, data }], warnings, _verified: !!rent };
    }
    const tpl = home || cons; const type = home ? 'homeLoan' : cons ? 'consumerLoan' : (hint === 'consumerLoan' || hint === 'insurance') ? 'consumerLoan' : 'homeLoan'; const two = /co-?demandeur|co-?emprunteur|mitantragsteller|mitkreditnehmer/i.test(t) && S.hh.regime !== 'single';
    const data = type === 'homeLoan' ? { banque: (tpl && tpl.data.banque) || bank, dette: fin, interets: int } : { creancier: (tpl && tpl.data.creancier) || bank, dette: fin, interets: net }; if (type === 'homeLoan' && sub) data.subvention = sub;
    const stateAid = !tpl && type === 'homeLoan' && sub > 0; if (stateAid) data.relation = 'Erwerb/Bau Eigenheim';      /* Zinszuschuss/Bonifikation des Staates gibt es nur für die eigene Wohnung */
    if (stateAid) { /* Zweck steht fest – offen bleibt höchstens das Einzugsjahr */ } else
    if (!tpl && type === 'consumerLoan') warnings.push(`Wofür ist dieser Kredit${fresh ? ' (2025 neu aufgenommen)' : ''}? Die Bescheinigung der Bank nennt den Zweck nicht. Er ist als Konsumkredit eingetragen, weil der Beleg in diesem Schritt hochgeladen wurde.`); else
    if (!tpl) warnings.push(rentals.length ? 'Wofür ist dieser Kredit? Er passt zu keiner Restschuld aus dem Vorjahr. Gehört er zum Mietobjekt, diesen Eintrag löschen und die Zinsen beim Mietobjekt eintragen.' : 'Bitte prüfen, wofür dieser Kredit ist (Eigenheim oder sonstiger Kredit).');
    return { docType: 'Zinsbescheinigung der Bank' + (bank ? ' · ' + bank : ''), issuer: bank, year, summary: `${tpl ? 'Gelesen und rechnerisch geprüft' : 'Gelesen'}: ${base}.${tpl ? ' Der Anfangssaldo stimmt mit der Restschuld des Vorjahres überein.' : ''}`, household: {}, items: [{ type, target: tpl && tpl.id, person: tpl ? tpl.person : two ? 'AB' : 'A', personFixed: true, data, confidence: tpl ? 0.97 : 0.6, evidence: 'Zinsbescheinigung ohne KI gelesen' }], warnings, _verified: !!tpl };
  }
  // ---------- Abrechnungen der Hausverwaltung für den Eigentümer: Jahresabrechnung je Einheit (Décompte propriétaire) und Monatsabrechnungen (CRG) ----------
  // Dieselben Zahlen kommen oft mehrfach: je Einheit, als Monatsblätter, als Gesamtaufstellung, als Kopie. Deshalb: nur ergänzen, was noch fehlt – nie überschreiben oder addieren, was schon erfasst ist.
  const RAM = '(?<!\\d)(\\d{1,3}(?: \\d{3})*[.,]\\d{2})(?![\\d%])'; const rnv = (x) => +String(x).replace(/ /g, '').replace(',', '.'); const rr2 = (x) => Math.round(x * 100) / 100;
  /* o: t, year, docType, lot, dwell, park, honD, honP (Honorar je Einheit), fr (Kosten des Eigentümers), av (Vorauszahlungen des Mieters), months, evidence */
  function rentMerge(o) {
    const tr = findRental({ text: o.t }); const cur = (tr && tr.data) || {}; const stale = (tr && tr.stale) || []; const have = (k) => (stale.includes(k) ? 0 : +E.num(cur[k]) || 0); const near = (a, b) => Math.abs(a - b) < 1;
    const data = {}; const fD = o.dwell > 0 && !near(have('loyers'), o.dwell), fP = o.park > 0 && !near(have('garages'), o.park);
    if (fD) data.loyers = rr2(o.dwell); if (fP) data.garages = rr2(o.park); if (fD && o.months >= 1 && o.months <= 12 && +cur.mois !== o.months) data.mois = o.months;
    const hon = rr2(o.honD + o.honP), add = rr2((fD ? o.honD : 0) + (fP ? o.honP : 0)), g0 = have('gerance');      /* Honorar einer neuen Einheit kommt dazu; das einer schon erfassten Einheit steckt in der Summe */
    if (add > 0) data.gerance = rr2(g0 + add); else if (hon > 0 && g0 + 0.005 < hon) data.gerance = hon;
    const d0 = String(cur.autresFDesc || ''); if (o.fr > 0 && !d0.includes(o.lot)) { const a0 = have('autresF'); data.autresF = rr2(a0 + o.fr); data.autresFDesc = a0 > 0 ? (d0 || 'Sonstige') + ', Bankspesen der Hausverwaltung: ' + o.lot : 'Bankspesen der Hausverwaltung: ' + o.lot; }
    const warnings = []; if (o.av) warnings.push(`Nebenkosten-Vorauszahlungen des Mieters ${eur2(o.av)} sind nicht als Miete angesetzt – sie stehen den Zahlungen an den Syndic gegenüber. Was ihr dem Syndic darüber hinaus zahlt, gehört beim Mietobjekt unter „Nicht umgelegte Kosten“.`);
    const base = `${o.dwell > 0 ? 'Kaltmiete ' + eur2(o.dwell) : ''}${o.dwell > 0 && o.park > 0 ? ', ' : ''}${o.park > 0 ? 'Stellplatz ' + eur2(o.park) : ''}, Honorar ${eur2(hon)}${o.fr ? ', Kosten des Eigentümers ' + eur2(o.fr) : ''} (${o.months} Monate)`;
    if (!Object.keys(data).length) return { docType: o.docType, issuer: '', year: o.year, summary: `Gelesen und rechnerisch geprüft: ${base}. Stimmt mit den schon erfassten Werten überein – nichts doppelt übernommen.`, household: {}, items: [], warnings, _final: true, _verified: true };
    if (!tr && S.items.some((i) => i.type === 'rental')) warnings.push('Die Abrechnung konnte keinem der Mietobjekte sicher zugeordnet werden – als eigenes Objekt angelegt, bitte prüfen.');
    const added = Object.keys(data).filter((k) => k !== 'autresFDesc' && k !== 'mois').map((k) => ({ loyers: 'Kaltmiete', garages: 'Stellplatz', gerance: 'Verwaltungskosten ' + eur2(data.gerance), autresF: 'sonstige Kosten ' + eur2(data.autresF) }[k])).join(', ');
    return { docType: o.docType, issuer: '', year: o.year, summary: `Gelesen und rechnerisch geprüft: ${base}.${tr ? ' Dem Mietobjekt „' + (tr.data.adresse || '') + '“ zugeordnet.' : ''} Übernommen: ${added}. Eintrag in der Anlage 190/210.`, household: {}, items: [{ type: 'rental', patch: true, match: tr ? { id: tr.id } : { text: o.t }, person: tr ? tr.person : 'AB', shareA: 50, data, confidence: 0.97, evidence: o.evidence }], warnings, _verified: true };
  }
  const isParkLot = (x) => /park|garage|empl|\bbox\b|(^|\s)P\s?\d+\b/i.test(String(x || ''));
  function readOwnerStatement(text) {
    const t = String(text || ''); if (!/D[ÉE]COMPTE PROPRI[ÉE]TAIRE/i.test(t) || !/REVENUS LOCATIFS/i.test(t)) return null;
    const G = new RegExp(RAM, 'g'); const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()); const rows = lines.filter((l) => /^\d{2}\/\d{2}\/\d{4} /.test(l) && / - Loyer\b/i.test(l));
    let dwell = 0, park = 0, cut = 0; const months = new Set();
    rows.forEach((l) => { const m = l.slice(l.search(/ - Loyer\b/i)).match(G) || []; if (m.length < 2) { cut++; return; } const v = rnv(m[1]); if (isParkLot(l.slice(11, l.search(/ - Loyer\b/i)))) park += v; else dwell += v; months.add(l.slice(3, 10)); });      /* zweite Zahl der Zeile = eingegangene Miete */
    const one = (re) => { const m = t.match(new RegExp(re + '\\s*:?\\s*' + RAM, 'i')); return m ? rnv(m[1]) : null; };
    const tot = one('Total des revenus locatifs'), hon = one('Total des honoraires') || 0, fr = one('Total des frais [àa] charge du propri[ée]taire') || 0, av = one('Avances sur charges') || 0;
    const ym = t.match(/au 31\/12\/(20\d\d)/); const year = ym ? +ym[1] : 2025; const lot = park > 0 && dwell === 0 ? 'Stellplatz' : park > 0 ? 'Wohnung und Stellplatz' : 'Wohnung'; const docType = 'Abrechnung der Hausverwaltung ' + year + ' · ' + lot;
    if (tot == null || cut > 0 || Math.abs(dwell + park - tot) > 0.02) return { docType, issuer: '', year, summary: `Abrechnung unvollständig: ${months.size} ${months.size === 1 ? 'Monat' : 'Monate'} Miete lesbar${cut ? ', eine Zeile bricht ab' : ''}, die Schlussrechnung („Décompte final“ mit Honorar) fehlt. Nichts übernommen.`, household: {}, items: [], warnings: [`Die Abrechnung für ${lot === 'Stellplatz' ? 'den Stellplatz' : 'die Einheit'} endet mitten in der Tabelle – bitte die vollständige Datei von der Hausverwaltung hochladen. Bis dahin gelten die schon erfassten Werte.`], _final: true };
    return rentMerge({ t, year, docType, lot, dwell, park, honD: dwell > 0 ? hon : 0, honP: dwell > 0 ? 0 : hon, fr, av, months: months.size, evidence: 'Abrechnung der Hausverwaltung ohne KI gelesen; Monatszeilen ergeben die Jahressumme' });
  }
  // Monatsabrechnungen (CRG = compte rendu de gérance), ein Blatt je Monat und Einheit: Miete + Vorauszahlung = Einnahmen, Honorar + TVA = Ausgaben
  function readCrgDossier(text) {
    const t = String(text || ''); const H = /CRG\s+([a-zéèûôç]+)\s+(20\d\d)\s*-\s*Num\.?\s*Mandat/gi; const heads = []; let m; while ((m = H.exec(t))) heads.push({ i: m.index, mois: m[1].toLowerCase(), an: +m[2] });
    if (!heads.length || !/Honoraires/i.test(t)) return null;
    const first = (seg, re) => { const k = seg.search(re); if (k < 0) return null; const mm = seg.slice(k).match(new RegExp(RAM)); return mm ? rnv(mm[1]) : null; };
    const lots = {}; const bad = []; const years = {};
    heads.forEach((h, n) => { const seg = t.slice(h.i, n + 1 < heads.length ? heads[n + 1].i : t.length); const lot = ((seg.match(/Lot\s*:\s*([^\n]+)/i) || [])[1] || '').trim() || '?';
      const loyer = first(seg, /Loyer\s/i), av = first(seg, /Avances sur charges/i) || 0, hon = first(seg, /Honoraires/i) || 0, tva = first(seg, /T\.?\s?V\.?\s?A/i) || 0; const tt = seg.match(new RegExp('Total\\s*:\\s*' + RAM + '\\s+' + RAM, 'i'));
      if (loyer == null && !/Lot\s*:/i.test(seg)) return;      /* kein Monatsblatt: Überweisungstext „CRG MARS 2025 - NUM. MANDAT …“ auf dem Blatt des Folgemonats */
      if (loyer == null || !tt || Math.abs(hon + tva - rnv(tt[1])) > 0.02 || Math.abs(loyer + av - rnv(tt[2])) > 0.02) { bad.push(h.mois + ' ' + h.an); return; }
      const L = lots[lot] || (lots[lot] = { loyer: 0, hon: 0, av: 0, months: new Set() }); if (L.months.has(h.mois)) return; L.months.add(h.mois); L.loyer += loyer; L.hon += hon + tva; L.av += av; years[h.an] = (years[h.an] || 0) + 1; });
    const year = +(Object.keys(years).sort((a, b) => years[b] - years[a])[0] || 2025); const keys = Object.keys(lots); const maxM = Math.max(0, ...keys.map((k) => lots[k].months.size)); const docType = 'Monatsabrechnungen der Hausverwaltung ' + year;
    if (bad.length || !keys.length) return { docType, issuer: '', year, summary: `Monatsabrechnungen nicht vollständig lesbar${bad.length ? ' (' + bad.slice(0, 4).join(', ') + ')' : ''}. Nichts übernommen.`, household: {}, items: [], warnings: ['Bei mindestens einem Monat gehen Miete, Vorauszahlung und Honorar nicht mit der Summenzeile auf – nichts übernommen. Maßgeblich ist die Jahresabrechnung der Hausverwaltung.'], _final: true };
    let dwell = 0, park = 0, honD = 0, honP = 0, av = 0; keys.forEach((k) => { const L = lots[k]; av += L.av; if (isParkLot(k)) { park += L.loyer; honP += L.hon; } else { dwell += L.loyer; honD += L.hon; } });
    const lot = park > 0 && dwell === 0 ? 'Stellplatz' : park > 0 ? 'Wohnung und Stellplatz' : 'Wohnung'; const res = rentMerge({ t, year, docType, lot, dwell: rr2(dwell), park: rr2(park), honD: rr2(honD), honP: rr2(honP), fr: 0, av: rr2(av), months: maxM, evidence: 'Monatsabrechnungen der Hausverwaltung ohne KI gelesen; jedes Blatt geht mit seiner Summenzeile auf' });
    if (keys.some((k) => lots[k].months.size < 12)) res.warnings.push(`Es liegen nicht für alle 12 Monate Blätter vor (${keys.map((k) => k + ': ' + lots[k].months.size).join(', ')}) – bei durchgehender Vermietung die fehlenden Monate nachreichen.`);
    return res;
  }
  // ---------- Mietaufstellung / Abrechnung der Hausverwaltung mit Tabelle je Einheit: Kaltmiete + Nebenkosten = Brutto, Brutto − Verwaltung = Auszahlung ----------
  function readRentSummary(text) {
    const t = String(text || ''); if (!/(miet|loyer)/i.test(t) || !/(verwalt|g[ée]rance|honoraires|gestion)/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()); const G = new RegExp(AMT2.source, 'g'); const rows = [];
    lines.forEach((l, i) => { const m = l.match(G) || []; if (m.length !== 5) return; const [a, b, c, d, e] = m.map(num2); if (Math.abs(a + b - c) > 0.02 || Math.abs(c - d - e) > 0.02) return; rows.push({ i, a, b, c, d, e, head: l.slice(0, l.search(AMT2)) }); });
    if (rows.length < 2) return null;
    const isRow = new Set(rows.map((r) => r.i)); const label = (r) => { const parts = [r.head]; for (let k = r.i - 1, n = 0; k >= 0 && n < 4; k--) { if (isRow.has(k) || AMT2.test(lines[k])) break; if (lines[k]) { parts.unshift(lines[k]); n++; } } return parts.join(' '); };
    const TOT = /gesamt|total|summe/i; const ti = rows.findIndex((r) => TOT.test(label(r))); if (ti < 1) return null; const T = rows[ti];
    // Einheiten = die Zeilen direkt vor der Summenzeile, deren Spaltensummen die Summenzeile ergeben
    let units = null; for (let n = 1; n <= ti && !units; n++) { const u = rows.slice(ti - n, ti); if (['a', 'b', 'c', 'd', 'e'].every((k) => Math.abs(u.reduce((x, r) => x + r[k], 0) - T[k]) < 0.05)) units = u; }
    if (!units) return null;
    const park = units.filter((u) => /parking|garage|stellplatz|emplacement|carport|\bbox\b/i.test(label(u))); const dwell = units.filter((u) => !park.includes(u)); const sum = (arr, k) => Math.round(arr.reduce((x, r) => x + r[k], 0) * 100) / 100;
    const data = { loyers: sum(dwell, 'a'), gerance: T.d }; if (park.length) data.garages = sum(park, 'a');
    const MON = /januar|februar|m[äa]rz|april|mai|juni|juli|august|september|oktober|november|dezember|janvier|f[ée]vrier|mars|avril|juin|juillet|ao[ûu]t|septembre|octobre|novembre|d[ée]cembre/i; const months = new Set(rows.filter((r) => MON.test(r.head)).map((r) => (r.head.match(MON) || [''])[0].toLowerCase())); if (months.size >= 1 && months.size <= 12) data.mois = months.size;
    const ym = t.match(/\b(20\d\d)\b/); const year = ym ? +ym[1] : 2025; const tr = findRental({ text: t });
    const warnings = []; if (T.b) warnings.push(`Nebenkosten-Vorauszahlungen ${eur2(T.b)} sind nicht als Miete angesetzt – sie werden mit dem Mieter abgerechnet. Nur wenn es keine Abrechnung gibt, beim Mietobjekt unter „Nebenkosten“ eintragen.`);
    if (!tr && S.items.some((i) => i.type === 'rental')) warnings.push('Die Aufstellung konnte keinem der Mietobjekte sicher zugeordnet werden – als eigenes Objekt angelegt, bitte prüfen.');
    const summary = `Gelesen und rechnerisch geprüft: Kaltmiete ${eur2(data.loyers)}${data.garages ? ', Garage/Stellplatz ' + eur2(data.garages) : ''}, Verwaltungskosten ${eur2(T.d)}${data.mois ? ' (' + data.mois + ' Monate)' : ''}.${tr ? ' Dem Mietobjekt „' + (tr.data.adresse || '') + '“ zugeordnet.' : ''} Eintrag in der Anlage 190/210 (Felder 218, 220, 425).`;
    return { docType: 'Mietaufstellung ' + year, issuer: '', year, summary, household: {}, items: [{ type: 'rental', patch: true, match: tr ? { id: tr.id } : { text: t }, person: tr ? tr.person : 'AB', shareA: 50, data, confidence: 0.97, evidence: 'Mietaufstellung ohne KI gelesen; je Einheit und in der Summe rechnerisch geprüft' }], warnings, _verified: true };
  }
  // ---------- Grundsteuerbescheid der Gemeinde (Bulletin de l'impôt foncier) – nur für vermietete Immobilien abziehbar ----------
  function readImpotFoncier(text) {
    const t = String(text || ''); if (!/imp[oô]t\s+foncier|grundsteuer/i.test(t) || !/bulletin|bescheid|avis|total [àa] payer|zu zahlen/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const amt = (re) => { for (let i = 0; i < lines.length; i++) { const k = lines[i].search(re); if (k < 0) continue; const m = lines[i].slice(k).match(AMT2) || (lines[i + 1] || '').match(AMT2); if (m) return num2(m[0]); } return null; };
    const total = amt(/total [àa] payer|zu zahlender betrag|gesamtbetrag|zu zahlen/i), line = amt(/imp[oô]t\s+foncier\s*[A-Z]?\s*[-_ ]\s*20\d\d|grundsteuer\s*[A-Z]?\s*[-_ ]?\s*20\d\d/i); const v = total != null ? total : line; if (!(v > 0)) return null;
    const ym = t.match(/foncier\s*[A-Z]?\s*[-_ ]?\s*(20\d\d)/i) || t.match(/grundsteuer\s*[A-Z]?\s*[-_ ]?\s*(20\d\d)/i); const year = ym ? +ym[1] : 2025; const verified = (t.match(new RegExp(AMT2.source, 'g')) || []).filter((x) => Math.abs(num2(x) - v) < 0.005).length >= 2;
    const hay = ' ' + nrm(t) + ' '; const rs = S.items.filter((i) => i.type === 'rental' && !i.disabled); const tr = rs.filter((i) => { const l = nrm(i.data && i.data.localite); return l.length > 2 && hay.includes(' ' + l + ' '); });
    if (tr.length !== 1) return { docType: 'Grundsteuerbescheid ' + year, issuer: '', year, summary: `Gelesen: Grundsteuer ${year} ${eur2(v)}. Keiner vermieteten Immobilie zugeordnet.`, household: {}, items: [], warnings: [rs.length ? 'Die Gemeinde auf dem Bescheid passt zu keinem Mietobjekt. Grundsteuer für die selbst bewohnte Wohnung ist nicht abziehbar; gehört der Bescheid zu einem Mietobjekt, den Betrag dort unter „Grundsteuer“ eintragen.' : 'Grundsteuer ist nur für vermietete Immobilien abziehbar – es ist kein Mietobjekt erfasst.'], _verified: false };
    return { docType: 'Grundsteuerbescheid ' + year, issuer: '', year, summary: `${verified ? 'Gelesen und rechnerisch geprüft' : 'Gelesen (bitte vergleichen)'}: Grundsteuer ${year} ${eur2(v)}. Dem Mietobjekt „${tr[0].data.adresse || ''}“ zugeordnet (Anlage 190/210, Feld 428).`, household: {}, items: [{ type: 'rental', patch: true, match: { id: tr[0].id }, person: tr[0].person, data: { impotFoncier: v } }], warnings: [], _verified: verified };
  }
  // ---------- Jahresauszug eines Bausparvertrags (z. B. BHW „Extrait de compte“): steuerlich begünstigte Beiträge; Probe: Einzahlungen + Guthabenzinsen ----------
  function readEpargne(text) {
    const t = String(text || ''); if (!/[ée]pargne[- ]?(logement|immobili[èe]re)|bauspar/i.test(t) || !/d[ée]penses avec avant|avantage fiscal|steuerbeg[üu]nstigt/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean); const G = new RegExp(AMT2.source, 'g');
    // Betrag hinter der Bezeichnung – oder am Anfang der nächsten Zeile (die Texterkennung trennt Bezeichnung und Betrag oft)
    const amt = (re) => { for (let i = 0; i < lines.length; i++) { const k = lines[i].search(re); if (k < 0) continue; const m = lines[i].slice(k).match(AMT2); if (m) return num2(m[0]); const nx = (lines[i + 1] || '').match(new RegExp('^' + AMT2.source)); if (nx) return num2(nx[0]); } return null; };
    const m = amt(/d[ée]penses avec avant|avantage fiscal|steuerbeg[üu]nstigte? (aufwendungen|beitr[äa]ge)/i); if (!(m > 0)) return null;
    const last = (l) => { const a = l.match(G); return a ? num2(a[a.length - 1]) : 0; }; const paid = lines.filter((l) => /versement|einzahlung/i.test(l)).reduce((x, l) => x + last(l), 0); const intr = amt(/int[ée]r[êe]ts cr[ée]diteurs|habenzinsen|guthabenzinsen/i) || 0;
    const row = (re) => { const l = lines.find((x) => re.test(x)); return l ? last(l) : null; }; const open0 = row(/report du solde|saldovortrag|[üu]bertrag/i), close1 = row(/situation du compte|kontostand|neuer saldo/i); const fees = lines.filter((l) => /r[ée]mun[ée]ration annuelle|forfait pour|kontof[üu]hrung|jahresentgelt/i.test(l)).reduce((x, l) => x + last(l), 0);
    // dritte Probe, unabhängig von der Zeilenreihenfolge: die beiden größten Beträge des Kontoauszugs sind Anfangs- und Endstand; Endstand − Anfangsstand (+ ein belastetes Entgelt, das im Auszug steht) = begünstigter Betrag
    let viaBal = false; { const mi = lines.findIndex((l) => /compte d.\s?[ée]pargne|extrait de compte|kontoauszug|===/i.test(l)); const A = (mi >= 0 ? lines.slice(mi + 1) : []).reduce((x, l) => x.concat((l.match(G) || []).map(num2)), []).sort((x, y) => y - x); if (A.length >= 3 && A[1] > 0) { const fee = Math.round((m - (A[0] - A[1])) * 100) / 100; viaBal = Math.abs(fee) < 0.011 || (fee > 0 && fee < m && A.some((v) => Math.abs(v - fee) < 0.011)); } }
    const verified = viaBal || Math.abs(paid + intr - m) < 0.011 || (open0 != null && close1 != null && close1 > open0 && Math.abs(close1 - open0 + fees - m) < 0.011);      // Einzahlungen + Zinsen, oder Endstand − Anfangsstand + Entgelte
    const dm = t.match(/d[ée]but du contrat\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/i) || t.match(/vertragsbeginn\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/i); const debut = dm ? isoDate(dm[1]) : '';
    const no = ((t.match(/du contrat\s*:?\s*((?:\d ?){6,14})/i) || t.match(/vertrags?(?:nummer|-?nr\.?)\s*:?\s*((?:\d ?){6,14})/i) || [])[1] || '').trim(); const caisse = findName(t, ['BHW', 'Wüstenrot', 'Schwäbisch Hall'].concat(BANKS)) || 'Bausparkasse';
    // Inhaber: bekannter Vorname aus dem Haushalt im Adressfeld (Texterkennung mischt dort oft Zeilen); sonst die Zeile nach „Madame/Monsieur“
    const li = lines.findIndex((l) => /^(madame|monsieur|frau|herr)\b/i.test(l)); const raw = li >= 0 ? (lines[li].replace(/^(madame|monsieur|frau|herr)\s*/i, '').trim() || lines[li + 1] || '') : '';
    const headTxt = ' ' + nrm(lines.slice(0, Math.max(12, li + 4)).join(' ')) + ' '; const fits = (P) => { const f = P && nrm(P.prenom).split(' ')[0]; return !!f && f.length > 1 && headTxt.includes(' ' + f + ' '); }; const dg = (x) => String(x || '').replace(/\D/g, '');
    const kids = (S.children || []).filter(fits), fa = fits(S.hh.A), fb = fits(S.hh.B); const nHit = (fa ? 1 : 0) + (fb ? 1 : 0) + kids.length;
    let person = 'AB', matr = '', who = '', holder = raw.replace(/\s(montant|miontant|bar[èe]me|d[ée]but|code|N[°o])\b.*$/i, '').replace(/[^A-Za-zÀ-ÿ' -]/g, '').trim(); const warnings = [];
    if (nHit === 1 && fa) { person = 'A'; matr = dg(S.hh.A.matricule); who = nameOf('A'); holder = [S.hh.A.prenom, S.hh.A.nom].filter(Boolean).join(' '); }
    else if (nHit === 1 && fb) { person = 'B'; matr = dg(S.hh.B.matricule); who = nameOf('B'); holder = [S.hh.B.prenom, S.hh.B.nom].filter(Boolean).join(' '); }
    else if (nHit === 1) { const kid = kids[0]; person = ['A', 'B'].includes(kid.attributaire) && S.hh.regime !== 'single' ? kid.attributaire : 'A'; matr = dg(kid.matricule); who = 'Kind ' + kid.prenom; holder = [kid.prenom, kid.nom].filter(Boolean).join(' '); }
    else warnings.push(`Vertragsinhaber${holder ? ' „' + nice(holder) + '“' : ''} konnte keiner Person im Schritt „Familie“ zugeordnet werden – abziehbar sind nur Verträge von dir, deinem Partner und euren Kindern im Haushalt. Bitte beim Eintrag unter „Person“ prüfen.`);
    // passende Vorlage aus dem Vorjahr: gleicher Vertragsbeginn, möglichst gleiche Kennnummer des Unterzeichners
    let best = null, bs = 0; S.items.filter((i) => i.type === 'epargneLogement' && i.prevYear && !i.disabled).forEach((i) => { const sc = (debut && i.data && i.data.debut === debut ? 2 : 0) + (matr.length === 13 && dg(i.data && i.data.souscripteur) === matr ? 3 : 0); if (sc > bs) { bs = sc; best = i; } });
    const data = { caisse, montant: m }; if (debut) data.debut = debut; if (matr.length === 13) data.souscripteur = matr;
    return { docType: 'Bausparvertrag · ' + caisse, issuer: caisse, year: 2025, summary: `${verified ? 'Gelesen und rechnerisch geprüft' : 'Gelesen (bitte vergleichen)'}: Bausparvertrag ${caisse}${no ? ' Nr. ' + no : ''}${holder ? ' (' + nice(holder) + ')' : ''}, steuerlich begünstigte Beiträge ${eur2(m)}.`, household: {}, items: [{ type: 'epargneLogement', target: best && bs >= 2 ? best.id : undefined, person, personFixed: true, data, confidence: verified ? 0.97 : 0.6, evidence: (who ? who + ' · ' : '') + (verified ? 'Jahresauszug ohne KI gelesen; Einzahlungen + Guthabenzinsen = begünstigter Betrag' : 'Jahresauszug ohne KI gelesen – Betrag bitte vergleichen') }], warnings, _verified: verified };
  }
  // ---------- Mehrere verschiedene Belege in einer Datei (ein Stapel als ein PDF gescannt): jede Seite für sich lesen ----------
  // ---------- Dividendenliste: Tabelle je Wertpapier (ISIN, Netto, Brutto, Steuer) – Ertragsaufstellung der Bank, Depotauszug oder eigene Liste ----------
  // Staaten, deren Doppelbesteuerungsabkommen mit Luxemburg 2025 anwendbar ist (Liste der Steuerverwaltung: impotsdirects.public.lu → Conventions)
  const DTA = new Set('ZA DE AD SA AM AT AZ BH BB BE BW BR BN BG CA CN CY KR HR DK AE ES EE US ET FI FR GE GR GG HK HU IM IN ID IE IS IL IT JP JE KZ XK LA LV LI LT MK MY MT MA MU MX MD MC NO UZ PA NL PL PT QA RO GB RU RW SM SN RS SC SG SK SI LK SE CH TJ TW CZ TH TT TN TR UA UY VN'.split(' '));
  function isinOk(x) {      // Prüfziffer (Luhn über die in Ziffern umgerechneten Zeichen)
    const dg = String(x).toUpperCase().split('').map((ch) => (/\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55))).join(''); let sum = 0, dbl = false;
    for (let i = dg.length - 1; i >= 0; i--) { let n = +dg[i]; if (dbl) { n *= 2; if (n > 9) n -= 9; } sum += n; dbl = !dbl; } return sum % 10 === 0;
  }
  const CAPKIND = { dtt_div: 'Aktien aus Staaten mit Abkommen (50 % steuerfrei)', dtt_other: 'Fonds/ETF aus Staaten mit Abkommen (voll steuerpflichtig)', lux_fund: 'Luxemburger Fonds/ETF', lux_div: 'Luxemburger Aktien (50 % steuerfrei)', nondtt: 'Staaten ohne Abkommen (voll steuerpflichtig)', unk: 'ohne ISIN – Sitzstaat unbekannt' };
  /* Fehlt in der Liste die ISIN, bestimmt der Firmenname den Sitzstaat: eingebaute Namen, dazu was die KI nachgeschlagen hat (S.seats). ADR mit US-ISIN zählen nach dem Sitz der Firma.
     Fehlt der Bruttobetrag, wird er aus dem ausgezahlten Betrag mit dem Quellensteuersatz des Sitzstaats hochgerechnet. Beides steht danach als Annahme in der Liste, nicht als offene Frage. */
  const SEATS = { 'archer daniels': 'US', 'eastman chemical': 'US', 'fmc': 'US', 'microchip': 'US', 'omnicom': 'US', 'diageo': 'GB', 'rs group': 'GB', 'gerresheimer': 'DE', 'kajima': 'JP', 'teleperformance': 'FR', 'wienerberger': 'AT' };
  const ADR_SEATS = { 'netease': 'KY', 'taiwan semiconductor': 'TW' };
  const WHT = { IT: 0.26, DE: 0.26375, CH: 0.35, AT: 0.275, BE: 0.30, NL: 0.15, ES: 0.19, GB: 0 };      /* Quellensteuer des Sitzstaats auf Dividenden an Privatanleger im Ausland */
  const seatKey = (n) => String(n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const seatIn = (tab, name) => { const k = ' ' + seatKey(name) + ' '; const hit = Object.keys(tab).find((x) => k.includes(' ' + x + ' ')); return hit ? tab[hit] : ''; };
  const seatOf = (name) => (S.seats && S.seats[seatKey(name)]) || seatIn(SEATS, name);
  function readDividendList(text) {
    const t = String(text || ''); if (!/[A-Z]{2}[A-Z0-9]{9}\d/.test(t)) return null;
    const A = "-?(?:\\d{1,3}(?:[.']\\d{3})+|\\d+),\\d{2}", CELL = '(' + A + '|[—–-])\\s*(?:€|EUR)?'; const ROW = new RegExp('^(?:(\\d{1,4})\\s+)?(.+?)\\s+' + CELL + '\\s+' + CELL + '\\s+' + CELL + '$');
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean); const val = (c) => (/\d/.test(c) ? num2(c) : undefined);
    let order = null, sec = '', total = null; const rows = [];
    lines.forEach((l) => {
      if (/^--- Seite \d+ ---$/.test(l)) return; const lo = l.toLowerCase();
      if (!/\d/.test(l) && l.length < 90) {      // Kopfzeile der Tabelle legt die Reihenfolge der Betragsspalten fest
        const hN = lo.search(/\bnett?o?\b/), hG = lo.search(/\bbrutto\b|\bbrut\b|\bgross\b/), hT = lo.search(/steuer|\btax|imp[ôo]t|retenue|withh/);
        if (hN >= 0 && hG >= 0 && hT >= 0) { order = [['n', hN], ['g', hG], ['t', hT]].sort((a, b) => a[1] - b[1]).map((x) => x[0]); return; }
        if (/^(etfs?|fonds|funds?|opc|sicav)$/.test(lo)) { sec = 'fund'; return; } if (/^(aktien|actions|stocks|shares|equities)$/.test(lo)) { sec = 'share'; return; }
      }
      const m = l.match(ROW); if (!m) return; const c = [val(m[3]), val(m[4]), val(m[5])]; const o = order || ['n', 'g', 't']; const r = { sec }; o.forEach((k, i) => { r[k] = c[i]; });
      if (!order) { const srt = c.filter((x) => x !== undefined).sort((a, b) => b - a); if (srt.length === 3) { r.g = srt[0]; r.n = srt[1]; r.t = srt[2]; } }
      let name = m[2]; if (!m[1] && /^(gesamt|summe|total|somme)\b/i.test(name)) { total = r; return; }
      const im = name.match(/(?:^|\s)([A-Z]{2}[A-Z0-9]{9}\d)$/); if (im && isinOk(im[1])) { r.isin = im[1]; name = name.slice(0, im.index).trim(); }
      r.name = name.replace(/\s+/g, ' ').trim(); if (!r.name || (r.n === undefined && r.g === undefined)) return; rows.push(r);
    });
    if (rows.length < 3 || rows.filter((r) => r.isin).length < 2) return null;
    const full = rows.filter((r) => r.n !== undefined && r.g !== undefined && r.t !== undefined), bad = full.filter((r) => Math.abs(r.n + r.t - r.g) > 0.02);
    if (!order && !(/dividend/i.test(t) && !bad.length)) return null; if (bad.length > rows.length / 5) return null;
    const miss = rows.filter((r) => r.g === undefined); miss.forEach((r) => { r.g = (r.n || 0) + (r.t || 0); r.est = true; }); rows.forEach((r) => { if (r.t === undefined) r.t = r.n !== undefined && !r.est ? Math.max(0, Math.round((r.g - r.n) * 100) / 100) : 0; });
    const R2 = (x) => Math.round(x * 100) / 100, sum = (arr, k) => R2(arr.reduce((a, r) => a + (r[k] || 0), 0));
    let totOk = false; if (total) totOk = (total.n === undefined || Math.abs(sum(rows, 'n') - total.n) < 0.06) && (total.t === undefined || Math.abs(sum(rows, 't') - total.t) < 0.06 || (total.g !== undefined && total.n !== undefined && Math.abs(total.g - total.n - total.t) < 0.06)) && (total.g === undefined || Math.abs(sum(rows.filter((r) => !r.est), 'g') - total.g) < 0.06);
    const isFund = (r) => r.sec === 'fund' || /\bETFs?\b|UCITS|\bFonds\b|\bFund\b|SICAV|\bFCP\b/i.test(r.name);
    rows.forEach((r) => { let cc = r.isin ? r.isin.slice(0, 2) : ''; if (!cc) { cc = seatOf(r.name); if (cc) r.byName = true; } else if (cc === 'US') { const a = seatIn(ADR_SEATS, r.name); if (a) { cc = a; r.byName = true; } } r.c = cc; r.k = !cc ? 'unk' : isFund(r) ? (cc === 'LU' ? 'lux_fund' : DTA.has(cc) ? 'dtt_other' : 'nondtt') : (cc === 'LU' ? 'lux_div' : DTA.has(cc) ? 'dtt_div' : 'nondtt'); });
    rows.forEach((r) => { if (r.est && r.c && WHT[r.c] !== undefined && r.n > 0 && !(r.t > 0)) { r.g = R2(r.n / (1 - WHT[r.c])); r.t = R2(r.g - r.n); r.est = false; r.up = true; } });
    // US-ISIN mit untypischem Steuersatz: oft ein ADR einer Firma aus einem anderen Staat (dann zählt deren Sitz)
    const adr = rows.filter((r) => r.k === 'dtt_div' && r.c === 'US' && r.g > 2 && Math.abs(r.t - 0.15 * r.g) > 0.05 && Math.abs(r.t / r.g - 0.15) > 0.02 && Math.abs(r.t / r.g - 0.30) > 0.02 && r.t > 0.005);
    const ym = lines.slice(0, 4).join(' ').match(/\b(20\d\d)\b/); const year = ym ? +ym[1] : 2025; const verified = !!order && !bad.length && totOk;
    const person = (S.hh && (S.hh.regime === 'married' || S.hh.regime === 'partners')) ? whoIs(null, t) || 'A' : 'A'; const nl = (arr, n) => arr.slice(0, n || 12).map((r) => r.name).join(', ') + (arr.length > (n || 12) ? ` und ${arr.length - (n || 12)} weitere` : '');
    const items = []; const warnings = [];
    ['dtt_div', 'dtt_other', 'lux_fund', 'lux_div', 'nondtt', 'unk'].forEach((k) => {
      const rs = rows.filter((r) => r.k === k); if (!rs.length) return; const kind = k === 'unk' ? 'dtt_div' : k; const foreign = kind === 'dtt_div' || kind === 'dtt_other' || kind === 'nondtt';
      const data = { broker: `Dividendenliste ${year}: ${rs.length} × ${CAPKIND[k]}`, kind, gross: sum(rs, 'g'), whtPaid: sum(rs, 't'), rows: rs.map((r) => ({ n: r.name, i: r.isin || '', c: r.c, g: r.g, t: r.t })) };
      if (foreign) data.whtForeign = R2(rs.reduce((a, r) => a + (kind === 'nondtt' ? r.t : Math.min(r.t, 0.15 * r.g)), 0)); if (kind === 'lux_div') data.whtLux = sum(rs, 't');
      const mg = rs.filter((r) => r.est); if (mg.length) data.missGross = mg.map((r) => r.name); if (k === 'unk') data.noIsin = rs.map((r) => r.name); { const bn = rs.filter((r) => r.byName); if (bn.length) data.seatByName = bn.map((r) => `${r.name} (${r.c})`); const up = rs.filter((r) => r.up); if (up.length) data.grossUp = up.map((r) => `${r.name} (${String(Math.round(WHT[r.c] * 1000) / 10).replace('.', ',')} %)`); } if (k === 'nondtt') data.nonDta = rs.map((r) => `${r.name} (${r.c})`); { const ad = rs.filter((r) => adr.includes(r)); if (ad.length) data.adr = ad.map((r) => r.name); }
      items.push({ type: 'capital', person, shareA: person === 'AB' ? 50 : undefined, data, confidence: verified ? 0.97 : 0.7, _v: verified && k !== 'unk' && !mg.length });
    });
    if (bad.length) warnings.push(`${bad.length} Zeile(n) rechnen nicht auf (Netto + Steuer ≠ Brutto): ${nl(bad, 6)}.`); if (total && !totOk) warnings.push('Die Summenzeile der Liste passt nicht zu den gelesenen Zeilen – bitte vergleichen.'); if (!total) warnings.push('Keine Summenzeile gefunden – bitte die Summen vergleichen.');
    return { docType: 'Dividendenliste ' + year, issuer: '', year, summary: `${verified ? 'Gelesen und rechnerisch geprüft' : 'Gelesen'}: ${rows.length} Wertpapiere, brutto ${eur2(sum(rows, 'g'))}, Steuern ${eur2(sum(rows, 't'))}${verified ? ' (jede Zeile und die Summenzeile gehen auf)' : ''}. Aufgeteilt nach Sitzstaat laut ISIN in ${items.length} Einträge.`, household: {}, items, warnings, _verified: verified };
  }
  // Wer steht auf dem Beleg? Beide Namen → gemeinsamer Eintrag
  function whoOnPage(text) {
    const hay = ' ' + nrm(text) + ' '; const tok = (v) => { const t = nrm(v).split(' ')[0]; return t.length >= 3 && hay.includes(' ' + t + ' '); }; const A = S.hh.A || {}, B = S.hh.B || {}; const two = S.hh.regime === 'married' || S.hh.regime === 'partners';
    const aP = tok(A.prenom), bP = two && tok(B.prenom), aN = tok(A.nom), bN = two && tok(B.nom);
    if (aP || bP) return aP && bP ? 'AB' : bP ? 'B' : 'A'; if (bN && !aN) return 'B'; return 'A';
  }
  let OCRMODE = false;      // Text stammt aus der Texterkennung: Beträge ohne Rechenprobe gelten dann nicht als geprüft
  /* Restschuld eines Ratenkredits aus den Vertragsdaten der Bescheinigung: Nettobetrag, Zahl und Höhe der Monatsraten, erste Fälligkeit.
     Zinssatz aus der Annuität; gilt nur, wenn die so berechneten Zinsen des Jahres zu den bescheinigten Zinsen passen (± 1,50 €). */
  function creditBalance(text, year, interest) {
    const t = String(text || '').replace(/\s+/g, ' '); const net = t.match(new RegExp('montant net\\s*:?\\s*(' + AMT2.source + ')', 'i')) || t.match(new RegExp('nettobetrag\\s*:?\\s*(' + AMT2.source + ')', 'i'));
    const rate = t.match(new RegExp('(\\d{1,3})\\s*mensualit[ée]s\\s*de\\s*(' + AMT2.source + ')', 'i')) || t.match(new RegExp('(\\d{1,3})\\s*monatsraten\\s*(?:zu|von|à)?\\s*(' + AMT2.source + ')', 'i'));
    const first = t.match(/premi[èe]re [ée]ch[ée]ance\s*:?\s*(\d{2})[./](\d{2})[./](\d{4})/i) || t.match(/erste (?:rate|f[äa]lligkeit)\s*:?\s*(\d{2})[./](\d{2})[./](\d{4})/i); if (!net || !rate || !first) return null;
    const P = num2(net[1]), n = +rate[1], A = num2(rate[2]); if (!(P > 0 && n > 0 && A > 0) || A * n < P) return null;
    let lo = 1e-8, hi = 0.1; for (let k = 0; k < 200; k++) { const r = (lo + hi) / 2; if (A * (1 - Math.pow(1 + r, -n)) / r > P) lo = r; else hi = r; } const r = (lo + hi) / 2;
    const paid = Math.min(n, (year - +first[3]) * 12 + (12 - +first[2]) + 1); if (paid < 1) return null; let bal = P, iy = 0;
    for (let k = 1; k <= paid; k++) { const i = bal * r; bal -= A - i; if (k > paid - 12) iy += i; }
    if (interest != null && Math.abs(iy - interest) > 1.5) return null; return { dette: Math.max(0, Math.round(bal * 100) / 100), paid, n, left: n - paid };
  }
  // ---------- Steuerbescheinigung eines Konsumkredits (Auto, Möbel …): „fällig im Jahr X, davon Y Kapital und Z Zinsen“ – Rechenprobe Kapital + Zinsen = fälliger Betrag ----------
  function readCreditAttest(text) {
    const t = String(text || '').replace(/\s+/g, ' '); if (!/(attestation|fiscal|bescheinigung|contributions)/i.test(t) || !/(pr[êe]t|cr[ée]dit|kredit|darlehen)/i.test(t)) return null;
    const A = '(' + AMT2.source + ')\\s*(?:EUR|€)?';
    const m = t.match(new RegExp(A + '\\s*,?\\s*dont\\s*' + A + '\\s*en\\s*capital\\s*et\\s*' + A + '\\s*en\\s*int.r.ts', 'i')) || t.match(new RegExp(A + '\\s*,?\\s*davon\\s*' + A + '\\s*(?:Kapital|Tilgung)\\s*und\\s*' + A + '\\s*Zinsen', 'i')); if (!m) return null;
    const tot = num2(m[1]), cap = num2(m[2]), int = num2(m[3]); const ok = Math.abs(cap + int - tot) < 0.02; const ym = t.match(/(?:[ée]chu en|f[äa]llig (?:in|im Jahr))\s*(20\d\d)/i); const year = ym ? +ym[1] : 2025;
    const cr = (t.match(/pr[ée]sente,?\s*(.{3,60}?)\s*,?\s*ayant son si[èe]ge/i) || [])[1] || findName(t, BANKS) || ''; const but = ((t.match(/but du pr[êe]t\s*:?\s*(.{2,60}?)\s*(?:montant|date)\b/i) || t.match(/(?:verwendungszweck|zweck des (?:kredits|darlehens))\s*:?\s*(.{2,60}?)\s*(?:betrag|nettobetrag|datum)\b/i) || [])[1] || '').trim();
    // Briefkopf nennt oft die Marke (z. B. die Autobank), der Text den rechtlichen Kreditgeber: beide zeigen
    const head = String(text || '').split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && !/^--- Seite/.test(l)).slice(0, 3); let brand = ''; for (let n = 2; n >= 1 && !brand; n--) { const h = head.slice(0, n).join(' '); if (h.length <= 60 && /(financial|bank|banque|cr[ée]dit|leasing|finance)/i.test(h) && /^[A-Za-zÀ-ÿ0-9 .&'-]+$/.test(h)) brand = h; }
    const crName = brand && cr.trim() && nrm(brand) !== nrm(cr) ? `${brand} (${cr.trim()})` : (cr.trim() || brand);
    const data = { creancier: crName, interets: int }; if (but) data.relation = but; const cb = ok ? creditBalance(t, year, int) : null; if (cb) data.dette = cb.dette;
    return { docType: 'Steuerbescheinigung Konsumkredit' + (cr ? ' · ' + cr.trim() : ''), issuer: cr.trim(), year, summary: `${ok ? 'Gelesen und rechnerisch geprüft' : 'Gelesen'}: Zinsen ${year} ${eur2(int)}${but ? ' (Zweck: ' + but + ')' : ''}${ok ? ' – Kapital ' + eur2(cap) + ' + Zinsen = fälliger Betrag ' + eur2(tot) : ''}. ${cb ? ` Restschuld am 31.12.${year} ${eur2(cb.dette)}, berechnet aus Nettobetrag, Raten und Laufzeit (${cb.paid} von ${cb.n} Raten bezahlt; passt zu den bescheinigten Zinsen).` : ''} Abziehbar als Schuldzinsen (Vordruck 100 Seite 14), zusammen mit Versicherungsprämien bis zum Höchstbetrag.`, household: {}, items: [{ type: 'consumerLoan', person: whoOnPage(t), data, confidence: ok ? 0.97 : 0.6 }], warnings: ok ? [] : ['Kapital + Zinsen ergeben nicht den fälligen Betrag – bitte mit dem Beleg vergleichen.'], _verified: ok };
  }
  // Vertragsnummer vereinheitlicht (00/123456, ohne Anhängsel) – damit derselbe Vertrag aus Steuerbescheinigung und Prämienrechnung nicht doppelt zählt
  const firstName = (text, list) => { let best = '', at = Infinity; list.forEach((n) => { const m = new RegExp('(^|[^A-Za-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9]|$)', 'i').exec(text); if (m && m.index < at) { at = m.index; best = n; } }); return best; };
  const brandOf = (n) => (/luxembourgeoise/i.test(n || '') ? 'Lalux' : /^le foyer$/i.test(n || '') ? 'Foyer' : /^b[âa]loise$/i.test(n || '') ? 'Baloise' : (n || ''));      // eine Schreibweise je Versicherer
  const contractKey = (x) => (String(x || '').match(/\d{2}\/\d{5,}/) || [''])[0];
  const itemContract = (i) => (i && i.data && (i.data.no || contractKey([i.data.compagnie, i.data.risque].join(' ')))) || '';
  const insKey = (name) => { const t = nrm(name); if (!t) return ''; const al = [['lalux', /lalux|luxembourgeoise/], ['foyer', /foyer/], ['baloise', /baloise/], ['axa', /\baxa\b/], ['cardif', /cardif/], ['dkv', /\bdkv\b/], ['cmcm', /\bcmcm\b/], ['allianz', /allianz/], ['swisslife', /swiss ?life/], ['generali', /generali/], ['zurich', /zurich/]].find((a) => a[1].test(t)); return al ? al[0] : t.split(' ')[0]; };
  // ---------- Prämienrechnung / Zahlungsaufforderung des Versicherers („Avis d'échéance“) – kein Steuerbeleg: Betrag und Vertrag stehen drauf, die Vertragsart nicht ----------
  function readPremiumNotice(text) {
    const t = String(text || ''); if (!/(avis d.[ée]ch[ée]ance|d[ée]compte de la prime|pr[äa]mienrechnung|beitragsrechnung)/i.test(t)) return null; const flat = t.replace(/\s+/g, ' ');
    const no = contractKey((flat.match(/contrat\s*(?:n[°ºo]\.?)?\s*:?\s*(\d{2}\/\d{5,})/i) || [])[1]); const comp = brandOf(firstName(flat, INSURERS)); const person = whoOnPage(flat);
    // Betrag hinter „Total à payer“; bei Tausendern trennt die Texterkennung die führende Ziffer manchmal ab („payer 1 … 700,00 EUR“)
    const m = flat.match(/payer\s*(?:(\d{1,3})\s+)?[^\d]{0,15}?(\d{1,3}(?:[ .]\d{3})+,\d{2}|\d+,\d{2})\s*(?:EUR|€)/i) || flat.match(/(?:zu zahlen|zahlbetrag|gesamtbetrag)\s*:?\s*()(\d{1,3}(?:[ .]\d{3})+,\d{2}|\d+,\d{2})\s*(?:EUR|€)/i);
    /* ohne erkannte Zeile „Total à payer“: erster Betrag in EUR nach „Le présent décompte est effectué …“ (nur wenn keine einzelne Ziffer davorsteht) */
    const m2 = !m && flat.match(/d[ée]compte est effectu[ée][^€]{0,90}?(?<!\d )(?<![\d,.])(\d+,\d{2})\s*(?:EUR|€)/i);
    let amt = m ? num2(m[2]) : m2 ? num2(m2[1]) : null; let alt = null; if (m && m[1] && /^\d{3},\d{2}$/.test(m[2])) { alt = amt; amt = +m[1] * 1000 + amt; }      /* abgetrennte Ziffer vor dem Betrag: als Tausender gelesen, aber unsicher – der andere Wert bleibt zum Nachfragen */ const ef = (flat.match(/prend effet le\s*(\d{2})\D{1,3}(\d{2})\D{1,3}(\d{4})/i) || []).slice(1, 4); const d1 = ef.length === 3 ? `${ef[2]}-${ef[1]}-${ef[0]}` : '';
    const life = /viag[èeé]re|lebenslang/i.test(flat); const ex = (flat.match(/expire le\s*(\d{2})\D{1,3}(\d{2})\D{1,3}(\d{4})/i) || []).slice(1, 4); const d2 = ex.length === 3 ? `${ex[2]}-${ex[1]}-${ex[0]}` : '';
    const ey = flat.match(/[ée]ch[ée]ance(?: annuelle du)?\s*:?\s*\d{2}\D{1,3}\d{2}\D{1,3}(20\d\d)/i); const year = ey ? +ey[1] : 2025; if (!no && amt == null) return null;
    // derselbe Vertrag steht schon mit Steuerbescheinigung da → nicht doppelt
    const known = no && S.items.find((i) => (i.type === 'insurance' || i.type === 'prevoyance') && !i.disabled && !(i.data && i.data.src === 'avis') && itemContract(i) === no);
    const facts = { no, comp, amt, alt, d1, d2, life, person };
    if (known) return { docType: 'Prämienrechnung' + (comp ? ' · ' + comp : ''), issuer: comp, year, summary: `Vertrag ${no}${amt != null ? ' (' + eur2(amt) + ')' : ''} ist schon über die Steuerbescheinigung erfasst – nicht doppelt übernommen.`, household: {}, items: [], warnings: [], _verified: true, _notice: facts };
    const type = life ? 'prevoyance' : 'insurance'; const ok = !OCRMODE && amt != null; const label = (comp || 'Versicherer') + (no ? ' · Vertrag ' + no : '');
    const data = type === 'prevoyance' ? { compagnie: label, src: 'avis' } : { compagnie: comp || 'Versicherer', risque: 'Lebensversicherung' + (no ? ' · Vertrag ' + no : ''), src: 'avis' }; if (amt != null) data[type === 'prevoyance' ? 'montant' : 'prime'] = amt; if (alt != null) data.alt = alt; if (no) data.no = no; if (d1) data.debut = d1; if (d2) data.fin = d2;
    return { _notice: facts, docType: 'Prämienrechnung' + (comp ? ' · ' + comp : ''), issuer: comp, year, summary: `${ok ? 'Gelesen' : 'Gelesen (Texterkennung, Betrag bitte vergleichen)'}: Vertrag ${no || '—'}, Prämie ${year} ${amt != null ? eur2(amt) : 'nicht lesbar'}, angesetzt als ${type === 'prevoyance' ? 'Altersvorsorge (Art. 111bis), weil die Laufzeit lebenslang ist' : 'Versicherungsprämie'}.`, household: {}, items: [{ type, person: type === 'prevoyance' && person === 'AB' ? 'A' : person, shareA: person === 'AB' && type === 'insurance' ? 50 : undefined, data, confidence: ok ? 0.85 : 0.5 }], warnings: amt == null ? [`Vertrag ${no}: Der Betrag war nicht lesbar – bitte beim Eintrag eintragen.`] : [], _verified: ok };
  }
  // ---------- Bescheinigung des Versicherers für die Steuer: Altersvorsorge (Art. 111bis) oder Prämienliste (Art. 109–111) mit Summenzeile ----------
  function readInsurance(text) {
    const t = String(text || ''); if (!/(certificat|attestation|bescheinigung)/i.test(t) || !/(assurance|versicherung|pr[ée]voyance)/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean); const flat = lines.join(' '); const comp = brandOf(firstName(flat, INSURERS)); const person = whoOnPage(flat);
    const ym = flat.match(/(?:exercice|ann[ée]e|jahr|certificat d.assurance)\s*(20\d\d)/i); const year = ym ? +ym[1] : 2025; const iso = (x) => { const m = String(x || '').match(/(\d{2})[./](\d{2})[./](\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };
    if (/pr[ée]voyance-vieillesse|111\s?bis|altersvorsorgevertrag/i.test(flat)) {      // ein Vertrag je Seite, Betrag steht hinter seiner Bezeichnung
      const m = flat.match(new RegExp('(?:prime [ée]mise de l.exercice|primes? (?:pay[ée]es?|vers[ée]es?)(?: en \\d{4})?|eingezahlte pr[äa]mien?|jahrespr[äa]mie)\\s*:?\\s*(' + AMT2.source + ')', 'i')); if (!m) return null; const montant = num2(m[1]);
      const no = (flat.match(/num[ée]ro de contrat\s*:?\s*([\w/.-]{4,20})/i) || [])[1] || ''; const data = { compagnie: (comp || 'Versicherer') + (no ? ' · Vertrag ' + no : ''), montant }; if (contractKey(no)) data.no = contractKey(no); const d1 = iso((flat.match(/effet du contrat\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/i) || [])[1]), d2 = iso((flat.match(/expiration du contrat\s*:?\s*(\d{2}[./]\d{2}[./]\d{4})/i) || [])[1]); if (d1) data.debut = d1; if (d2) data.fin = d2;
      const ok = !OCRMODE; return { docType: 'Bescheinigung Altersvorsorge (Art. 111bis)' + (comp ? ' · ' + comp : ''), issuer: comp, year, summary: `${ok ? 'Gelesen und geprüft' : 'Gelesen'}: Altersvorsorge${no ? ' Vertrag ' + no : ''}, Prämie ${year} ${eur2(montant)}. Abziehbar bis 3.200 € je Person (Vordruck 100 Seite 15).`, household: {}, items: [{ type: 'prevoyance', person: person === 'AB' ? 'A' : person, data, confidence: ok ? 0.95 : 0.6 }], warnings: [], _verified: ok };
    }
    { // Spaltenform: eine Kopfzeile nennt die Versicherungsarten, eine spätere Zeile besteht nur aus genauso vielen Beträgen
      const KIND = /[A-Za-zÀ-ÿ]*versicherung\b|assurance[- ][a-zà-ÿ-]+/gi; const hx = lines.findIndex((l) => !AMT2.test(l) && (l.match(KIND) || []).length >= 1 && /kranken|tagegeld|unfall|haftpflicht|leben|maladie|accident|responsabilit|d[ée]c[èe]s|invalidit/i.test(l));
      if (hx >= 0) { const kinds = lines[hx].match(KIND).filter((k) => !/^versicherung$/i.test(k)); const ax = lines.findIndex((l, i) => i > hx && new RegExp('^(?:' + AMT2.source + '\\s*(?:EUR|€)?\\s*){' + kinds.length + '}$').test(l));
        if (kinds.length && ax > hx) { const vals = lines[ax].match(new RegExp(AMT2.source, 'g')).map(num2); const upto = flat.search(/versicherte person|personnes? assur[ée]es?/i); const holder = whoOnPage(upto > 0 ? flat.slice(0, upto) : flat); const ok = !OCRMODE;
          const its = kinds.map((k, i) => ({ k, v: vals[i] })).filter((r) => r.v > 0).map((r) => ({ type: 'insurance', person: holder, shareA: holder === 'AB' ? 50 : undefined, data: { compagnie: comp || 'Versicherer', risque: r.k, prime: r.v }, confidence: ok ? 0.95 : 0.6 }));
          if (its.length) return { docType: 'Steuerbescheinigung' + (comp ? ' · ' + comp : ''), issuer: comp, year, summary: `${ok ? 'Gelesen und geprüft' : 'Gelesen'}: ${its.map((x) => x.data.risque + ' ' + eur2(x.data.prime)).join(', ')} (${year}). Abziehbar als Versicherungsprämien (Vordruck 100 Seite 14) bis zum Höchstbetrag.`, household: {}, items: its, warnings: [], _verified: ok }; } } }
    const ti = lines.findIndex((l) => /^(total|summe|gesamt)\b/i.test(l) && AMT2.test(l)); if (ti < 1) return null; let hi = -1; for (let i = ti - 1; i >= 0; i--) if (/prime|pr[äa]mie/i.test(lines[i]) && !AMT2.test(lines[i])) { hi = i; break; } if (hi < 0) return null;
    const total = num2(lines[ti].match(AMT2)[0]); const rows = []; const isDate = (l) => /\d{2}[./]\d{2}[./]\d{4}/.test(l); let used = hi;
    for (let i = hi + 1; i < ti; i++) { const l = lines[i]; const m = l.match(new RegExp('^(.*?)\\s*(' + AMT2.source + ')\\s*(?:EUR|€)?$')); if (!m) continue; const no = (m[1].match(/\b\d{2}\/\d{5,}\b|\b[A-Z]{0,3}\d{6,}\b/) || [''])[0]; let name = m[1].replace(no, '').replace(/\d{2}[./]\d{2}[./]\d{4}/g, '').replace(/\s[-–]\s/g, ' ').trim();
      if (!name) { const above = []; for (let j = i - 1; j > used && above.length < 2; j--) if (!isDate(lines[j]) && !AMT2.test(lines[j])) above.unshift(lines[j].replace(/\s+-\s+\d+,?\s+(?:rue|route|avenue|chemin|place|boulevard)\b.*$/i, '').trim()); name = above.filter(Boolean).join(' · '); }
      rows.push({ name: name || 'Versicherung', no, prime: num2(m[2]), who: /au nom de/i.test(name) ? whoOnPage(name) : '' }); used = i; }
    if (!rows.length) return null; const sum = Math.round(rows.reduce((a, r) => a + r.prime, 0) * 100) / 100; const ok = Math.abs(sum - total) < 0.02;
    /* Person: „au nom de …“ in der Zeile, sonst der Empfänger der Bescheinigung (Kopf und Fuß, ohne die Vertragszeilen) */
    const holder = whoOnPage(lines.filter((l, i) => i <= hi || i >= ti).join(' ')) || person;
    const items = (ok ? rows : [{ name: 'Versicherungen laut Bescheinigung', no: '', prime: total }]).map((r) => { const pp = (r.who && r.who !== 'AB' ? r.who : '') || holder; return { type: 'insurance', person: pp, shareA: pp === 'AB' ? 50 : undefined, data: Object.assign({ compagnie: comp || 'Versicherer', risque: r.name + (r.no ? ' · Vertrag ' + r.no : ''), prime: r.prime }, contractKey(r.no) ? { no: contractKey(r.no) } : {}), confidence: ok ? 0.97 : 0.6 }; });
    return { docType: 'Prämienbescheinigung' + (comp ? ' · ' + comp : ''), issuer: comp, year, summary: `${ok ? 'Gelesen und rechnerisch geprüft' : 'Gelesen'}: ${rows.length} ${rows.length === 1 ? 'Vertrag' : 'Verträge'}, Prämien ${year} ${eur2(total)}${ok ? ' (Summe der Zeilen = Summenzeile)' : ''}. Abziehbar als Versicherungsprämien (Vordruck 100 Seite 14) bis zum Höchstbetrag.`, household: {}, items, warnings: ok ? [] : ['Die Zeilen ergeben nicht die Summenzeile – eingetragen ist die Summe; bitte vergleichen.'], _verified: ok };
  }
  // ---------- Rechnung Chèque-Service Accueil (Maison relais / Crèche, über die Gemeinde): je Kind und Abrechnungszeitraum ----------
  // Abziehbar ist nur, was die Eltern zahlen (Rundschreiben L.I.R. 127/1bis: Erstattungen Dritter abziehen – der Anteil des Staates zählt nicht). Probe: Elternanteile der Zeilen = „Montant à régler“, Staatsanteile = „Participation totale de l'État“.
  function readCsaInvoice(text) {
    const t = String(text || ''); if (!/ch[èe]que.?service accueil|chèque.service/i.test(t) || !/montant [àa] r[ée]gler|participation totale des parents/i.test(t)) return null;
    const flat = t.replace(/\s+/g, ' '); const A = '(' + AMT2.source + ')'; const grab = (re) => { const m = flat.match(re); return m ? num2(m[1]) : null; };
    const total = grab(new RegExp('montant [àa] r[ée]gler\\s*:?\\s*' + A, 'i')) ?? grab(new RegExp('participation totale des parents\\s*:?\\s*' + A, 'i')); if (total == null) return null;
    const etat = grab(new RegExp("participation totale de l.?\\s?[ée]tat\\s*:?\\s*" + A, 'i'));
    let par = 0, st = 0, rows = 0; t.split(/\n/).forEach((l) => { if (!/heures|repas/i.test(l) || /total|montant/i.test(l)) return; const m = l.match(new RegExp(AMT2.source + '(?=\\s*€)', 'g')); if (!m || m.length < 2) return; const v = m.map(num2); par += v[v.length - 2]; st += v[v.length - 1]; rows++; });
    par = Math.round(par * 100) / 100; st = Math.round(st * 100) / 100; const ok = rows > 0 && Math.abs(par - total) < 0.011 && (etat == null || Math.abs(st - etat) < 0.011);
    const kid = flat.match(/enfant\s*:?\s*([A-Za-zÀ-ÿ' -]{3,40}?)\s*\((\d{13})\)/i); const per = flat.match(/du\s*(\d{2})\/(\d{2})\/(\d{4})\s*au\s*(\d{2})\/(\d{2})\/(\d{4})/i); const no = (flat.match(/n[°o]\s*facture\s*:?\s*([\d.\/-]{4,20})/i) || [])[1] || '';
    const sea = ((flat.match(/\b(SEA [A-Za-zÀ-ÿ' -]{2,40}?)\s*\(/) || flat.match(/\b(maison relais [A-Za-zÀ-ÿ' -]{2,30}|cr[èe]che [A-Za-zÀ-ÿ' -]{2,30})/i) || [])[1] || '').trim();
    const du = per ? `${per[3]}-${per[2]}-${per[1]}` : '', au = per ? `${per[6]}-${per[5]}-${per[4]}` : ''; const year = per ? +per[3] : 2025;
    const f = { no, enfant: kid ? kid[1].trim() : '', du, au, mois: du.slice(0, 7), parents: total, etat: etat ?? (ok ? st : null), sea };
    /* Das Kind steht mit Namen und Matrikelnummer auf der Rechnung: fehlt es im Haushalt, wird es dort ergänzt (nur Kinder, die betreut werden, gehören zum Haushalt) */
    const household = {}; if (kid) { const w = kid[1].trim().split(/\s+/); household.children = [{ prenom: nice(w[0]), nom: nice(w.slice(1).join(' ')), matricule: kid[2], household: true }]; }
    return { docType: 'Rechnung Chèque-Service Accueil' + (sea ? ' · ' + sea : ''), issuer: sea, year, summary: `${ok ? 'Gelesen und rechnerisch geprüft' : 'Gelesen (bitte vergleichen)'}: ${f.enfant || 'Kind'}, ${per ? per[1] + '.' + per[2] + '.–' + per[4] + '.' + per[5] + '.' + per[6] : 'Zeitraum ?'}, von euch bezahlt ${eur2(total)}${etat != null ? ' (Anteil des Staates ' + eur2(etat) + ' zählt nicht)' : ''}.`, household, items: [{ type: 'childcare', person: 'A', data: { prestataire: sea || 'Maison relais / Crèche', factures: [f] }, confidence: ok ? 0.95 : 0.6 }], warnings: ok ? [] : ['Die Zeilen der Rechnung ergeben nicht den Betrag „Montant à régler“ – bitte vergleichen.'], _verified: ok && !!per };
  }
  // Rechnungen sammeln: ein Eintrag Kinderbetreuung für den Haushalt, jede Rechnung einmal (gleiche Rechnungsnummer = ersetzt)
  function csaTotals(d) { const fs = d.factures || []; const sum = Math.round(fs.reduce((a, f) => a + (+f.parents || 0), 0) * 100) / 100; const months = new Set(fs.map((f) => f.mois).filter(Boolean)); d.annuel = sum; d.mois = months.size || 1; d.mensuel = Math.round(sum / d.mois * 100) / 100; d.prestataire = Array.from(new Set(fs.map((f) => f.sea).filter(Boolean))).join(' / ') || d.prestataire || 'Maison relais / Crèche'; }
  function mergeCsa(host, list, docId, okAll) { const d = host.data; d.factures = (d.factures || []).filter((f) => !list.some((g) => (g.no && g.no === f.no) || (!g.no && g.enfant === f.enfant && g.du === f.du))); list.forEach((g) => d.factures.push(Object.assign({ doc: docId }, g))); d.factures.sort((a, b) => String(a.du).localeCompare(String(b.du)) || String(a.enfant).localeCompare(String(b.enfant))); csaTotals(d); host.y2025 = true; if (!okAll) host.status = 'review'; }
  function readOnePage(t) { const c = window.Cert160 && window.Cert160.parseLines(t); return c ? certToResult(c, t) : (readJetons(t) || readLoanCert(t) || readImpotFoncier(t) || readEpargne(t) || readOwnerStatement(t) || readRentSummary(t) || readCreditAttest(t) || readPremiumNotice(t) || readInsurance(t) || readCsaInvoice(t)); }
  /* Prämienrechnungen mit unsicherer Tausenderziffer (2.450 oder 450?) mit anderen Seiten derselben Datei klären:
     1) Zwillingsvertrag: gleicher Versicherer, gleicher Beginn und gleiches Ende (bzw. beide lebenslang), Betrag sicher gelesen und gleich einem der beiden Werte.
     2) Altersvorsorge einer Person: nur eine Wahl ergibt zusammen genau den Höchstbetrag von 3.200 € (Art. 111bis) – die Prämien werden meist so gewählt. */
  function resolveUncertain(items, notices) {
    const amtOf = (x) => +(x.type === 'prevoyance' ? x.data.montant : x.data.prime); const setAmt = (x, v, why) => { x.data[x.type === 'prevoyance' ? 'montant' : 'prime'] = v; delete x.data.alt; x._why = why; };
    items.filter((x) => (x.type === 'insurance' || x.type === 'prevoyance') && x.data && x.data.alt != null && x.data.src === 'avis').forEach((x) => {
      const n0 = notices.find((n) => n.no && n.no === x.data.no); if (!n0) return;
      const tw = notices.find((n) => n !== n0 && n.alt == null && n.amt > 0 && n.comp === n0.comp && n.life === n0.life && n.d1 && n.d1 === n0.d1 && (n.life || (n.d2 && n.d2 === n0.d2)) && (Math.abs(n.amt - amtOf(x)) < 0.005 || Math.abs(n.amt - x.data.alt) < 0.005));
      if (tw) setAmt(x, tw.amt, `gleich wie Vertrag ${tw.no} mit demselben Beginn und Ende`);
    });
    const per = {}; items.filter((x) => x.type === 'prevoyance' && x.data && x.data.src === 'avis').forEach((x) => { (per[x.person] = per[x.person] || []).push(x); });
    Object.values(per).forEach((xs) => { const un = xs.filter((x) => x.data.alt != null); if (!un.length) return; const sure = xs.filter((x) => x.data.alt == null).reduce((a, x) => a + amtOf(x), 0);
      const hi = sure + un.reduce((a, x) => a + amtOf(x), 0), lo = sure + un.reduce((a, x) => a + +x.data.alt, 0);
      if (Math.abs(hi - 3200) < 0.005 && Math.abs(lo - 3200) >= 0.005) un.forEach((x) => setAmt(x, amtOf(x), 'zusammen genau der Höchstbetrag 3.200 €'));
      else if (Math.abs(lo - 3200) < 0.005 && Math.abs(hi - 3200) >= 0.005) un.forEach((x) => setAmt(x, +x.data.alt, 'zusammen genau der Höchstbetrag 3.200 €')); });
  }
  function readPagewise(pages) {
    if (!pages || pages.length < 2) return null; const hits = [], miss = [];
    pages.forEach((t, i) => { let r = null; try { r = readOnePage(t || ''); } catch (e) { r = null; } if (r) hits.push({ p: i + 1, r }); else if (String(t || '').replace(/\s/g, '').length > 40) miss.push(i + 1); });
    if (hits.length < 2) return null; const items = [], warnings = [];
    hits.forEach((h) => { (h.r.items || []).forEach((x) => { x._v = !!h.r._verified; items.push(x); }); (h.r.warnings || []).forEach((w) => warnings.push(`Seite ${h.p}: ${w}`)); });
    resolveUncertain(items, hits.map((h) => h.r._notice).filter(Boolean));
    if (miss.length) warnings.unshift(`Seite ${miss.join(', ')} ${miss.length === 1 ? 'wurde' : 'wurden'} nicht erkannt – bitte einzeln hochladen oder die Angaben von Hand eintragen.`);
    const short = (x) => String(x.summary || x.docType || '').replace(/^Gelesen[^:]*: /, '').replace(/ Eintrag in der Anlage[^.]*\./, '').replace(/ Wird im Vordruck[^.]*\./, '');
    /* Haushaltsangaben der einzelnen Seiten mitnehmen (z. B. die Kinder aus mehreren Rechnungen der Maison relais in einer Datei) */
    const household = {}; hits.forEach((h) => { const hh = h.r.household || {}; if (Array.isArray(hh.children) && hh.children.length) household.children = (household.children || []).concat(hh.children); ['A', 'B', 'adresse'].forEach((k) => { if (hh[k] && !household[k]) household[k] = hh[k]; }); });
    return { docType: `${hits.length} Belege in einer Datei`, issuer: '', year: 2025, summary: hits.map((h) => `Seite ${h.p}${h.r._verified ? ' ✓' : ' (bitte vergleichen)'}: ${short(h.r)}`).join(' · ').slice(0, 1400), household, items, warnings, _verified: !miss.length && hits.every((h) => h.r._verified) };
  }
  // ---------- Bescheinigung über Sitzungsgelder (jetons de présence) – z. B. der Gemeinde für Gemeinderat und beratende Kommissionen ----------
  // Rundschreiben L.I.R. Nr. 91/1: Gewinn aus freiem Beruf → Vordruck 100 Seite 6 Abschnitt D. Rechenprobe: Brutto − Pauschalabzug = steuerpflichtiger Betrag.
  function readJetons(text) {
    const t = String(text || ''); if (!/jetons?\b|sitzungsgeld/i.test(t)) return null;
    const lines = t.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const NUM = /(?<![\d.,])(\d{1,3}(?:[ .'\u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?![\d])/g;
    const toN = (x) => { let v = String(x).replace(/[ '\u00a0\u202f]/g, ''); const m = v.match(/[.,](\d{1,2})$/); const dec = m ? m[1] : ''; if (m) v = v.slice(0, -m[0].length); return parseFloat(v.replace(/[.,]/g, '') + (dec ? '.' + dec : '')); };
    // erster Betrag hinter der Beschriftung, sonst in der Folgezeile; Jahreszahlen ohne Nachkommastellen zählen nicht als Betrag
    const amt = (re) => { for (let i = 0; i < lines.length; i++) { const k = lines[i].search(re); if (k < 0) continue; for (const part of [lines[i].slice(k), /\d/.test(lines[i].slice(k)) ? '' : (lines[i + 1] || '')]) { for (const m of part.matchAll(NUM)) { const v = toN(m[1]); if (!isFinite(v) || (/^(19|20)\d\d$/.test(m[1]) && !/^\s*(€|EUR)/i.test(part.slice(m.index + m[0].length)))) continue; return v; } } } return null; };
    const brut = amt(/titre de jetons|jetons? de pr[ée]sence\s*:|montant brut|sitzungsgelder?\s*(brutto)?\s*:|bruttobetrag/i) ?? amt(/jetons?\b|sitzungsgeld/i);
    if (!(brut > 0)) return null;
    let frais = amt(/abattement|pauschalabzug|pauschbetrag|freibetrag|abzug f[üu]r auslagen/i); const imp = amt(/montant imposable|imposable\s*:|steuerpflichtiger betrag/i); const rts = amt(/imp[oô]t retenu|retenue d.imp[oô]t|einbehaltene steuer|steuerabzug/i);
    const near = (a, b) => Math.abs(a - b) < 0.011; let verified = false; const warnings = [];
    if (frais != null && imp != null) { verified = near(brut - frais, imp); if (!verified) warnings.push('Brutto − Pauschalabzug ergibt nicht den steuerpflichtigen Betrag der Bescheinigung – bitte die drei Beträge mit dem Beleg vergleichen.'); }
    else if (imp != null && imp <= brut) { frais = Math.round((brut - imp) * 100) / 100; warnings.push('Der Pauschalabzug wurde aus Brutto − steuerpflichtigem Betrag berechnet – bitte mit dem Beleg vergleichen.'); }
    else if (frais == null) { frais = 0; warnings.push('Kein Abzug für Auslagen gefunden. Zulässig sind pauschal 15 € je Sitzung (höchstens 45 € im Monat und 540 € im Jahr) – bitte beim Eintrag ergänzen.'); }
    if (frais > 540) warnings.push('Der Pauschalabzug liegt über dem Jahreshöchstbetrag von 540 €.');
    if (rts) warnings.push('Auf der Bescheinigung ist einbehaltene Steuer ausgewiesen – sie wird nicht automatisch angerechnet (Seite 19 des Vordrucks von Hand ergänzen).');
    const pm = t.match(/((?:[Aa]dministration [Cc]ommunale|[Cc]ommune|[Vv]ille|[Gg]emeinde|[Ss]tadt|[Cc]hambre|[Ss]yndicat)(?: de la| des| de| du| d['’]| vun der| vun)? ?[A-ZÀ-Ý][\wÀ-ÿ'’-]+(?:[ -][A-ZÀ-Ý][\wÀ-ÿ'’-]+)?)/);
    const payeur = pm ? pm[1].replace(/\s+/g, ' ').replace(/^[a-z]/, (c) => c.toUpperCase()) : '';
    const ym = t.match(/per[çc]u\w*\s+en\s*:?\s*((?:19|20)\d\d)/i) || t.match(/\b(202\d)\b/); const year = ym ? +ym[1] : 2025;
    const who = S.hh.regime === 'single' && !(S.hh.B && S.hh.B.nom) ? 'A' : whoIs(null, t); const person = who || 'A';
    if (!who) warnings.unshift('Der Name auf der Bescheinigung passt zu keiner Person im Schritt „Familie“ – vorläufig der ersten Person zugeordnet; bitte beim Eintrag unter „Person“ prüfen.');
    const data = { payeur, brut, frais: frais || 0 }; if (rts) data.rts = rts;
    const summary = `${verified ? 'Gelesen und rechnerisch geprüft' : 'Gelesen (bitte vergleichen)'}: Sitzungsgelder brutto ${eur2(brut)}, Abzug für Auslagen ${eur2(frais || 0)}, steuerpflichtig ${eur2(brut - (frais || 0))}. Wird im Vordruck 100 auf Seite 6 unter D „Sitzungsgelder“ eingetragen (Felder 621/625).`;
    return { docType: 'Bescheinigung Sitzungsgelder' + (payeur ? ' · ' + payeur : ''), issuer: '', year, summary, household: {}, items: [{ type: 'jetons', person, personFixed: !!who, data, confidence: verified ? 0.97 : 0.6, evidence: verified ? 'Bescheinigung ohne KI gelesen; Brutto − Pauschalabzug = steuerpflichtiger Betrag geht auf' : 'Bescheinigung ohne KI gelesen – Beträge bitte mit dem Beleg vergleichen' }], warnings, _verified: verified };
  }
  function hintText(h) { if (!h) return ''; const T = TYPES[h]; return T ? `\n\nHinweis: Der Nutzer hat dieses Dokument im Schritt „${T.label}“ hochgeladen – erwartete Belegart, andere Angaben trotzdem übernehmen.` : ''; }
  function errText(e) { const c = e && e.code; return { not_granted: 'KI-Nutzung wurde nicht erlaubt.', auth: 'API-Schlüssel ungültig – unter Einstellungen prüfen.', rate_limited: 'Zu viele Anfragen – bitte später erneut versuchen.', image_rejected: 'Bild wurde abgelehnt (Format/Größe).', invalid_json: 'Antwort nicht lesbar – bitte „Neu auslesen“.', refused: 'Dokument wurde nicht verarbeitet.', prompt_too_large: 'Dokument zu groß – bitte einzelne Seiten hochladen.', images_unavailable: 'Bilder können hier nicht gesendet werden.' }[c] || (e && e.message) || String(e); }
  function cleanNum(v) { if (typeof v === 'number') return v; if (typeof v === 'string' && /\d/.test(v)) { const n = E.num(v); return isFinite(n) ? n : v; } return v; }
  /* Geprüfte Bescheinigung 2025 eines Versicherers (Liste mit Summenzeile): sie nennt alle Verträge dieser Art (Leben bzw. Sach/Haftpflicht) für diese Person.
     Einträge aus dem Vorjahr desselben Versicherers, derselben Art und Person, die darin nicht mehr vorkommen, sind damit erledigt. */
  function retireInsRefs(doc, res) {
    if (!res || !res._verified) return;
    const ins = S.items.filter((i) => i.docId === doc.id && i.type === 'insurance' && !i.disabled); if (!ins.length) return;
    const kind = (t) => (/responsabilit|\bRC\b|haftpflicht|protect|\bauto|kfz|habitation|hausrat|accident|unfall|voyage|reise/i.test(t) ? 'n' : /\bvie\b|life|leben|security|d[ée]c[èe]s|mixte|todesfall/i.test(t) ? 'l' : '');
    const groups = new Set(ins.map((i) => insKey(i.data && i.data.compagnie) + '|' + kind((i.data && i.data.risque) || ''))); const persons = new Set(); ins.forEach((i) => { if (i.person === 'AB') { persons.add('A'); persons.add('B'); } else persons.add(i.person); });
    S.items.forEach((r) => { if (r.type !== 'insurance' || r.disabled || !isRef(r)) return; const k = kind((r.data && r.data.risque) || ''); if (!k || !groups.has(insKey(r.data && r.data.compagnie) + '|' + k) || !(persons.has(r.person) || r.person === 'AB')) return; r.disabled = true; r.retired = 'ersetzt durch ' + (doc.name || 'Bescheinigung 2025'); });
  }
  function applyExtraction(doc, res, prev) {
    if (!res || typeof res !== 'object') throw new Error('Leere Antwort.');
    doc.status = 'fertig'; doc.verified = !!res._verified; const st0 = res._verified ? 'ok' : 'review';      // rechnerisch geprüfte Belege gelten als erledigt
    doc.docType = String(res.docType || ''); doc.issuer = String(res.issuer || ''); doc.summary = String(res.summary || ''); doc.warnings = Array.isArray(res.warnings) ? res.warnings.map(String).slice(0, 6) : [];
    if (res.year && +res.year !== 2025 && !prev) doc.warnings.unshift(`Dokument betrifft das Jahr ${res.year}, nicht 2025.`);
    if (prev) { doc.prev = true; doc.prevYear = res.year || ''; }
    // Haushaltsdaten nur ergänzen, nie überschreiben
    const hh = res.household || {};
    mergeHousehold(hh, doc);
    if (+doc.pages > PDF_MAX && !doc.ocr) doc.warnings.push(`Die Datei hat ${doc.pages} Seiten – gelesen wurden die ersten ${PDF_MAX}. Den Rest bitte als eigene Datei hochladen.`);
    try { learnAddress(S); } catch (e) { /* Anschrift bleibt offen */ }
    try { learnHouseNo(S); } catch (e) { /* Hausnummer bleibt offen */ }
    (Array.isArray(res.items) ? res.items : []).forEach((x) => {
      if (!x || !TYPES[x.type]) return; const data = {}; const allowed = new Set(TYPES[x.type].fields.map((f) => f[0]));
      Object.entries(x.data || {}).forEach(([k, v]) => { if (allowed.has(k) && v !== null && v !== '') { const ty = TYPES[x.type].fields.find((f) => f[0] === k)[2]; data[k] = ty === 'n' ? cleanNum(v) : ty === 'b' ? !!v : v; } });
      const sx = (x._v === undefined ? !!res._verified : !!x._v) ? 'ok' : 'review';
      (HIDDEN[x.type] || []).forEach((k) => { const v = (x.data || {})[k]; if (v !== undefined && v !== null && v !== '') data[k] = v; });
      const person = ['A', 'B', 'AB'].includes(x.person) ? x.person : 'A';
      if (x.type === 'rental' && prev) { if (data.dette != null && data.dette !== '') data.dette0 = data.dette; YEARLY.forEach((k) => { delete data[k]; }); }      /* dette0 = Restschuld Ende Vorjahr: nur, um die Zinsbescheinigung 2025 diesem Objekt zuzuordnen */      /* vom Vorjahr nur die Stammdaten (Objekt, Kauf, Abschreibung, Eigentümer) – keine Beträge von 2024 */
      if (x.type === 'rental' && prev) {      // Anlage des Vorjahres (erneut) eingelesen: vorhandenes Objekt auffrischen, bereits für 2025 aktualisierte Werte behalten
        const t = adrKey(data) && S.items.find((i) => i.type === 'rental' && adrKey(i.data) === adrKey(data));
        if (t) {
          // „frisch“ = Jahreswert, der schon für 2025 aktualisiert wurde (Beleg oder Handeingabe) – bleibt; alle übrigen Jahreswerte kommen neu aus der Vorjahres-Anlage
          const fresh = YEARLY.filter((k) => t.data[k] !== undefined && t.data[k] !== '' && Array.isArray(t.stale) && !t.stale.includes(k));
          YEARLY.forEach((k) => { if (!fresh.includes(k)) delete t.data[k]; }); Object.keys(data).forEach((k) => { if (!fresh.includes(k)) t.data[k] = data[k]; });
          t.r = READER; t.stale = YEARLY.filter((k) => !fresh.includes(k) && t.data[k] !== undefined); if (!t.tplYear) t.tplYear = res.year || t.prevYear || 'Vorjahr'; if (!S.docs.some((d) => d.id === t.docId)) t.docId = doc.id; if (x.shareA !== undefined) t.shareA = x.shareA;
          vefaRule(t); if (hardStale(t).length) { if (!t.prevYear) { t.prevYear = t.tplYear; t.status = 'review'; } } else settleRental(t);
          return;
        }
      }
      if (x.type === 'rental' && x.patch && !prev) {      // Beleg ergänzt ein vorhandenes Mietobjekt
        const t = findRental(x.match);
        if (t && Object.keys(data).length && Object.keys(data).every((k) => !(t.stale || []).includes(k) && t.data[k] !== undefined && String(t.data[k]) === String(data[k])) && Object.keys(t.patches || {}).some((id) => id !== doc.id)) { doc.warnings.push('Mietobjekt: diese Angaben sind bereits erfasst – nicht doppelt übernommen.'); return; }      /* derselbe Wert aus einem anderen Beleg */
        if (t) { const old = {}; Object.keys(data).forEach((k) => { old[k] = t.data[k] === undefined ? null : t.data[k]; t.data[k] = data[k]; }); t.patches = t.patches || {}; t.patches[doc.id] = old; t.stale = (t.stale || []).filter((k) => !(k in data)); if (sx !== 'ok') t.status = 'review'; settleRental(t); return; }
      }
      /* Derselbe Jahresauszug liegt in einer zweiten Datei (z. B. noch einmal gescannt): Die Texterkennung liest nicht jedes Mal jedes Feld gleich.
         Gleicher Betrag bei derselben Kasse aus einem ANDEREN Beleg ist derselbe Vertrag, solange Beginn und Unterzeichner nicht widersprechen. */
      if (!prev && x.type === 'epargneLogement') { const tw = S.items.find((i) => sameEpargne(i, data, doc.id)); if (tw) { ['debut', 'souscripteur'].forEach((k) => { if (!tw.data[k] && data[k]) tw.data[k] = data[k]; }); if (tw.person === 'AB' && person !== 'AB' && !tw.edited) { tw.person = person; delete tw.shareA; }
        const od = S.docs.find((d) => d.id === tw.docId); doc.warnings.push(`Bausparvertrag ${eur2(E.num(data.montant))}: derselbe Auszug ist schon erfasst${od ? ' (aus „' + od.name + '“)' : ''} – nicht doppelt übernommen. Sind es zwei verschiedene Verträge mit gleichem Betrag, den zweiten im Schritt „Vorsorge“ von Hand ergänzen.`); return; } }
      const dup = S.items.find((i) => i.type === x.type && i.person === person && JSON.stringify(i.data) === JSON.stringify(data));
      if (dup) { if (!prev) doc.warnings.push(`${TYPES[x.type].label}: diese Angaben sind bereits erfasst – nicht doppelt übernommen.`); return; }
      if ((x.type === 'salary' || x.type === 'pension') && data.brut && S.items.some((i) => i.type === x.type && i.person === person && !i.prevYear && Math.abs(E.num(i.data?.brut) - E.num(data.brut)) < 1)) { doc.warnings.push(`${TYPES[x.type].label} mit ${data.brut} € brutto ist bereits erfasst – nicht doppelt übernommen.`); return; }
      if (prev && !PREV_TYPES.has(x.type)) return;
      if (prev && x.type === 'homeLoan') Object.keys(data).forEach((k) => { if (!HOME_FIXED.includes(k)) delete data[k]; });
      if (prev && (x.type === 'salary' || x.type === 'pension')) Object.keys(data).forEach((k) => { if (!['employer', 'lieu', 'fd', 'caisse'].includes(k)) delete data[k]; });
      if (!prev) {
        const isSP = x.type === 'salary' || x.type === 'pension';
        if (!x.target && x.type === 'prevoyance') { const tI = S.items.find((i) => i.prevYear && i.type === 'prevoyance' && i.person === person && ((data.debut && i.data && i.data.debut === data.debut) || (insKey(i.data && i.data.compagnie) === insKey(data.compagnie) && Math.abs(E.num(i.data && i.data.montant) - E.num(data.montant)) < 1.5))); if (tI) x.target = tI.id; }
        // Vorjahres-Vorlage, die denselben Vertrag als gewöhnliche Versicherung führte (gleicher Versicherer, gleiche Prämie): Die Bescheinigung nach Art. 111bis ersetzt sie
        if (!x.target && x.type === 'prevoyance' && data.src !== 'avis') S.items = S.items.filter((i) => !(i.prevYear && i.type === 'insurance' && insKey(i.data && i.data.compagnie) === insKey(data.compagnie) && Math.abs(E.num(i.data && i.data.prime) - E.num(data.montant)) < 1.5));
        if (!x.target && x.type === 'insurance') { const tI = S.items.find((i) => i.prevYear && i.type === 'insurance' && insKey(i.data && i.data.compagnie) === insKey(data.compagnie) && Math.abs(E.num(i.data && i.data.prime) - E.num(data.prime)) < 1.5); if (tI) x.target = tI.id; }
        if ((x.type === 'insurance' || x.type === 'prevoyance') && data.no && data.src !== 'avis') S.items = S.items.filter((i) => !((i.type === 'insurance' || i.type === 'prevoyance') && i.data && i.data.src === 'avis' && i.data.no === data.no));
        let tpl = (x.target && S.items.find((i) => i.prevYear && i.type === x.type && i.id === x.target)) || S.items.find((i) => i.prevYear && i.type === x.type && (sameContract(i.data, data) || (isSP && i.person === person))); let partial = false;
        // geprüfte Bescheinigung trifft auf einen unvollständigen Eintrag derselben Person (ohne Brutto, z. B. von einer älteren Programmversion): ersetzen statt daneben stellen
        if (!tpl && res._verified && isSP) { tpl = S.items.find((i) => i.type === x.type && i.person === person && !i.prevYear && !i.disabled && !(E.num(i.data?.brut) > 0)); partial = !!tpl; }
        if (tpl) {
          const back = partial ? legacyTpl(tpl) : { data: JSON.parse(JSON.stringify(tpl.data || {})), prevYear: tpl.prevYear, docId: tpl.docId };
          const base = partial ? (tpl.data && tpl.data.lieu ? { lieu: tpl.data.lieu } : {}) : Object.assign({}, tpl.data); if (base.employer === 'Arbeitgeber (Vorjahr)') delete base.employer;
          if (back) tpl.tpl = back; else delete tpl.tpl;
          tpl.data = Object.assign(base, data); tpl.prevYear = undefined; tpl.docId = doc.id; tpl.status = sx; tpl.r = READER; tpl.confidence = x.confidence; tpl.evidence = x.evidence ? String(x.evidence).slice(0, 200) : ''; delete tpl.edited; return;
        }
      }
      /* Mehrere Kredite bei derselben Bank mit gleicher Bezeichnung (z. B. Hauskredit und zwei Renovierungskredite) sind verschiedene Kredite: Solange beide Einträge noch die Restschuld des Vorjahres tragen, unterscheidet sie diese */
      const otherLoan = (i) => (x.type === 'homeLoan' || x.type === 'consumerLoan') && !!(i.prevYear || i.tplYear) && E.num(i.data && i.data.dette) > 0 && E.num(data.dette) > 0 && Math.abs(E.num(i.data.dette) - E.num(data.dette)) > 1;
      if (prev && S.items.some((i) => i.type === x.type && i.person === person && sameContract(i.data, data) && !otherLoan(i))) return;
      if (x.type === 'rental' && prev) { x._tplYear = res.year || 'Vorjahr'; x._stale = []; }
      if (x.type === 'childcare' && Array.isArray(data.factures) && !prev) { let host = S.items.find((i) => i.type === 'childcare' && !i.disabled && Array.isArray(i.data && i.data.factures)); if (!host) { host = { id: uid(), type: 'childcare', person: 'A', data: { prestataire: data.prestataire, factures: [] }, docId: doc.id, status: sx, r: READER, y2025: true }; S.items.push(host); } mergeCsa(host, data.factures, doc.id, sx === 'ok'); return; }
      if (x.type === 'rental' && prev) vefaRule({ type: 'rental', data });
      S.items.push({ id: uid(), tplYear: x._tplYear, stale: x._stale, type: x.type, person: (S.hh.regime === 'single' && !x.personFixed) ? 'A' : person, shareA: x.shareA ?? (person === 'AB' ? 50 : undefined), data, docId: doc.id, status: prev ? 'review' : sx, r: READER, prevYear: prev ? (res.year || 'Vorjahr') : undefined, confidence: x.confidence, evidence: x.evidence ? String(x.evidence).slice(0, 200) : '' });
    });
    try { mergeLoanTemplates(S); mergeInsuranceTemplates(S); mergeEpargneTemplates(S); } catch (e) { /* Vorlagen bleiben stehen */ }
    if (!prev) try { retireInsRefs(doc, res); } catch (e) { /* bleibt */ }
    // Beleg des laufenden Jahres im ersten Schritt abgelegt: dorthin einsortieren, wo seine Einträge stehen (dort ist er sichtbar und entfernbar)
    if (!prev && (!doc.step || doc.step === 'hh' || doc.step === 'prev')) { const it = S.items.find((i) => i.docId === doc.id || (i.patches && i.patches[doc.id]) || (i.data && Array.isArray(i.data.factures) && i.data.factures.some((f) => f.doc === doc.id))); const st = it && WSTEPS.find((x) => (x.types || []).includes(it.type)); if (st) doc.step = st.k; }
  }
  async function freeText() {
    const t = $('#freeText').value.trim(); if (!t || !CAP.sample) return;
    const doc = { id: uid(), name: 'Texteingabe: ' + t.slice(0, 40) + (t.length > 40 ? '…' : ''), added: new Date().toISOString(), status: 'liest …', step: wStep().k }; S.docs.push(doc); render();
    try { const res = await CAP.sample.json(extractionPrompt('Freitext des Nutzers', 'Der Nutzer beschreibt folgende Angaben selbst:\n' + t), { modelTier: 'default' }); applyExtraction(doc, res); doc.docType = 'Eigene Angaben'; }
    catch (e) { doc.status = 'Fehler'; doc.error = errText(e); }
    touch(); render();
  }
  async function aiReview() {
    const out = $('#aiReviewOut'); if (!CAP.sample) { out.textContent = 'KI ist in dieser Ansicht nicht verfügbar.'; return; }
    const r = computeAll();
    const anon = { regime: S.hh.regime, collective: S.hh.collective, kinder: S.children.map((c) => ({ alter: E.ageAt(c.naissance || E.birthFromMatricule(c.matricule), 2025, 1, 1), imHaushalt: c.household !== false })), positionen: S.items.filter((i) => !i.disabled).map((i) => ({ typ: TYPES[i.type]?.label, person: i.person, daten: Object.fromEntries(Object.entries(i.data || {}).filter(([k]) => !/matricule|souscripteur/.test(k))) })), ergebnis: Object.fromEntries(Object.entries(r.out).map(([k, v]) => [k, v.summary])) };
    out.innerHTML = '<p class="muted">Denke nach …</p>';
    try {
      const { text } = await CAP.sample(`Du bist Steuerberater in Luxemburg. Prüfe diese Einkommensteuererklärung 2025 (Vordruck 100) eines Haushalts auf vergessene Abzüge, Unstimmigkeiten und Risiken. Regeln 2025: Versicherungen+Konsumkreditzinsen 672 €/Person, Altersvorsorge 111bis 3.200 €/Person, Bausparen 672/1.344 €, Betriebsrente 1.200 €, Kinderbetreuung bis 5.400 €, Eigenheimzinsen gestaffelt 4.000/3.000/2.000 € je Haushaltsmitglied, Vermietung AfA 2 %, Fahrtkosten max. 2.574 €, PV ≤ 30 kWp steuerfrei. Antworte auf Deutsch, knapp, als Markdown-Liste mit höchstens 8 Punkten, jeweils mit geschätzter Steuerwirkung, wenn möglich. Keine Einleitung.\n\nDaten (JSON):\n${JSON.stringify(anon).slice(0, 60000)}`, { modelTier: 'default', onText: ({ text }) => { out.innerHTML = md(text); } });
      UI.review = text; out.innerHTML = md(text);
    } catch (e) { out.textContent = errText(e); }
  }
  function md(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n').map((l) => /^\s*[-*] /.test(l) ? `<li>${l.replace(/^\s*[-*] /, '')}</li>` : l.trim() ? `<p>${l}</p>` : '').join('').replace(/(<li>.*?<\/li>)+/g, (m) => `<ul>${m}</ul>`); }

  // ---------- Speichern (Datei) ----------
  async function saveBlob(name, blob) {
    if (CAP.downloads) { try { await CAP.downloads.save({ filename: name, data: blob }); return true; } catch (e) { return false; } }
    const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500); return true;
  }
  // ---------- KI über eigenen API-Schlüssel ----------
  const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  function tolerantJson(t) { try { return JSON.parse(t); } catch (e) { /* weiter */ } const m = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (m) { try { return JSON.parse(m[1]); } catch (e) { /* weiter */ } } const i = t.search(/[[{]/), j = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']')); if (i >= 0 && j > i) { try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { /* */ } } const err = { code: 'invalid_json', message: 'Keine JSON-Antwort', text: t }; throw err; }
  function apiProvider(key, model) {
    const call = async (input, opts) => {
      opts = opts || {}; const content = [];
      if (opts.pdf) content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await b64(opts.pdf) } });
      for (const im of [].concat(opts.images || [])) content.push({ type: 'image', source: { type: 'base64', media_type: im.type && /image\/(jpeg|png|webp|gif)/.test(im.type) ? im.type : 'image/jpeg', data: await b64(im) } });
      content.push({ type: 'text', text: typeof input === 'string' ? input : input.map((m) => m.content).join('\n\n') });
      let r;
      try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model, max_tokens: 8000, messages: [{ role: 'user', content }] }) }); }
      catch (e) { const er = { code: 'upstream_error', message: 'Keine Verbindung zur Anthropic-API (Internet/Firewall?).' }; throw er; }
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const er = { code: r.status === 401 ? 'auth' : r.status === 429 ? 'rate_limited' : 'upstream_error', message: (j.error && j.error.message) || ('HTTP ' + r.status) }; throw er; }
      const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
      if (opts.onText) try { opts.onText({ text, delta: text }); } catch (e) { /* */ }
      return { text, truncated: j.stop_reason === 'max_tokens' };
    };
    call.json = async (input, opts) => tolerantJson((await call(input, opts)).text);
    call.limits = async () => ({ maxPromptBytes: 900000, images: { maxCount: 8, maxInputBytes: 5e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } });
    call.pdfNative = true; call.provider = 'api';
    return call;
  }
  function setupApi() {
    if (CAP.native) return; let k = '', m = 'claude-sonnet-5-5';
    try { k = localStorage.getItem('lux-steuer-apikey') || ''; m = localStorage.getItem('lux-steuer-model') || m; } catch (e) { /* */ }
    if (k) { CAP.sample = apiProvider(k, m); CAP.limits = { images: { maxCount: 8, maxInputBytes: 5e6, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] } }; }
    else { CAP.sample = null; CAP.limits = null; }
  }
  async function testApi() { const out = $('#keyTest'); if (!CAP.sample) { out.textContent = 'Kein Schlüssel gespeichert.'; return; } out.textContent = 'Teste …'; try { const { text } = await CAP.sample('Antworte nur mit: OK'); out.textContent = 'Verbindung funktioniert: ' + text.slice(0, 40); } catch (e) { out.textContent = 'Fehler: ' + (e.message || e.code); } }
  function aiMode() { return CAP.native ? 'claude' : CAP.sample ? 'api' : 'offline'; }

  // ---------- Erkennung ohne KI: Text/OCR + Regeln ----------
  const NUMRE = /-?\d{1,3}(?:[.\u00a0 ']\d{3})*,\d{2}|-?\d+,\d{2}|-?\d{1,3}(?:,\d{3})*\.\d{2}|-?\d+\.\d{2}/g;
  const toNum = (s) => { let t = String(s).replace(/[\u00a0 ']/g, ''); if (/,\d{2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); return Math.round(parseFloat(t) * 100) / 100; };
  function findAmount(text, labels) {
    const lines = text.split(/\n/);
    for (const re of labels) for (let i = 0; i < lines.length; i++) { if (!re.test(lines[i])) continue; const after = (lines[i].split(re).slice(1).join(' ') + ' ' + (lines[i + 1] || '')).replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, ' '); const m = after.match(NUMRE); if (m) return toNum(m[0]); }
    return undefined;
  }
  const INSURERS = ['Foyer', 'Lalux', 'La Luxembourgeoise', 'AXA', 'Baloise', 'Bâloise', 'Allianz', 'DKV', 'Cardif', 'Swiss Life', 'Generali', 'CMCM', 'Le Foyer', 'Mapfre', 'Zurich'];
  const BANKS = ['BHW', 'Spuerkeess', 'BCEE', 'BGL', 'BNP Paribas', 'BIL', 'ING', 'Raiffeisen', 'POST', 'Banque de Luxembourg', 'Société Générale', 'Wüstenrot', 'Bausparkasse Schwäbisch Hall', 'Degroof', 'Lombard', 'finanzen.net', 'Finanzen invest', 'Trade Republic', 'Scalable', 'DEGIRO', 'Interactive Brokers', 'Keytrade'];
  const findName = (text, list) => list.find((n) => new RegExp('(^|[^A-Za-z0-9])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z0-9]|$)', 'i').test(text)) || '';
  function guessType(text, hint) {
    if (hint && hint !== 'any') return hint; const t = text.toLowerCase();
    if (/certificat de r[ée]mun[ée]ration|lohnbescheinigung|salaire brut|r[ée]mun[ée]ration brute|retenue d.imp[oô]t sur traitements/.test(t)) return 'salary';
    if (/pension|rente|caisse nationale d.assurance pension/.test(t) && /brut/.test(t)) return 'pension';
    if (/pr[ée]voyance.vieillesse|111bis/.test(t)) return 'prevoyance';
    if (/[ée]pargne.logement|bauspar/.test(t)) return 'epargneLogement';
    if (/maison relais|cr[èe]che|foyer de jour|ch[èe]que.service|assistant parental/.test(t)) return 'childcare';
    if (/dividend|retenue [àa] la source|quellensteuer|withholding/.test(t)) return 'capital';
    if (/int[ée]r[êe]ts|zinsen|pr[êe]t|darlehen|kredit/.test(t)) return /hypoth|logement|habitation|immobilier|wohn/.test(t) ? 'homeLoan' : 'consumerLoan';
    if (/prime|assurance|versicherung|police/.test(t)) return 'insurance';
    if (/don |spende|libéralit/.test(t)) return 'don';
    if (/loyer|g[ée]rance|d[ée]compte locataire|mieteinnahmen/.test(t)) return 'rental';
    return 'note';
  }
  function heuristic(text, hint, name) {
    const type = guessType(text, hint); const d = {}; const items = [];
    if (type === 'salary') { d.employer = (text.split('\n').find((l) => /s\.?a\.?r?\.?l?\.?|s\.a\.|sa$|gmbh|administration|état/i.test(l)) || '').trim().slice(0, 60); d.brut = findAmount(text, [/sous[- ]?total|zwischensumme/i, /r[ée]mun[ée]rations?\s+brutes?|salaires?\s+bruts?|brut\s+total|total\s+brut|bruttolohn|bruttoarbeitslohn|bruttobez[üu]ge|traitement brut|gross\s+(salary|pay|remuneration)/i]); d.cotis = findAmount(text, [/cotisations\s+sociales\s+d[ée]ductibles/i, /cotisations?\s+sociales|retenues?\s+sociales|sozialversicherung|sozialbeitr[äa]ge|social\s+security/i]); d.rts = findAmount(text, [/imp[oô]t\s+retenu|einbehaltene\s+lohnsteuer/i, /retenue\s+d.imp[oô]t|lohnsteuer|tax\s+withheld|withholding\s+tax|\bRTS\b/i]); d.cis = findAmount(text, [/\bCIS\b|cr[ée]dit d.imp[oô]t salari/i]); d.co2 = findAmount(text, [/CI[- ]?CO2/i]); d.cissm = findAmount(text, [/CISSM/i]); d.fd = findAmount(text, [/frais de d[ée]placement|\bFD\b/i]); }
    else if (type === 'pension') { d.brut = findAmount(text, [/pension brute|montant brut|brut/i]); d.rts = findAmount(text, [/retenue d.imp[oô]t|imp[oô]t retenu/i]); d.cotis = findAmount(text, [/cotisations/i]); }
    else if (type === 'homeLoan' || type === 'consumerLoan') { const k = type === 'homeLoan' ? 'banque' : 'creancier'; d[k] = findName(text, BANKS); d.interets = findAmount(text, [/int[ée]r[êe]ts\s+(d[ée]biteurs|pay[ée]s|factur[ée]s|d[ée]bit)|total des int[ée]r[êe]ts|int[ée]r[êe]ts|zinsen/i]); d.dette = findAmount(text, [/solde\s+(au|restant)|capital\s+restant|encours|restschuld|solde/i]); }
    else if (type === 'insurance') { d.compagnie = findName(text, INSURERS); d.prime = findAmount(text, [/prime\s+(annuelle|totale|pay[ée]e)|montant\s+(de la prime|pay[ée])|prime|beitrag|prämie/i]); d.risque = /vie|d[ée]c[èe]s|leben/i.test(text) ? 'Leben' : /solde restant/i.test(text) ? 'Restschuld' : /accident|unfall/i.test(text) ? 'Unfall' : /responsabilit|haftpflicht|\bRC\b/i.test(text) ? 'Haftpflicht' : /sant[ée]|maladie|kranken|hospitali/i.test(text) ? 'Krankheit' : ''; }
    else if (type === 'prevoyance') { d.compagnie = findName(text, INSURERS.concat(BANKS)); d.montant = findAmount(text, [/primes?\s+vers[ée]es|montant\s+vers[ée]|cotisations?|prime/i]); }
    else if (type === 'epargneLogement') { d.caisse = findName(text, BANKS); d.montant = findAmount(text, [/versements?|cotisations?|beitr[äa]ge|epargne/i]); }
    else if (type === 'childcare') { d.prestataire = (text.match(/maison relais[^\n]{0,40}|cr[èe]che[^\n]{0,40}/i) || [''])[0].trim(); d.annuel = findAmount(text, [/total\s+(pay[ée]|annuel|factur)|participation\s+parentale|montant\s+total|total/i]); d.mois = 12; }
    else if (type === 'capital') { d.broker = findName(text, BANKS); d.kind = 'dtt_div'; d.gross = findAmount(text, [/dividendes?\s+bruts?|montant\s+brut|bruttoertr[äa]ge|gross/i]); d.whtForeign = findAmount(text, [/retenue\s+[àa]\s+la\s+source|quellensteuer|withholding/i]); }
    else if (type === 'don') { d.beneficiaire = (text.split('\n').find((l) => /asbl|fondation|caritas|croix|unicef|stiftung/i.test(l)) || '').trim().slice(0, 60); d.montant = findAmount(text, [/montant|don|spende|betrag/i]); }
    else if (type === 'rental') { d.loyers = findAmount(text, [/loyers?\s+(per[çc]us|encaiss)|total\s+loyers|mieteinnahmen|loyer/i]); d.gerance = findAmount(text, [/honoraires|frais de g[ée]rance|g[ée]rance/i]); }
    else if (type === 'avance') { d.montant = findAmount(text, [/avance|vorauszahlung|montant/i]); }
    else if (type === 'liberal') { d.recettes = findAmount(text, [/honoraires?|montant\s+total|total|betrag/i]); }
    Object.keys(d).forEach((k) => (d[k] === undefined || d[k] === '' || (typeof d[k] === 'number' && isNaN(d[k]))) && delete d[k]);
    const amounts = Object.keys(d).filter((k) => typeof d[k] === 'number').length;
    if (TYPES[type] && type !== 'note' && amounts) items.push({ type, person: 'A', data: d, confidence: 0.4, evidence: 'Automatisch ohne KI erkannt (Textsuche) – bitte genau prüfen' });
    const ym = text.match(/\b(202[3-6])\b/);
    return { docType: (TYPES[type] || TYPES.note).label + ' (ohne KI erkannt)', issuer: '', year: ym ? +ym[1] : 2025, summary: amounts ? `${amounts} Beträge über Textsuche gefunden. Fehlendes über „Text anzeigen & zuweisen“ ergänzen.` : 'Keine Beträge automatisch gefunden – bitte über „Text anzeigen & zuweisen“ übernehmen.', household: {}, items, warnings: [] };
  }
  // Bild für die Texterkennung vorbereiten: Graustufen, Kontrast strecken (helle Feldhintergründe und Schatten werden weiß), kleine Bilder vergrößern
  async function prepForOcr(blob) {
    try {
      const bmp = await createImageBitmap(blob); const m = Math.max(bmp.width, bmp.height); const sc = m > 3200 ? 3200 / m : m < 1800 ? Math.min(2, 1800 / m) : 1;
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, c.width, c.height);
      const im = g.getImageData(0, 0, c.width, c.height); const p = im.data; const hist = new Uint32Array(256); const n = p.length / 4;
      const sat = new Uint8Array(n);      // kräftig farbige Pixel (Farbbalken) – graue Raster und Schattierungen zählen nicht dazu
      for (let i = 0, j = 0; i < p.length; i += 4, j++) { const r = p[i], gg = p[i + 1], bb = p[i + 2]; const mx = r > gg ? (r > bb ? r : bb) : (gg > bb ? gg : bb), mn = r < gg ? (r < bb ? r : bb) : (gg < bb ? gg : bb); if (mx - mn > 80) sat[j] = 1; const l = (r * 77 + gg * 150 + bb * 29) >> 8; p[i] = l; hist[l]++; }
      let acc = 0, fg = 0, bg = 255; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * 0.02) { fg = v; break; } } acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= n * 0.30) { bg = v; break; } }
      const lo = fg + (bg - fg) * 0.30, hi = bg - (bg - fg) * 0.18, k = 255 / Math.max(1, hi - lo);
      const Wd = c.width, Ht = c.height; const gray = new Uint8Array(n);
      for (let i = 0, j = 0; i < p.length; i += 4, j++) gray[j] = Math.max(0, Math.min(255, (p[i] - lo) * k));
      // Helle Schrift auf dunklem oder farbigem Balken (Summenzeilen in Rechnungen): gefüllte Rechtecke umkehren – sonst hält die Linienentfernung den Balken für eine Linie und die Schrift darin geht verloren.
      // Als Balken zählt nur eine zusammenhängende, fast lückenlos farbige oder schwarze Fläche (mindestens 12 Blöcke breit, 2 hoch); fette Überschriften haben Lücken zwischen den Buchstaben und bleiben unberührt.
      { const B = Math.max(8, Math.round(Math.min(Wd, Ht) / 200)), bw = Math.ceil(Wd / B), bh = Math.ceil(Ht / B); const cnt = new Uint16Array(bw * bh);
        for (let y = 0; y < Ht; y++) { const o = y * Wd, by = ((y / B) | 0) * bw; for (let x = 0; x < Wd; x++) if (sat[o + x] || gray[o + x] < 60) cnt[by + ((x / B) | 0)]++; }
        const dark = new Uint8Array(bw * bh); for (let i = 0; i < cnt.length; i++) if (cnt[i] >= B * B * 0.5) dark[i] = 1; const seen = new Uint8Array(bw * bh); const stack = [];
        for (let i0 = 0; i0 < dark.length; i0++) { if (!dark[i0] || seen[i0]) continue; let x0 = bw, x1 = -1, y0 = bh, y1 = -1, num = 0, sum = 0; stack.push(i0); seen[i0] = 1;
          while (stack.length) { const i = stack.pop(); const bx = i % bw, by = (i / bw) | 0; num++; sum += cnt[i]; if (bx < x0) x0 = bx; if (bx > x1) x1 = bx; if (by < y0) y0 = by; if (by > y1) y1 = by;
            if (bx > 0 && dark[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack.push(i - 1); } if (bx < bw - 1 && dark[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack.push(i + 1); } if (by > 0 && dark[i - bw] && !seen[i - bw]) { seen[i - bw] = 1; stack.push(i - bw); } if (by < bh - 1 && dark[i + bw] && !seen[i + bw]) { seen[i + bw] = 1; stack.push(i + bw); } }
          const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 12 || h < 2 || num < w * h * 0.7 || sum < num * B * B * 0.6) continue;
          const px0 = x0 * B, px1 = Math.min(Wd, (x1 + 1) * B), py0 = y0 * B, py1 = Math.min(Ht, (y1 + 1) * B); for (let y = py0; y < py1; y++) { const o = y * Wd; for (let x = px0; x < px1; x++) gray[o + x] = 255 - gray[o + x]; } } }
      // Tabellen- und Kästchenlinien entfernen: lange dunkle Läufe waagerecht/senkrecht sind keine Schrift – ohne sie findet die Texterkennung die Beträge in den Kästchen
      const LEN = Math.max(40, Math.round(Math.min(Wd, Ht) * 0.03)), DARK = 150; const kill = new Uint8Array(n);
      for (let y = 0; y < Ht; y++) { let run = 0; const o = y * Wd; for (let x = 0; x <= Wd; x++) { if (x < Wd && gray[o + x] < DARK) run++; else { if (run >= LEN) for (let q = x - run; q < x; q++) kill[o + q] = 1; run = 0; } } }
      for (let x = 0; x < Wd; x++) { let run = 0; for (let y = 0; y <= Ht; y++) { if (y < Ht && gray[y * Wd + x] < DARK) run++; else { if (run >= LEN) for (let q = y - run; q < y; q++) kill[q * Wd + x] = 1; run = 0; } } }
      for (let j = 0, i = 0; j < n; j++, i += 4) { const v = kill[j] ? 255 : gray[j]; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
      g.putImageData(im, 0, 0); return await new Promise((res) => c.toBlob(res, 'image/png'));
    } catch (e) { return blob; }
  }
  async function rotateBlob(blob, deg) {
    const bmp = await createImageBitmap(blob); const q = deg % 180 !== 0; const c = document.createElement('canvas'); c.width = q ? bmp.height : bmp.width; c.height = q ? bmp.width : bmp.height;
    const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2); return new Promise((res) => c.toBlob(res, 'image/png'));
  }
  let ocrWorker = null, ocrQueue = Promise.resolve();
  const showStatus = (dd, t) => { if (!dd) return; dd.status = t; const el = document.querySelector(`[data-docstatus="${dd.id}"]`); if (el) el.textContent = t; };
  // Texterkennung immer nacheinander (ein gemeinsamer Worker); die Fortschrittsanzeige gehört stets zum gerade gelesenen Beleg
  function ocrBlob(blob, doc) { const run = ocrQueue.then(() => ocrNow(blob, doc)); ocrQueue = run.catch(() => {}); return run; }
  async function ocrNow(blob, doc) {
    if (!window.Tesseract) { await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; s.onload = res; s.onerror = () => rej(new Error('Texterkennung (OCR) konnte nicht geladen werden – Internetverbindung prüfen.')); document.head.appendChild(s); }); }
    const show = (t) => showStatus(doc, t);
    if (!ocrWorker) {
      show('OCR lädt …');
      const wk = await window.Tesseract.createWorker('fra+deu+eng', 1, { logger: (m) => { const cur = ocrWorker && ocrWorker._doc; if (m.status === 'recognizing text' && cur) showStatus(cur, 'OCR ' + Math.round((m.progress || 0) * 100) + ' %'); } });
      await wk.setParameters({ tessedit_pageseg_mode: '11', preserve_interword_spaces: '1' });      // 11 = verstreuter Text: findet auch Beträge in Tabellen und Kästchen
      ocrWorker = wk;
    }
    let best;
    try {
      ocrWorker._doc = doc; show('OCR 0 %'); const img = await prepForOcr(blob);
      // Güte = Zahl sicher erkannter Wörter/Beträge. Ist sie schlecht, steht der Scan vermutlich auf dem Kopf oder quer: gedreht noch einmal versuchen und das beste Ergebnis nehmen
      const recog = async (b) => { const r = await ocrWorker.recognize(b); const dd = r.data || {}; return { d: dd, good: (dd.words || []).filter((w) => w && w.confidence > 60 && /[A-Za-zÀ-ÿ]{3,}|\d[.,]\d\d/.test(w.text || '')).length }; };
      best = await recog(img);
      if (best.good < 25) { for (const deg of [180, 90, 270]) { const alt = await recog(await rotateBlob(img, deg)); if (alt.good > best.good * 1.5 + 5) best = alt; if (best.good >= 25) break; } }
    } finally { if (ocrWorker) ocrWorker._doc = null; }
    const d = best.d; let W = 0, H = 0;
    // Wörter mit Lage (y nach oben wachsend, wie im PDF) – damit lassen sich Beschriftung und Betrag derselben Zeile zuordnen
    const words = (d.words || []).filter((w) => w && w.text && w.bbox && w.confidence > 25).map((w) => { W = Math.max(W, w.bbox.x1); H = Math.max(H, w.bbox.y1); return { s: w.text, x: w.bbox.x0, y: -w.bbox.y1, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0 }; });
    // lesbarer Text in Zeilen (für „Text anzeigen & zuweisen“)
    const rows = []; words.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((w) => { const r0 = rows[rows.length - 1]; if (r0 && Math.abs(r0.y - w.y) <= Math.max(6, w.h * 0.5)) r0.w.push(w); else rows.push({ y: w.y, w: [w] }); });
    const text = rows.length ? rows.map((r0) => r0.w.sort((a, b) => a.x - b.x).map((w) => w.s).join(' ')).join('\n') : (d.text || '');
    return { text, page: words.length ? { w: W, h: H, items: words } : null };
  }
  async function offlineExtract(file, doc, hint) {
    let text = '';
    const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
    const ocrPages = [], pageTexts = [];
    if (isPdf) { const r = await pdfToInputs(file, 3); text = r.text; doc.pages = r.pages; if (text.replace(/\s|-+|Seite \d+/g, '').length < 80) { text = ''; const big = await pdfToInputs(file, 12, 2800); let pn = 0; for (const im of big.imgs) { pn++; const o = await ocrBlob(im, doc); pageTexts.push(o.text || ''); text += `\n--- Seite ${pn} ---\n` + o.text + '\n'; if (o.page) ocrPages.push(o.page); } doc.ocr = true; } }
    else if (/^image\//.test(file.type) || /\.(jpe?g|png|webp|gif)$/i.test(file.name)) { const o = await ocrBlob(file.size < 12e6 ? file : await imageToBlob(file), doc); text = o.text; if (o.page) ocrPages.push(o.page); doc.ocr = true; }
    else if (/text|csv/.test(file.type) || /\.(txt|csv)$/i.test(file.name)) text = await file.text();
    else throw new Error('Dateityp nicht unterstützt.');
    doc.text = text.slice(0, 30000); OCRMODE = !!doc.ocr;
    { const dl = readDividendList(text); if (dl) return dl; }
    { const pw = readPagewise(pageTexts); if (pw) return pw; }
    if (window.Cert160) { const c = (ocrPages.length && window.Cert160.parse(ocrPages)) || window.Cert160.parseLines(text); if (c) return certToResult(c, text); }
    { const j = readJetons(text) || readLoanCert(text) || readImpotFoncier(text) || readEpargne(text) || readOwnerStatement(text) || readCrgDossier(text) || readRentSummary(text) || readCreditAttest(text) || readPremiumNotice(text) || readInsurance(text) || readCsaInvoice(text); if (j) return j; }
    { const h = heuristic(text, hint, file.name); if (h) h._heur = true; return h; }
  }
  // ---------- Text anzeigen & zuweisen ----------
  const ASSIGN = [['salary', 'brut'], ['salary', 'cotis'], ['salary', 'rts'], ['salary', 'cis'], ['salary', 'co2'], ['salary', 'cissm'], ['salary', 'fd'], ['pension', 'brut'], ['pension', 'rts'], ['homeLoan', 'interets'], ['homeLoan', 'dette'], ['consumerLoan', 'interets'], ['consumerLoan', 'dette'], ['insurance', 'prime'], ['prevoyance', 'montant'], ['epargneLogement', 'montant'], ['regCompl', 'montant'], ['rental', 'loyers'], ['rental', 'garages'], ['rental', 'gerance'], ['rental', 'impotFoncier'], ['rental', 'fraisDTotal'], ['rental', 'interets'], ['rental', 'prix'], ['capital', 'gross'], ['capital', 'whtForeign'], ['capital', 'whtLux'], ['childcare', 'annuel'], ['don', 'montant'], ['extraCharge', 'montant'], ['liberal', 'recettes'], ['liberal', 'depenses'], ['jetons', 'brut'], ['jetons', 'frais'], ['avance', 'montant'], ['speculation', 'gain']];
  function vAssign() {
    const a = UI.assign; const doc = S.docs.find((d) => d.id === a.doc); if (!doc) { UI.assign = null; return vStep(computeAll()); }
    const parts = esc(doc.text || '').split(/(-?\d{1,3}(?:[.\u00a0 ']\d{3})*,\d{2}|-?\d+,\d{2}|-?\d{1,3}(?:,\d{3})*\.\d{2}|-?\d+\.\d{2})/g);
    const html = parts.map((p, i) => i % 2 ? `<button class="numchip ${a.val === p ? 'on' : ''}" data-num="${p}">${p}</button>` : p).join('');
    const st = wStep(); const pref = ASSIGN.filter(([t]) => (st.types || []).includes(t)).concat(ASSIGN.filter(([t]) => !(st.types || []).includes(t)));
    const tsel = pref.map(([t, f]) => { const lab = TYPES[t].fields.find((x) => x[0] === f)?.[1] || f; return `<option value="${t}|${f}">${TYPES[t].label}: ${lab}</option>`; }).join('');
    const psel = S.hh.regime === 'single' ? '' : `<select id="asPers"><option value="A">${esc(nameOf('A'))}</option><option value="B">${esc(nameOf('B'))}</option><option value="AB">Gemeinsam</option></select>`;
    return `<div class="assign"><div class="assign-h"><b>Text: ${esc(doc.name)}</b><button class="btn sm" id="closeAssign">Fertig – zurück zum Schritt</button></div><p class="hint">1. Betrag im Text anklicken · 2. Ziel wählen · 3. „Übernehmen“. Die Position wird mit diesem Dokument verknüpft.</p>
      <div class="assign-bar"><span class="pill">${a.val ? esc(a.val) + ' €' : 'kein Betrag gewählt'}</span><select id="asTarget">${tsel}</select>${psel}<button class="btn sm primary" id="doAssign" ${a.val ? '' : 'disabled'}>Übernehmen</button></div><pre class="doctext">${html}</pre></div>`;
  }
  function doAssign() {
    const a = UI.assign; if (!a || !a.val) return; const [t, f] = $('#asTarget').value.split('|'); const p = $('#asPers') ? $('#asPers').value : 'A';
    let it = S.items.find((i) => i.docId === a.doc && i.type === t && i.person === p && !i.data?.[f]);
    if (!it) { it = { id: uid(), type: t, person: p, shareA: p === 'AB' ? 50 : undefined, data: t === 'capital' ? { kind: 'dtt_div' } : t === 'childcare' ? { mois: 12 } : t === 'rental' ? { mois: 12, quotePart: 100 } : {}, docId: a.doc, status: 'review' }; S.items.push(it); }
    it.data[f] = toNum(a.val); a.val = null; touch(); render();
  }

  // ================= Geführter Assistent =================
  const WSTEPS = [
    { k: 'upload', t: 'Alles hochladen', s: 'Upload', pages: [1] },
    { k: 'hh', t: 'Start: Vorjahr, Personen & Familie', s: 'Start', pages: [1, 2, 3],
      need: ['Nationale Matrikelnummer (13 Ziffern) von dir, deinem Partner und den Kindern – steht auf der CNS-Karte', 'Aktennummer der Steuerverwaltung (falls vorhanden, steht auf dem letzten Bescheid)', 'Datum der Heirat bzw. Partnerschaftserklärung'], when: 'Direkt jetzt' },
    { k: 'salary', t: 'Lohn- und Rentenbescheinigungen 2025', s: 'Lohn', types: ['salary', 'pension'], hint: 'salary', pages: [7, 8, 16, 19],
      need: ['Certificat de rémunération 2025 von jedem Arbeitgeber – für dich und deinen Partner', 'Staatsbeamte: Bescheinigung des CGPO', 'Rentner: Rentenbescheinigung der Pensionskasse'], when: 'Bis Ende Februar 2026 vom Arbeitgeber (Post oder Lohnportal)', req: true },
    { k: 'self', t: 'Nebentätigkeit & Sitzungsgelder', s: 'Neben\u00adjob', opt: true, types: ['liberal', 'jetons', 'commercial'], hint: 'liberal', pages: [5, 6], q: 'Hattest du 2025 Einnahmen aus selbständiger Tätigkeit – z. B. Lehraufträge, Honorare, Vorträge, Sitzungsgelder (Gemeinderat, Kommissionen) oder ein Gewerbe?',
      need: ['Bescheinigung über Sitzungsgelder (jetons de présence) der Gemeinde oder Kammer', 'Summe der Honorare/Einnahmen 2025 (Rechnungen oder Kontoauszüge)', 'Betriebsausgaben 2025 (Material, Software, Fahrtkosten …)', 'Beiträge zur Sozialversicherung als Selbständiger (CCSS)'], when: 'Nach Jahresende – aus deinen eigenen Unterlagen' },
    { k: 'rent', t: 'Vermietete Immobilien', s: 'Vermie\u00adtung', opt: true, types: ['rental'], hint: 'rental', pages: [10], annex: true, q: 'Vermietest du eine Wohnung, ein Haus, einen Stellplatz oder eine Garage?',
      need: ['Kaufurkunde (einmalig: Kaufpreis, Notarkosten, Grundstücksanteil → Abschreibung)', 'Jahresabrechnung der Verwaltung 2025 (Mieten, Verwaltungskosten, nicht umgelegte Nebenkosten)', 'Zinsbescheinigung des Kredits für das Mietobjekt', 'Grundsteuer- und Reparaturrechnungen'], when: 'Verwalterabrechnung meist März–Mai 2026' },
    { k: 'home', t: 'Kredit für dein Eigenheim', s: 'Eigenheim', opt: true, types: ['homeLoan'], hint: 'homeLoan', pages: [10], q: 'Wohnst du in deinem eigenen Haus/deiner eigenen Wohnung und zahlst dafür einen Kredit ab?',
      need: ['Zinsbescheinigung 2025 der Bank (gezahlte Zinsen und Restschuld am 31.12.2025)', 'Jahr, ab dem ihr die Wohnung bewohnen konntet (bestimmt den Höchstbetrag)'], when: 'Januar–Februar 2026 (Postfach/Online-Banking)' },
    { k: 'cap', t: 'Kapitalerträge', s: 'Kapital', opt: true, types: ['capital', 'speculation'], hint: 'capital', pages: [9, 11, 19], q: 'Hast du 2025 Dividenden, Fondsausschüttungen oder Zinsen erhalten (Zinsen mit 20 % Abgeltung zählen nicht)?',
      need: ['Jahressteuerbescheinigung bzw. Erträgnisaufstellung 2025 deines Brokers/deiner Bank', 'Liste der Verkäufe mit Haltedauer unter 6 Monaten (falls vorhanden)'], when: 'Februar–März 2026' },
    { k: 'ins', t: 'Versicherungen & Konsumkredite', s: 'Versiche\u00adrung', opt: true, types: ['insurance', 'consumerLoan'], hint: 'insurance', pages: [14], q: 'Hast du Lebens-, Restschuld-, Unfall-, Haftpflicht- oder Zusatzkrankenversicherungen oder einen Konsumkredit (Auto, PV-Anlage …)?',
      need: ['Steuerbescheinigungen (attestation fiscale) der Versicherer 2025', 'Kfz: nur der Haftpflichtanteil (steht meist auf der Bescheinigung)', 'Zinsbescheinigung für Konsumkredite'], when: 'Januar–März 2026; Hausrat, Feuer und Kasko sind nicht abziehbar' },
    { k: 'vors', t: 'Altersvorsorge, Bausparen & Spenden', s: 'Vorsorge', opt: true, types: ['prevoyance', 'epargneLogement', 'regCompl', 'volontaire', 'don'], hint: 'prevoyance', pages: [15, 16], q: 'Zahlst du in einen Vorsorgevertrag (Art. 111bis), einen Bausparvertrag oder eine Betriebsrente ein – oder hast du gespendet?',
      need: ['Bescheinigung Vorsorgevertrag 111bis (bis 3.200 € je Person abziehbar)', 'Bescheinigung der Bausparkasse', 'Spendenquittungen anerkannter Organisationen (zusammen mindestens 120 €)'], when: 'Januar–Februar 2026' },
    { k: 'kids', t: 'Kinderbetreuung & besondere Belastungen', s: 'Kinder', opt: true, types: ['childcare', 'extraCharge', 'childOutside'], hint: 'childcare', pages: [17], q: 'Hattest du Kosten für Kinderbetreuung (Maison relais, Crèche, Tagesmutter), eine Haushaltshilfe, Unterhalt für Kinder außerhalb des Haushalts oder hohe Krankheitskosten?',
      need: ['Jahresaufstellung bzw. Rechnungen der Betreuung – dein Eigenanteil nach Chèque-Service-Accueil', 'Belege selbst getragener Krankheitskosten', 'Nachweis Unterhaltszahlungen'], when: 'Jederzeit sammeln' },
    { k: 'adv', t: 'Vorauszahlungen', s: 'Voraus\u00adzahlung', opt: true, types: ['avance', 'pertes'], hint: 'avance', pages: [19], q: 'Hast du 2025 Steuervorauszahlungen an die Steuerverwaltung geleistet?',
      need: ['Vorauszahlungsbescheid 2025', 'Zahlungsbelege (Kontoauszug)'], when: 'Falls vorhanden' },
    { k: 'check', t: 'Prüfen', s: 'Prüfen', pages: 'all' },
    { k: 'save', t: 'Speichern & abgeben', s: 'Abgeben', pages: [20] },
    { k: 'guichet', t: 'Bei MyGuichet einreichen', s: 'Ein\u00adreichen', pages: [20] }
  ];
  const STEP_ALIAS = { start: 'hh', prev: 'hh' };      // „Start“ und „Vorjahr“ sind im ersten Schritt aufgegangen
  const stepIndex = (k) => WSTEPS.findIndex((x) => x.k === (STEP_ALIAS[k] || k));
  function wStep() { const i = Math.max(0, Math.min(WSTEPS.length - 1, (S.wiz && S.wiz.step) || 0)); return WSTEPS[i]; }
  function stepItems(st) { return S.items.filter((i) => (st.types || []).includes(i.type)); }
  /* Eigenheim-Kredit erfasst, aber nirgends das Jahr, seit dem die Wohnung verfügbar ist: Der Höchstbetrag (2.000–4.000 € je Person, anfangs unbegrenzt) hängt daran */
  function homeYearMissing() { const hl = S.items.filter((i) => i.type === 'homeLoan' && !i.disabled && !isRef(i) && +E.num(i.data && i.data.interets) > 0); return hl.length > 0 && !S.items.some((i) => i.type === 'homeLoan' && !i.disabled && i.data && +i.data.annee > 1900); }
  /* Nur was wirklich fehlt oder unklar ist, hält einen Schritt auf: fehlender Betrag, zwei mögliche Lesarten, Kredit ohne Zweck oder Einzugsjahr, Wertpapier ohne Sitzstaat.
     Ein vollständig gelesener Betrag ohne Rechenprobe ist eine Annahme („Bitte kurz prüfen“), keine offene Frage. */
  function hardReview(i) {
    if (!i || i.status !== 'review') return false; const d = i.data || {}; const n = (k) => +E.num(d[k]) || 0;
    if (d.alt !== undefined && d.alt !== null && d.alt !== '') return true;
    if (i.type === 'capital') return !(n('gross') > 0) || !!d.noIsin || !!d.missGross;
    if (i.type === 'homeLoan') return !d.annee || !(n('interets') > 0);
    if (i.type === 'consumerLoan') return !(n('interets') > 0) || (!d.relation && S.docs.some((x) => x.id === i.docId && (x.warnings || []).some((w) => /Wof[üu]r ist dieser Kredit/.test(w))));
    if (i.type === 'salary' || i.type === 'pension') return !(n('brut') > 0);
    if (i.type === 'insurance') return !(n('prime') > 0); if (i.type === 'prevoyance' || i.type === 'epargneLogement' || i.type === 'regCompl' || i.type === 'don' || i.type === 'avance') return !(n('montant') > 0);
    if (i.type === 'rental') return true;
    return false;
  }
  function stepState(st) {
    const ans = S.wiz.ans[st.k];
    if (st.k === 'upload') return S.docs.some((d) => !d.attach) ? 'done' : 'todo';
    if (st.k === 'hh') return S.hh.A?.nom && S.hh.A?.matricule && S.hh.adresse?.cp ? 'done' : 'todo';
    if (st.k === 'check') return S.items.length && !openPoints().open.length ? 'done' : 'todo';
    if (st.k === 'save') return S.savedPdf ? 'done' : 'todo';
    if (st.k === 'guichet') return S.filed ? 'done' : 'todo';
    const its = stepItems(st).filter((i) => !i.disabled && (!isRef(i) || INCOME.has(i.type)));
    if (st.opt && ans === 'no' && !its.length) return 'skip';
    if (!its.length) return 'todo';
    if (its.some((i) => i.prevYear || hardReview(i))) return 'review';
    if (st.k === 'salary' && !its.some((i) => +E.num(i.data?.brut) > 0)) return 'review';
    if (its.some((i) => i.type === 'capital' && !(+E.num(i.data?.gross) > 0))) return 'review';
    if (st.k === 'home' && homeYearMissing()) return 'review';
    return 'done';
  }
  function stepper() {
    const cur = S.wiz.step;
    /* Die Schritte stehen oben über die ganze Breite, von links nach rechts; die Knöpfe bleiben links */
    const steps = `<div class="stepper">${WSTEPS.map((st, i) => { const s = stepState(st); return `<a href="#" data-jump="${i}" class="stp ${i === cur ? 'cur' : ''} ${s}" title="${esc(st.t)}"><span class="stp-n">${s === 'done' ? '✓' : s === 'skip' ? '–' : i + 1}</span><span class="stp-l">${esc(st.s)}</span></a>`; }).join('')}</div>`; const top = $('#steps'); if (top) top.innerHTML = steps;
    return `${top ? '' : steps}<button class="btn sm primary" data-upstep="any" title="Dateien auswählen – oder einfach ins Fenster ziehen">⬆ Belege hochladen</button> <button class="btn sm ghost gear" id="openSettings" title="Daten löschen oder sichern, Server, KI-Schlüssel">⚙ Daten &amp; Einstellungen</button>${(() => { if (!S.items.length && !S.docs.length) return ''; const op = openPoints(); const ci = WSTEPS.findIndex((x) => x.k === 'check'); return ` <a href="#" data-jump="${ci}" class="pill ${op.open.length ? 'warn' : 'good'} openchip" title="Liste anzeigen">${op.open.length ? 'Fehlt noch: ' + op.open.length : '✓ nichts Zwingendes offen'}${op.assume.length ? ' · ' + op.assume.length + ' Annahmen' : ''} – anzeigen</a>`; })()}`;
  }
  function wizGo(i, force) {
    i = Math.max(0, Math.min(WSTEPS.length - 1, i));
    const cur = wStep();
    if (!force && i > S.wiz.step && cur.req && stepState(cur) === 'todo') { UI.warnNext = cur.k; render(); return; }
    UI.warnNext = null; UI.assign = null; UI.settings = false; UI.viewer = null; UI.flash = null; S.wiz.step = i; touch(); render();
    const sd = $('#side'); if (sd) sd.scrollTop = 0;
  }
  function docCard(d) {
    const its = docItems(d.id);
    return `<div class="doc ${esc(d.status)}"><div class="doc-h"><b>${esc(d.docType ? d.docType + (d.issuer && !d.docType.includes(d.issuer) ? ' · ' + d.issuer : '') : d.name)}</b><span class="pill ${d.status === 'fertig' ? 'good' : d.status === 'Fehler' ? 'bad' : 'warn'}" data-docstatus="${d.id}">${esc(d.status)}</span></div>
      ${d.docType ? `<div class="doc-t">Datei: ${esc(d.name)}</div>` : ''}${d.error ? `<p class="bad">${esc(d.error)}</p>` : ''}
      ${docStale(d) ? '<p class="warnline"><b>Mit einer älteren Programmversion gelesen.</b> Datei noch einmal in dieses Fenster ziehen – der alte Stand wird ersetzt.</p>' : ''}${(d.warnings || []).map((w) => `<p class="warnline">${esc(w)}</p>`).join('')}
      ${its.length ? `<ul class="mini">${its.map((i) => { const si = WSTEPS.findIndex((s) => (s.types || []).includes(i.type)); const other = si >= 0 && si !== S.wiz.step; return `<li><span class="tag">${esc(TYPES[i.type]?.label || i.type)}</span> ${esc(nameOf(i.person))}: ${esc(itemHeadline(i))}${other ? ` <a href="#" data-jump="${si}" class="mini-link">→ Schritt ${si}</a>` : ''}</li>`; }).join('')}</ul>` : ''}
      <div class="doc-a">${d.text ? `<button class="btn sm primary" data-showtext="${d.id}">Text</button>` : ''}${d.status !== 'liest …' && !d.prev ? `<button class="btn sm" data-redo="${d.id}" title="${d.kept ? 'Die gespeicherte Datei noch einmal auslesen' : 'Datei erneut wählen und neu auslesen'}">Neu lesen</button>` : ''}<button class="btn sm ghost" data-deldoc="${d.id}">Entfernen</button></div></div>`;
  }
  function navFooter(st) {
    const i = S.wiz.step; const last = i === WSTEPS.length - 1; const s = stepState(st);
    const warn = UI.warnNext === st.k ? `<p class="warnline">Ohne ${st.k === 'salary' ? 'Lohn- oder Rentenbescheinigung' : 'diese Angaben'} wird die Berechnung falsch. Trotzdem weiter? <button class="btn sm" id="wNext" data-force="1">Ja, später nachreichen</button></p>` : '';
    const msg = s === 'review' ? '<span class="pill warn">Noch offen – siehe oben</span>' : s === 'done' ? '<span class="pill good">Schritt erledigt</span>' : s === 'skip' ? '<span class="pill">Übersprungen</span>' : '';
    return `${warn}<div class="wfoot">${i > 0 ? '<button class="btn" id="wPrev">← Zurück</button>' : '<span></span>'}${msg}${last ? '' : `<button class="btn primary" id="wNext">${i === 0 ? 'Los geht’s →' : 'Weiter →'}</button>`}</div>`;
  }
  function head(st) { const i = S.wiz.step; return `<div class="wnum">Schritt ${i + 1} von ${WSTEPS.length}</div><h1>${esc(st.t)}</h1>`; }
  /* Leiste über jedem Schritt, solange kein Ordner für Claude freigegeben ist (oder die Freigabe nach einem Neustart bestätigt werden muss) */
  function claudeBar() {
    const V = window.ServerSync; if (!V) return ''; const st = V.status();
    if (st.state === 'on' || (V.hasKey() && (st.state === 'connecting' || st.state === 'offline'))) return '';
    return `<div class="claudebar"><input type="password" id="srvKey" placeholder="Server-Schlüssel (APP_TOKEN aus Railway – nicht der KI-Schlüssel)" autocomplete="off" style="flex:1 1 200px"><button class="btn sm primary" id="srvConnect">Mit Server verbinden</button>${st.state === 'error' ? '<b style="color:#b3261e">' + esc(st.error) + (/stimmt nicht/.test(st.error) ? ' Richtig ist der Wert der Variable APP_TOKEN in Railway (Dienst „steuererklaerung“ → Variables). Ein Anthropic-Schlüssel gehört unter ⚙ Einstellungen.' : '') + '</b>' : ''}</div>`;
  }

  function needBox() { return ''; }
  const needShort = (st) => (st.need || []).map((n) => n.split(/ – | \(|: z\. B\./)[0].trim()).join(' · ');
  function uploadBox(st) {
    const mode = aiMode();
    return `<button class="drop" data-upstep="${st.hint || 'any'}" data-mode="${mode}"><b>Belege hierher ziehen</b>${st.need ? `<span>${esc(needShort(st))}</span>` : ''}</button>
      ${CAP.sample ? `<details class="textin"><summary>Oder Angaben als Text beschreiben</summary><textarea id="freeText" rows="3" placeholder="z. B. Lebensversicherung Foyer 1.240 € für Anna"></textarea><button class="btn sm" id="freeTextGo">Text auswerten</button></details>` : ''}`;
  }
  /* Schritt 1: alles auf einmal ablegen – das Programm erkennt jede Datei und sortiert sie in ihren Schritt */
  function vUploadAll() {
    const docs = S.docs.filter((d) => !d.attach); const busy = docs.filter((d) => /^(liest|OCR)/.test(d.status || '')).length; const keyOf = (d) => (d.prev ? 'hh' : STEP_ALIAS[d.step] || d.step);
    const groups = WSTEPS.map((x, i) => ({ x, i, ds: docs.filter((d) => keyOf(d) === x.k) })).filter((g) => g.ds.length && g.x.k !== 'upload'); const seen = new Set(groups.flatMap((g) => g.ds.map((d) => d.id))); const rest = docs.filter((d) => !seen.has(d.id));
    const li = (d) => `<li>${esc(d.name)} <small class="muted">${esc(/^(liest|OCR)/.test(d.status || '') ? d.status : d.prev ? 'Erklärung des Vorjahres' : d.docType || d.status || '')}</small>${d.unknown ? ' <span class="pill warn">nicht erkannt</span>' : d.error ? ' <span class="pill warn">Fehler</span>' : ''}</li>`;
    return `<button class="drop" data-upstep="any" data-mode="${aiMode()}"><b>Alle Belege hierher ziehen</b><span>Lohn, Zinsen, Versicherungen, Miete, Dividenden, Kinderbetreuung – und die Erklärung des Vorjahres (Vordruck 100, Anlage 190/210). Das Programm sortiert alles selbst in den passenden Schritt.</span></button>
      ${busy ? `<p class="hint">${busy} ${busy === 1 ? 'Datei wird' : 'Dateien werden'} gerade gelesen …</p>` : ''}
      ${docs.length ? `<h3>Hochgeladen <small class="muted">(${docs.length})</small></h3>${groups.map((g) => `<div class="upgrp"><a href="#" data-jump="${g.i}"><b>${esc(g.x.t)}</b></a> <small class="muted">Schritt ${g.i + 1}</small><ul class="mini">${g.ds.map(li).join('')}</ul></div>`).join('')}${rest.length ? `<div class="upgrp"><b>Noch nicht zugeordnet</b><ul class="mini">${rest.map(li).join('')}</ul></div>` : ''}` : '<p class="muted">Noch nichts hochgeladen. Du kannst diesen Schritt auch überspringen und die Belege in den einzelnen Schritten ablegen.</p><input type="file" id="importJson" accept=".json,application/json" hidden>'}`;      /* leerer Stand: Eine gesicherte Projektdatei (.json) lässt sich einfach ins Fenster ziehen oder unter „Daten & Einstellungen“ laden */
  }
  function vStep(r) {
    const st = wStep(); let h = `<section class="wstep">${head(st)}${flashBox()}`;
    const ownDocs = () => { const ds = S.docs.filter((d) => d.step === st.k && !d.prev); return ds.length ? `<h3>Hochgeladen</h3><div class="doclist">${ds.slice().reverse().map(docCard).join('')}</div>` : ''; };
    if (st.k === 'upload') { h += vUploadAll(); return h + `</section>` + navFooter(st); }
    if (st.opt && !S.wiz.ans[st.k] && !stepItems(st).length && !(st.k === 'prev' && S.docs.some((d) => d.prev))) {
      h += `<div class="question"><p>${esc(st.q)}</p><div class="btnrow"><button class="btn primary" data-ans="yes">Ja</button><button class="btn" data-ans="no">Nein, betrifft mich nicht</button></div></div>${regBox(st)}${needBox(st)}`;
      return h + `</section>` + navFooter(st);
    }
    if (st.opt && S.wiz.ans[st.k] === 'no' && !stepItems(st).length) {
      h += `<div class="question skip"><p>Betrifft dich nicht – dieser Schritt wird übersprungen.</p><button class="btn sm" data-ans="yes">Doch, betrifft mich</button></div>`;
      return h + `</section>` + navFooter(st);
    }
    if (st.k === 'hh') {
      const has = S.items.length || S.docs.length || S.hh.A?.nom; const pdocs = S.docs.filter((d) => d.prev);
      h += `<input type="file" id="importJson" accept=".json,application/json" hidden>
        <h3>1. Erklärung des Vorjahres <small class="muted">(empfohlen)</small></h3>
        <label class="drop prevzone" for="prevIn"><b>Erklärung 2024 hierher ziehen</b></label>
        ${pdocs.length ? `<div class="doclist">${pdocs.map(docCard).join('')}</div>` : ''}
        <h3>2. Personen & Familie</h3>${ownDocs()}${vHaushalt(r).replace(/<section><h1>Haushalt<\/h1>/, '<section>')}`;
      return h + `</section>` + navFooter(st);
    }
    if (st.k === 'check') {
      const op = openPoints();
      h += op.open.length ? `<div class="need warnbox openbox"><b>Fehlt noch / offen (${op.open.length})</b>${pointList(op.open, true)}</div>` : `<div class="need okbox"><b>✓ Es fehlt nichts Zwingendes</b><p>Alle Fragen sind beantwortet, alle Belege sind gelesen und zugeordnet.</p></div>`;
      if (op.assume.length) h += `<div class="need notebox"><b>Annahmen – bitte kurz prüfen (${op.assume.length})</b>${pointList(op.assume, true)}</div>`;
      const skipped = WSTEPS.filter((s) => s.req && stepState(s) === 'todo'); if (skipped.length) h += `<p class="warnline">Noch offen: ${skipped.map((s) => esc(s.t)).join(', ')}</p>`;
      h += ownDocs() + vStart(r).replace(/<section class="hero">[\s\S]*?<\/section>/, '') + `<details class="calcdetails"><summary>Rechenweg im Detail</summary>${vCalc(r)}</details>`;
      return h + `</section>` + navFooter(st);
    }
    if (st.k === 'save') {
      const real = S.docs.filter((d) => !d.prev && !d.attach), extra = S.docs.filter((d) => d.attach); const nAtt = real.length + extra.length;
      const sel = (d) => `<select data-attsect="${d.id}" title="Zu welchem Teil der Erklärung gehört die Datei?">${ANH_ORDER.concat(['other']).map((k) => `<option value="${k}" ${(d.sect || 'other') === k ? 'selected' : ''}>${esc(anhSect(k)[0])}</option>`).join('')}</select>`;
      h += `<h3>1 · Formulare speichern</h3><p class="muted">Vordruck 100 und jede Anlage einzeln als PDF.</p>
        <div class="btnrow"><button class="btn primary" data-act="savePdf">Ausgefüllte PDFs speichern</button></div>
        <h3>2 · Anhang für die Steuerverwaltung</h3><p class="muted">${nAtt} ${nAtt === 1 ? 'Beleg' : 'Belege'}, nummeriert und benannt nach Teil der Erklärung, Seite und Feld, mit Verzeichnis. MyGuichet nimmt höchstens 20 Anlagen, jede unter 15 MB – dafür gibt es die Belege als PDF.</p>
        <div class="btnrow"><button class="btn primary" data-act="saveAttPdf" ${nAtt ? '' : 'disabled'} title="Alle Belege hintereinander als PDF mit Verzeichnis vorn; bei mehr als 15 MB in mehreren Teilen">Belege für MyGuichet (PDF)</button><button class="btn" data-act="saveAtt" ${nAtt ? '' : 'disabled'} title="Jeder Beleg als eigene Datei – zum Ablegen oder für die Abgabe per Post">Belege einzeln (ZIP)</button></div>
        <h3>Weitere Anhänge <small class="muted">(werden nicht ausgelesen)</small></h3><p class="muted">Für Nachweise, die nur mitgeschickt werden: z. B. Steuerbescheinigung des Brokers oder eine Aufstellung der Dividendenbelege.</p>
        <div class="btnrow"><label class="btn" for="attIn">+ Datei nur als Anhang</label><input type="file" id="attIn" multiple accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" hidden></div>
        ${extra.length ? `<ul class="attlist">${extra.map((d) => `<li><span>${esc(d.name)}</span>${sel(d)}<button class="btn sm ghost" data-deldoc="${d.id}">Entfernen</button></li>`).join('')}</ul>` : ''}
        ${mandatBox()}
        <h3>3 · Einreichen</h3><p class="muted">Wie alles bei MyGuichet hochgeladen wird, steht im nächsten Schritt. Frist: 31.12.2026.</p>
        <div class="btnrow"><button class="btn" id="exportJson">Projekt sichern</button></div>`;
      return h + `</section>` + navFooter(st);
    }
    if (st.k === 'guichet') { h += vGuichet(); return h + `</section>` + navFooter(st); }
    // Belegschritte
    const its = stepItems(st); const docs = S.docs.filter((d) => d.step === st.k && !d.prev);
    const act = its.filter((i) => !isRef(i) || i.type === 'rental');
    h += openBox(st) + noteBox(st) + regBox(st) + uploadBox(st);      /* Vorjahres-Einträge ganz oben, nicht mehr unten in einem grauen Kasten */
    if (docs.length) h += `<h3>Hochgeladen</h3><div class="doclist">${docs.slice().reverse().map(docCard).join('')}</div>`;
    h += `<h3>Erfasste Angaben${act.length ? ` <small class="muted">(${act.length})</small>` : ''}</h3>${act.length ? act.map(itemCard).join('') : '<p class="muted">Noch nichts erfasst.</p>'}
      <div class="btnrow addrow">${st.types.map((ty) => `<button class="btn sm ghost" data-addtype="${ty}">+ ${esc(TYPES[ty].label)}</button>`).join('')}</div>`;
    return h + `</section>` + navFooter(st);
  }
  // Kontrollliste aus dem Vorjahr: steht NICHT in der Erklärung
  function refBox(refs) {
    if (!refs.length) return ''; const yr = refs.map((i) => i.prevYear || (S.docs.find((d) => d.id === i.docId) || {}).prevYear).find(Boolean) || 'Vorjahr';
    const hint = (i) => (i.type === 'volontaire' ? ' Hinweis: Feld 1501 ist nur für die gesetzliche Sozialversicherung (CNS, Pensionskasse) – nicht für eine private Krankenversicherung.' : '');
    const row = (i) => { const T = TYPES[i.type] || TYPES.note; const inc = INCOME.has(i.type); return `<li><b>${esc(T.label)}</b> · ${esc(nameOf(i.person))} · ${esc(itemHeadline(i) || '—')}${inc ? ' <span class="pill">Einkünfte – Beleg 2025 nötig</span>' : ''}<small class="muted">${esc(hint(i))}</small><span class="btnrow"><button class="btn sm" data-ok="${i.id}" title="Gleicher Vertrag, gleicher Betrag 2025 – in die Erklärung übernehmen">Gilt auch 2025</button><button class="btn sm" data-y25edit="${i.id}">Betrag 2025 eintragen</button><button class="btn sm ghost" data-dis="${i.id}">Gibt es nicht mehr</button></span></li>`; };
    return `<div class="need refbox"><b>Aus der Erklärung ${esc(yr)} – noch nicht in der Erklärung 2025 (nur zur Kontrolle)</b><p class="hint">Läuft der Vertrag 2025 weiter? Dann „Gilt auch 2025“ – sonst „Gibt es nicht mehr“. Ein Beleg 2025 ersetzt den Eintrag von selbst.</p><ul class="reflist">${refs.map(row).join('')}</ul></div>`;
  }
  function appBox() {
    const P = window.PWA; if (!P || !P.supported()) return '';
    const off = P.offlineReady() ? '<span class="pill good">Startet auch ohne Internet</span>' : '<span class="pill">Offline-Start wird vorbereitet …</span>';
    if (P.standalone()) return `<div class="need appbox"><b>✓ Läuft als Programm</b>${off ? '<div class="btnrow">' + off + '</div>' : ''}</div>`;
    if (P.installed()) return `<div class="need appbox"><b>✓ Installiert</b>${off ? '<div class="btnrow">' + off + '</div>' : ''}</div>`;
    return P.canInstall() ? `<div class="need appbox"><b>Als Programm auf dem Desktop</b><div class="btnrow"><button class="btn primary" id="pwaInstall">Installieren</button>${off}</div>` : `<div class="need appbox"><b>Als Programm auf dem Desktop</b> – im Browser-Menü „App installieren“.${off ? '<div class="btnrow">' + off + '</div>' : ''}</div>`;
  }
  function dataBox() {
    const U = window.Updater; const fmt = (t) => { try { return new Date(t).toLocaleString('de-LU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return t || ''; } };
    const bs = U ? U.backups() : [];
    return `<div class="card"><h3>Deine Daten</h3>
      <div class="btnrow"><button class="btn primary" id="exportAll">Alles herunterladen (ZIP)</button><button class="btn" id="exportJson">Projekt als Datei sichern</button><label class="btn" for="importJson">Projektdatei laden</label><input type="file" id="importJson" accept=".json,application/json" hidden><button class="btn danger" id="resetAll" title="Leert die ganze Erklärung und alle Belege. Vorher wird eine Sicherung angelegt.">Alles löschen: Erklärung und Belege</button></div>
      ${bs.length ? `<h4>Automatische Sicherungen</h4><ul class="backups">${bs.map((b, i) => `<li><span><b>${esc(fmt(b.at))}</b> · ${esc(b.why || '')}${b.ver ? ' (Version ' + esc(b.ver) + ')' : ''} · ${b.items} ${b.items === 1 ? 'Eintrag' : 'Einträge'}</span><button class="btn sm" data-restore="${i}">Wiederherstellen</button></li>`).join('')}</ul>` : ''}
      ${U ? `<p class="hint">Programmversion <b>${esc(U.version.v)}</b>${U.version.t ? ' vom ' + esc(fmt(U.version.t)) : ''}. <button class="btn sm ghost" id="checkUpdate">Nach Update suchen</button> <span id="updMsg"></span></p>` : ''}</div>`;
  }
  function srvCard() { const V = window.ServerSync; if (!V) return ''; const bar = claudeBar(); return `<div class="card"><h3>Server-Speicher</h3>${bar || '<p class="hint">' + (V.status().state === 'on' ? 'Verbunden – Stand und Belege liegen auf deinem Server.' : 'Schlüssel gespeichert – Verbindung wird aufgebaut.') + '</p>'}</div>`; }
  function vSettings(r) {
    let key = '', model = 'claude-sonnet-5-5'; try { key = localStorage.getItem('lux-steuer-apikey') || ''; model = localStorage.getItem('lux-steuer-model') || model; } catch (e) { /* */ }
    const kiBox = CAP.native ? '<div class="card"><h3>KI</h3><p>Claude ist in dieser Ansicht direkt verfügbar – kein Schlüssel nötig.</p></div>' : `<div class="card"><h3>KI zum Auslesen (optional)</h3><p class="hint">Anthropic-API-Schlüssel: liest Belege, die das Programm nicht selbst erkennt.</p><div class="grid"><label class="fld"><span>API-Schlüssel</span><input id="apiKey" type="password" value="${esc(key)}" placeholder="sk-ant-…" autocomplete="off"></label><label class="fld"><span>Modell</span><select id="apiModel">${[['claude-sonnet-5-5', 'Claude Sonnet 5.5 (empfohlen)'], ['claude-opus-5-5', 'Claude Opus 5.5 (genauer)'], ['claude-haiku-5-5', 'Claude Haiku 5.5 (schnell)']].map(([k, l]) => `<option value="${k}" ${model === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div><div class="btnrow"><button class="btn primary" id="saveKey">Speichern</button><button class="btn" id="testKey">Verbindung testen</button><span id="keyTest" class="hint"></span></div></div>`;
    return `<section><div class="btnrow"><button class="btn" id="closeSettings">← Zurück zum Assistenten</button></div><h1>Daten &amp; Einstellungen</h1>${flashBox()}</section>${dataBox()}${srvCard()}${kiBox}${appBox()}<details class="card"><summary>Regeln &amp; Quellen</summary>${vRegeln(r)}</details>`;
  }

  // ---------- Ereignisse ----------
  function onInput(e) {
    const t = e.target;
    if (t.dataset.bind) { const v = t.type === 'checkbox' ? t.checked : t.value; deepSet(S, t.dataset.bind, v); if (t.dataset.bind === 'hh.regime') { if (v === 'married') { S.hh.etatCivil = 'marie'; S.hh.collective = true; } else if (v === 'partners') { S.hh.collective = true; } else { S.hh.collective = false; if (v === 'single') S.hh.etatCivil = S.hh.etatCivil === 'marie' ? 'celibataire' : S.hh.etatCivil; } touch(); render(); return; } if (/collective|settings\.lang|classeManuelle/.test(t.dataset.bind)) { touch(); render(); return; } touch(); return; }
    if (t.dataset.ip) { const it = S.items.find((i) => i.id === t.dataset.ip); if (!it) return; const f = t.dataset.f; const v = t.type === 'checkbox' ? t.checked : t.value; if (f === 'person' || f === 'shareA') { it[f] = v; it.edited = true; it.editedF = Object.assign({}, it.editedF, { [f]: true }); touch(); render(); return; } setItemField(it, f, v); touch(); const card = $('#it_' + it.id + ' .calcbox'); if (card && (it.type === 'rental' || it.type === 'homeLoan')) card.outerHTML = it.type === 'rental' ? rentalInfo(it) : homeInfo(it); const sm = $('#it_' + it.id + ' .item-t small'); if (sm) sm.textContent = nameOf(it.person) + ' · ' + (itemHeadline(it) || '—'); }
  }
  function onClick(e) {
    const t = e.target.closest('button, a[data-tab], [data-toggle], [data-go], [data-jump]'); if (!t || t.closest('#forms')) return;
    const d = t.dataset;
    if (d.tab) { e.preventDefault(); go(d.tab); return; }
    if (d.go) { go(d.go); return; }
    if (d.toggle) { UI.open[d.toggle] = !(UI.open[d.toggle] ?? $('#it_' + d.toggle).querySelector('.item-b')); render(); return; }
    if (d.y25edit) { const it = S.items.find((i) => i.id === d.y25edit); if (it) { it.y2025 = true; it.prevYear = undefined; it.stale = []; it.status = 'review'; UI.open[it.id] = true; touch(); render(); setTimeout(() => $('#it_' + it.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); } return; }
    if (d.altpick) { const [id, v] = d.altpick.split('|'); const it = S.items.find((i) => i.id === id); if (it && it.data) { const k = it.type === 'insurance' ? 'prime' : 'montant'; it.data[k] = +v; delete it.data.alt; it.status = 'ok'; it.edited = true; it.editedF = Object.assign({}, it.editedF, { ['data.' + k]: true }); touch(); render(); } return; }
    if (d.purpose) { const k = d.purpose.indexOf('|'); setPurpose(d.purpose.slice(0, k), d.purpose.slice(k + 1)); return; }
    if (d.ok) { const it = S.items.find((i) => i.id === d.ok); it.status = 'ok'; if (it.data && it.data.alt != null && (it.type === 'insurance' || it.type === 'prevoyance')) delete it.data.alt; if ((it.prevYear || fromPrevDoc(it) || isRef(it)) && !((it.type === 'salary' || it.type === 'pension') && !(E.num(it.data?.brut) > 0)) && !(it.type === 'rental' && !rentYear(it))) { it.prevYear = undefined; it.stale = []; it.y2025 = true; } UI.open[it.id] = false; touch(); render(); return; }
    if (d.del) { S.items = S.items.filter((i) => i.id !== d.del); touch(); render(); return; }
    if (d.dis) { const it = S.items.find((i) => i.id === d.dis); it.disabled = !it.disabled; touch(); render(); return; }
    if (d.dup) { const it = S.items.find((i) => i.id === d.dup); const c = JSON.parse(JSON.stringify(it)); c.id = uid(); c.docId = null; c.status = 'ok'; S.items.push(c); UI.open[c.id] = true; touch(); render(); return; }
    if (d.amort) { const it = S.items.find((i) => i.id === d.amort); const dd = it.data; const sug = E.suggestAmortRate(dd.acheve, dd.achete); dd.amortRate = sug.rate; if (!+dd.amortBase && +dd.prix) { const glob = E.num(dd.prix) + E.num(dd.fraisActe); const terr = +dd.terrain ? E.num(dd.terrain) : glob * 0.2; if (!+dd.terrain) dd.terrain = Math.round(terr * 100) / 100; dd.amortBase = Math.round((glob - terr - E.num(dd.tvaRemb)) * 100) / 100; } touch(); render(); return; }
    if (d.vdoc !== undefined && UI.viewer) { UI.viewer.idx = +d.vdoc; render(); loadViewer(UI.viewer.ids[UI.viewer.idx]); return; }
    if (d.vwhole !== undefined && UI.viewer) { const id = UI.viewer.ids[UI.viewer.idx]; UI.viewer.whole = UI.viewer.whole || {}; UI.viewer.whole[id] = d.vwhole === '1'; render(); return; }
    if (d.deldoc) { detachItems(d.deldoc); S.docs = S.docs.filter((x) => x.id !== d.deldoc); Files.del(d.deldoc); touch(); render(); return; }
    if (d.redo) { const doc = S.docs.find((x) => x.id === d.redo); const pick = () => { UI.redo = d.redo; $('#fileIn').click(); }; if (doc && doc.kept) Files.get(doc.id).then((f) => { if (f) { UI.stepHintFor = (WSTEPS.find((x) => x.k === doc.step) || {}).hint || null; processFile(f, doc.id); } else { doc.kept = false; pick(); } }); else pick(); return; }
    if (d.delkid) { S.children.splice(+d.delkid, 1); touch(); render(); return; }
    if (d.jump !== undefined) { e.preventDefault(); wizGo(+d.jump, true); return; }
    if (d.restore !== undefined && window.Updater) { if (t.dataset.confirm) { const raw = window.Updater.restore(+d.restore); if (raw) { S = migrate(raw); UI.settings = false; UI.flash = { text: 'Sicherung wiederhergestellt. Der Stand von eben wurde vorher ebenfalls gesichert.', kind: 'info' }; touch(); render(); } } else { t.dataset.confirm = '1'; t.textContent = 'Wirklich? Nochmal klicken'; } return; }
    if (d.ans) { S.wiz.ans[wStep().k] = d.ans; touch(); render(); return; }
    if (d.upstep) { UI.stepHint = d.upstep; $('#fileIn').click(); return; }
    if (d.addtype) { const ty = d.addtype; const it = { id: uid(), y2025: true, type: ty, person: 'A', data: ty === 'rental' ? { mois: 12, quotePart: 100 } : ty === 'childcare' ? { mois: 12 } : ty === 'capital' ? { kind: 'dtt_div' } : {}, status: 'ok' }; S.items.push(it); UI.open[it.id] = true; touch(); render(); setTimeout(() => $('#it_' + it.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); return; }
    if (d.act === 'savePdf') { if (window.FormSave) window.FormSave(); return; }
    if (d.act === 'mandat') { openMandat(); return; }
    if (d.act === 'saveAtt') { exportAttachments(); return; }
    if (d.act === 'saveAttPdf') { exportAttachments(true).catch((e) => flash('Die PDF-Datei konnte nicht erstellt werden: ' + esc(e.message || e), 'warn')); return; }
    if (d.act === 'filed') { S.filed = S.filed ? '' : new Date().toISOString(); touch(); render(); return; }
    if (d.num) { UI.assign.val = d.num; render(); return; }
    if (d.showtext) { UI.assign = { doc: d.showtext, val: null }; render(); return; }
    if (d.pdf100) { makePdf('100', d.pdf100); return; }
    if (d.pdf190) { makePdf('190', d.pdf190); return; }
    if (d.copy !== undefined) { navigator.clipboard?.writeText(d.copy).then(() => { t.textContent = '✓'; setTimeout(() => (t.textContent = '⧉'), 900); }).catch(() => {}); return; }
    switch (t.id) {
      case 'addKid': S.children.push({ household: true, attributaire: 'A' }); touch(); render(); break;
      case 'addItem': { const ty = $('#addType').value; const it = { id: uid(), y2025: true, type: ty, person: 'A', data: ty === 'rental' ? { mois: 12, quotePart: 100 } : ty === 'childcare' ? { mois: 12 } : ty === 'capital' ? { kind: 'dtt_div' } : {}, status: 'ok' }; S.items.push(it); UI.open[it.id] = true; touch(); render(); setTimeout(() => $('#it_' + it.id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); break; }
      case 'okAll': S.items.forEach((i) => { if (i.status === 'review') i.status = 'ok'; }); touch(); render(); break;
      case 'freeTextGo': freeText(); break;
      case 'aiReview': aiReview(); break;
      case 'copyAll': { const r = computeAll(); const txt = Object.entries(r.out).map(([sc, res]) => `== ${sc} ==\n` + Object.entries(res.cases).filter(([k]) => /\.\d{4}/.test(k)).sort().map(([k, v]) => `${k.split('.')[1]}\t${labelOf(k.split('.')[1])}\t${typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v}`).join('\n')).join('\n\n'); navigator.clipboard?.writeText(txt).then(() => { $('#pdfMsg').textContent = 'Alle Werte kopiert.'; }).catch(() => { $('#pdfMsg').textContent = 'Kopieren nicht möglich.'; }); break; }
      case 'srvConnect': { const el = $('#srvKey'); const v = el ? el.value.trim() : '';
        if (/^sk-ant-/.test(v)) { try { localStorage.setItem('lux-steuer-apikey', v); } catch (e) { /* */ } el.value = ''; flash('Das ist ein Anthropic-API-Schlüssel (für das Auslesen mit KI) – er ist jetzt als KI-Schlüssel gespeichert und wird nach dem Neuladen benutzt. In dieses Feld gehört der <b>Server-Schlüssel</b> deines eigenen Servers: Railway → Dienst „steuererklaerung“ → Variables → <b>APP_TOKEN</b>.', 'info'); break; }
        if (window.ServerSync && v) window.ServerSync.connect(v); else flash('Bitte den Server-Schlüssel eingeben.', 'warn'); break; }
      case 'srvOff': if (window.ServerSync) window.ServerSync.disconnect(); break;
      case 'inboxConnect': if (window.FileSync) window.FileSync.inbox.connect(); break;
      case 'inboxReconnect': if (window.FileSync) window.FileSync.inbox.reconnect(); break;
      case 'inboxOff': if (window.FileSync) window.FileSync.inbox.disconnect(); break;
      case 'syncConnect': if (window.FileSync) window.FileSync.connect(); break;
      case 'syncReconnect': if (window.FileSync) window.FileSync.reconnect(); break;
      case 'syncOff': if (window.FileSync) window.FileSync.disconnect(); break;
      case 'regAdd': { let n = 0; ['A', 'B'].forEach((p) => { const el = $('#regAmt_' + p); const v = el ? +E.num(el.value) : 0; if (v > 0) { S.items.push({ id: uid(), type: 'regCompl', person: p, y2025: true, status: 'ok', data: { montant: v, inSalaire: false } }); n++; } }); if (n) { UI.flash = { text: 'Eigenbeiträge Betriebsrente übernommen – stehen jetzt in Feld 1605' + (n > 1 ? '/1606' : '') + ' (höchstens 1.200 € je Person).', kind: 'info' }; touch(); render(); } else flash('Bitte zuerst einen Betrag eintragen.', 'warn'); break; }
      case 'exportJson': saveBlob('Steuererklaerung2025_Projekt.json', new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })); break;
      case 'saveKey': { const k = $('#apiKey').value.trim(); const m = $('#apiModel').value; try { localStorage.setItem('lux-steuer-apikey', k); localStorage.setItem('lux-steuer-model', m); } catch (er) { /* */ } setupApi(); render(); readUnknown(); break; }
      case 'testKey': testApi(); break;
      case 'closeAssign': UI.assign = null; render(); break;
      case 'doAssign': doAssign(); break;
      case 'flashClose': UI.flash = null; render(); break;
      case 'pwaInstall': if (window.PWA) window.PWA.install(); break;
      case 'checkUpdate': if (window.Updater) { const m = $('#updMsg'); if (m) m.textContent = 'prüfe …'; window.Updater.check(true).then((neu) => { const m2 = $('#updMsg'); if (m2 && !neu) m2.textContent = 'Du hast die aktuelle Version.'; }); } break;
      case 'openSettings': UI.settings = true; render(); break;
      case 'closeSettings': UI.settings = false; render(); break;
      case 'closeViewer': UI.viewer = null; render(); break;
      case 'exportAll': exportAll(); break;
      case 'wNext': wizGo(S.wiz.step + 1, t.dataset.force === '1'); break;
      case 'wPrev': wizGo(S.wiz.step - 1, true); break;
      case 'resetAll': if (t.dataset.confirm) { if (window.Updater) window.Updater.backup('vor „Alles zurücksetzen“'); (S.docs || []).forEach((d) => { try { Files.del(d.id); } catch (e) { /* Datei war nicht gespeichert */ } }); S = defaultState(); UI.flash = { text: 'Erklärung und Belege sind gelöscht. <b>Rückgängig:</b> hier unter „Automatische Sicherungen“ beim obersten Eintrag zweimal auf „Wiederherstellen“ klicken.', kind: 'info' }; UI.review = null; touch(); render(); } else { t.dataset.confirm = '1'; t.textContent = 'Die ganze Erklärung und alle Belege löschen? Nochmal klicken'; } break;
    }
  }
  const isPdfFile = (f) => /pdf$/i.test(f.type || '') || /\.pdf$/i.test(f.name || '');
  async function isDeclaration(file) {
    if (!isPdfFile(file) || file.size > 40e6) return false;
    try { const v = await readFormFields(new Uint8Array(await file.arrayBuffer())); if (!v) return false; const ks = Object.keys(v); return ks.length >= 8 && ks.some((k) => /^(A\.0101|F\.0105|A\.0103)$|^A\.p1101|^A\.p2209|^A\.p2218/.test(k)); } catch (e) { return false; }
  }
  // Eingebettete Vorschau (z. B. in einer App) statt eigenem Browserfenster: dort kommen abgelegte Dateien oft nicht an
  function previewNote() { return UI.preview ? '<div class="flash warn preview"><span><b>Du siehst die Datei in einer Vorschau.</b> Hineinziehen von Dateien, Zwischenspeichern und das Speichern des PDFs funktionieren hier nicht zuverlässig. Lade die Datei herunter und öffne sie per Doppelklick in Chrome oder Edge. Hier geht höchstens: auf das gestrichelte Feld klicken und die Datei auswählen.</span></div>' : ''; }
  function flash(text, kind) { UI.flash = text ? { text, kind: kind || 'info' } : null; render(); }
  function flashBox() { const f = UI.flash; return f ? `<div class="flash ${esc(f.kind)}"><span>${f.text}</span><button class="btn sm ghost" id="flashClose" title="Hinweis schließen">×</button></div>` : ''; }
  // Abgelegte oder ausgewählte Dateien dem aktuellen Schritt zuordnen
  async function dropFiles(files) {
    const list = Array.from(files || []).filter(Boolean); if (!list.length) return;
    const st = wStep(); UI.settings = false; UI.assign = null; UI.flash = null;
    if (st.k === 'hh' && UI.dropPrev) { UI.dropPrev = false; S.wiz.ans.prev = 'yes'; touch(); return onPrevFiles(list); }
    if (st.opt && st.types && S.wiz.ans[st.k] !== 'yes') { S.wiz.ans[st.k] = 'yes'; touch(); }
    return onFiles(list);
  }
  /* EIN Beleg je Angabe: Dieselbe Datei unter anderem Namen wird nicht noch einmal angenommen (derselbe Name = bewusstes Ersetzen, das bleibt);
     ein Beleg, dessen Inhalt vollständig schon in anderen Belegen steckt, wird nach dem Lesen wieder entfernt. */
  const HASHES = new WeakMap();
  async function fileHash(f) { try { const h = await crypto.subtle.digest('SHA-256', await f.arrayBuffer()); return Array.from(new Uint8Array(h)).map((x) => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return ''; } }
  async function dropSameFiles(list) {
    for (const d of S.docs) { if (!d.hash && d.kept) { try { const f = await Files.get(d.id); if (f) d.hash = await fileHash(f); } catch (e) { /* ohne Prüfsumme */ } } }
    const seen = new Map(S.docs.filter((d) => d.hash).map((d) => [d.hash, d.name])); const keep = [], gone = [];
    for (const f of list) { const h = await fileHash(f); if (h && seen.has(h) && seen.get(h) !== f.name) { gone.push(`„${esc(f.name)}“ (dieselbe Datei wie „${esc(seen.get(h))}“)`); continue; } if (h) { seen.set(h, f.name); HASHES.set(f, h); } keep.push(f); }
    if (gone.length) UI.dupNote = (UI.dupNote || []).concat(gone); if (gone.length && !keep.length) dupFlash(); return keep;
  }
  function dupFlash() { const g = UI.dupNote || []; UI.dupNote = null; if (g.length) UI.flash = { text: `Nicht behalten – ein Beleg je Angabe reicht: ${g.join('; ')}.`, kind: 'info' }; }
  async function researchSeats() {
    if (!CAP.sample) return 0; const its = S.items.filter((i) => i.type === 'capital' && !i.edited && i.data && Array.isArray(i.data.noIsin) && i.data.noIsin.length); if (!its.length) return 0;
    const names = Array.from(new Set(its.flatMap((i) => i.data.noIsin))).filter((n) => !seatOf(n)).slice(0, 80); if (!names.length) return 0;
    try { const res = await CAP.sample.json('Für eine Luxemburger Steuererklärung: In welchem Staat hat jede dieser börsennotierten Gesellschaften ihren Sitz (Staat der Gesellschaft, nicht der Börse)? Antworte nur mit JSON der Form {"seats":{"<Name genau wie angegeben>":"<ISO-3166-Alpha-2, oder leer wenn du nicht sicher bist>"}}.\n' + names.join('\n'), { modelTier: 'default' });
      const m = (res && res.seats) || {}; S.seats = S.seats || {}; let n = 0; names.forEach((nm) => { const cc = String(m[nm] || '').toUpperCase(); if (/^[A-Z]{2}$/.test(cc)) { S.seats[seatKey(nm)] = cc; n++; } }); if (!n) return 0;
      const ids = new Set(its.map((i) => i.docId)); S.docs.filter((d) => ids.has(d.id) && d.text && !S.items.some((i) => i.docId === d.id && i.edited)).forEach((d) => { try { const r = textRead(d.text, d.ocr); if (r && Array.isArray(r.items) && r.items.length) { detachItems(d.id); applyExtraction(d, r); } } catch (e) { /* Beleg bleibt */ } });
      touch(); render(); return n; } catch (e) { return 0; }
  }
  function dropRedundant() {
    const owns = (d) => S.items.some((i) => i.docId === d.id || (i.patches && i.patches[d.id] && Object.keys(i.patches[d.id]).length));
    const cand = S.docs.filter((d) => !d.prev && d.status === 'fertig' && !d.unknown && !d.error && !(d.hhFilled > 0) && d.text && !owns(d)); const gone = [];
    cand.forEach((d) => { let red = (d.warnings || []).some((w) => /nicht doppelt übernommen/.test(w));
      if (!red) { try { const stp = WSTEPS.find((x) => x.k === d.step); UI.stepHintFor = (stp && stp.hint) || null; const res = textRead(d.text, d.ocr); red = !!(res && Array.isArray(res.items) && !res.items.length && res._verified); } catch (e) { red = false; } }      /* z. B. Prämienrechnung, deren Verträge inzwischen alle über die Jahresbescheinigung erfasst sind */
      if (red) gone.push(d); });
    if (gone.length) { const ids = new Set(gone.map((d) => d.id)); S.docs = S.docs.filter((d) => !ids.has(d.id)); gone.forEach((d) => { try { Files.del(d.id); } catch (e) { /* Datei war nicht gespeichert */ } }); UI.dupNote = (UI.dupNote || []).concat(gone.map((d) => `„${esc(d.name)}“ (Inhalt steckt schon in anderen Belegen)`)); }
    const n = (UI.dupNote || []).length; dupFlash(); if (n) { touch(); render(); } return gone.length;
  }
  async function onFiles(files, opt) {
    let list = Array.from(files || []); if (!list.length) return;
    const route = !!(opt && opt.route); const redo = route ? null : UI.redo; if (!route) UI.redo = null; const st = route || wStep().k === 'upload' ? WSTEPS[stepIndex('hh')] : wStep(); UI.stepHintFor = route ? null : (UI.stepHint || st.hint || null); if (!route) UI.stepHint = null; UI.stepForFile = st.k;      /* route: Belege aus dem Claude-Eingang – Schritt nach Inhalt */
    if (!redo) {
      const decl = [], rest = []; for (const f of list) ((await isDeclaration(f)) ? decl : rest).push(f);
      if (decl.length) {
        const pi = stepIndex('prev'); S.wiz.ans.prev = 'yes';
        if (!rest.length && st.k !== 'hh') { S.wiz.step = pi; UI.flash = { text: 'Das ist eine ausgefüllte Steuererklärung – sie wird hier als Vorjahres-Grundlage übernommen.', kind: 'info' }; }
        else if (st.k !== 'hh') UI.flash = { text: `Ausgefüllte Steuererklärung erkannt (${decl.map((f) => esc(f.name)).join(', ')}) – als Vorjahres-Grundlage übernommen. <a href="#" data-jump="${pi}">→ Schritt ${pi + 1} ansehen</a>`, kind: 'info' };
        touch(); await onPrevFiles(decl);
      }
      list = rest; if (!list.length) return;
      list = await dropSameFiles(list); if (!list.length) { touch(); render(); return; }
    }
    // höchstens 2 parallel
    const queue = list.slice(); const run = async () => { while (queue.length) { const f = queue.shift(); if (redo && list.length === 1) await processFile(f, redo); else await readCurrent(f, st.k); } };
    const sig0 = hhSig(); await Promise.all([run(), run()]);
    try { await settleReuploads(); } catch (e) { /* Stand bleibt */ }
    try { resettleHolders(); } catch (e) { /* Zuordnung bleibt offen */ }
    try { dropRedundant(); } catch (e) { /* Belege bleiben */ }
    researchSeats().catch(() => {});      /* fehlende Sitzstaaten schlägt die KI nach, wenn ein Schlüssel eingetragen ist */
  }
  // Beleg lesen; liegt dieselbe Datei schon in der Liste, wird der alte Stand ersetzt (auch wenn sie früher mehrfach hochgeladen wurde)
  async function readCurrent(f, stepKey) {
    const sameAll = S.docs.filter((d) => !d.prev && d.name === f.name && (d.size === undefined || d.size === f.size) && !/^(liest|OCR)/.test(d.status || '')); const same = sameAll[0] || null;
    sameAll.slice(1).forEach((d) => { detachItems(d.id); Files.del(d.id); S.docs = S.docs.filter((x) => x !== d); });
    /* Unveränderte Datei, vom jetzigen Leser vollständig gelesen: nichts tun. Neu lesen brächte dieselben Zahlen, würde aber Handeingaben und Zuordnungen (Zweck eines Kredits) zurücksetzen. */
    if (same && same.hash && HASHES.get(f) === same.hash && same.status === 'fertig' && !same.error && !same.unknown && same.reader === READER && (same.verified || same.offline)) { REUP.same.push(f.name); if (!same.kept) keepFile(same, f); return; }
    if (same) {
      const rt = S.items.find((i) => i.type === 'rental' && i.patches && i.patches[same.id]); if (rt && !REUP.groups.has(rt.id)) REUP.groups.set(rt.id, { ids: Object.keys(rt.patches).filter((id) => S.docs.some((x) => x.id === id)), old: JSON.parse(JSON.stringify(rt)) });
      const olds = S.items.filter((i) => i.docId === same.id && i.edited && i.type !== 'rental'); if (olds.length) REUP.olds.set(same.id, JSON.parse(JSON.stringify(olds)));
    }
    UI.stepForFile = stepKey; await processFile(f, same ? same.id : null, same ? { step: stepKey } : null);
  }
  /* Ein Beleg wurde durch eine neue Fassung ersetzt. Zwei Dinge dürfen dabei nicht verloren gehen:
     – Belege, die dasselbe Mietobjekt ergänzen, bauen aufeinander auf → die ganze Gruppe in der ursprünglichen Reihenfolge neu zusammensetzen;
     – liest der neue Beleg dieselben Zahlen wie der alte, bleibt der alte Eintrag mit seinen Handeingaben (z. B. Zweck des Kredits). */
  const REUP = { same: [], groups: new Map(), olds: new Map() };
  const LOANS = new Set(['homeLoan', 'consumerLoan']);
  function keepEdits(now, old) { Object.keys(old.editedF || {}).forEach((f) => { if (!/^data\./.test(f)) { now[f] = old[f]; return; } const k = f.slice(5); if (old.data[k] === undefined) delete now.data[k]; else now.data[k] = old.data[k]; }); if (old.edited) now.edited = true; if (old.editedF) now.editedF = old.editedF; }
  async function regroupRental(rid, ids, old) {
    let ok = false; try { ok = ids.length > 1 ? await rereadRentalGroup(ids) : true; } catch (e) { ok = false; }
    const now = S.items.find((i) => i.id === rid); if (!now) return false;
    if (!ok) { S.items = S.items.map((i) => (i.id === rid ? old : i)); return false; }      /* klappt es nicht, gilt der Stand vor dem Hochladen */
    keepEdits(now, old); return true;
  }
  async function settleReuploads() {
    const groups = Array.from(REUP.groups), olds = Array.from(REUP.olds), same = REUP.same.slice(); REUP.groups.clear(); REUP.olds.clear(); REUP.same.length = 0;
    for (const [rid, g] of groups) await regroupRental(rid, g.ids, g.old);
    const num = (x) => +E.num(x) || 0;
    olds.forEach(([docId, list]) => { const used = new Set(); list.forEach((o) => {
      const n = S.items.find((i) => i.docId === docId && !used.has(i.id) && i.data && (LOANS.has(o.type) && LOANS.has(i.type) ? Math.abs(num(i.data.interets) - num(o.data.interets)) < 0.005 && Math.abs(num(i.data.dette) - num(o.data.dette)) < 0.005 : i.type === o.type && Object.keys(i.data).every((k) => (o.editedF && o.editedF['data.' + k]) || JSON.stringify(i.data[k]) === JSON.stringify(o.data[k]))));
      if (!n) return; used.add(o.id); S.items = S.items.map((i) => (i === n ? o : i)); if (UI.open) delete UI.open[n.id];
    }); });
    if (same.length && !UI.flash) UI.flash = { text: same.length === 1 ? `„${esc(same[0])}“ ist schon im Programm – nichts geändert.` : `${same.length} Belege sind schon im Programm – nichts geändert.`, kind: 'info' };
    if (groups.length || olds.length || same.length) { touch(); render(); }
  }
  /* Einmal je Stand: Mietobjekte, deren Belege einzeln ersetzt wurden, können ein falsches Honorar tragen (Fehler bis 30.12.2026). Aus den gespeicherten Belegen neu zusammensetzen; weicht etwas ab, wird es berichtigt und gemeldet. */
  async function healRentalChains() {
    if (S.fix && S.fix.chain) return 0; let seen = 0; const lab = { loyers: 'Kaltmiete', garages: 'Stellplatz', gerance: 'Verwaltungskosten', autresF: 'Sonstige Kosten', impotFoncier: 'Grundsteuer', interets: 'Schuldzinsen', dette: 'Restschuld' }; const notes = [];
    for (const rt of S.items.filter((i) => i.type === 'rental' && !i.disabled && i.patches)) {
      const ids = Object.keys(rt.patches).filter((id) => S.docs.some((x) => x.id === id)); if (ids.length < 2) continue; seen++;
      const old = JSON.parse(JSON.stringify(rt)); const ok = await regroupRental(rt.id, ids, old); if (!ok) continue; const now = S.items.find((i) => i.id === rt.id);
      Object.keys(lab).forEach((k) => { const a = +E.num(old.data[k]) || 0, b = +E.num(now.data[k]) || 0; if (Math.abs(a - b) >= 0.005) notes.push(`${lab[k]} ${eur2(a)} → ${eur2(b)}`); });
    }
    if (!seen) return 0; S.fix = Object.assign({}, S.fix, { chain: 1 }); touch(); if (notes.length) { UI.flash = { text: `<b>Mietobjekt berichtigt</b> (aus den gespeicherten Belegen neu zusammengesetzt): ${notes.join(', ')}.`, kind: 'info' }; render(); } return notes.length;
  }
  // ---------- Vorjahreserklärung ----------
  /* Aus der Vorjahreserklärung kommen nur feste Angaben: Personen, Adresse, Kinder, Aktennummer, Steuerbüro (Haushalt) sowie die Stammdaten von Mietobjekt und Eigenheim. Keine Beträge. */
  const PREV_TYPES = new Set(['rental', 'homeLoan']); const HOME_FIXED = ['banque', 'relation', 'habitation', 'numero', 'rue', 'localite', 'annee', 'dispo', 'dette'];      /* dette = Restschuld Ende Vorjahr: nur zum Wiedererkennen des Kredits in der Bescheinigung 2025 */
  const keyOf = (d) => String(d.banque || d.creancier || d.compagnie || d.caisse || d.beneficiaire || d.prestataire || d.adresse || d.employer || d.activite || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  /* Bausparauszug doppelt? gleiche Kasse, centgleicher Betrag, aus einem anderen Beleg; Vertragsbeginn und Unterzeichner dürfen fehlen, aber nicht verschieden sein */
  function sameEpargne(i, data, docId) {
    if (!i || i.type !== 'epargneLogement' || i.disabled || i.prevYear || !i.data || !i.docId || i.docId === docId) return false; const a = i.data, b = data || {}; const fit = (x, y) => !x || !y || String(x) === String(y);
    return keyOf(a) === keyOf(b) && Math.abs(E.num(a.montant) - E.num(b.montant)) < 0.005 && E.num(b.montant) > 0 && fit(a.debut, b.debut) && fit(String(a.souscripteur || '').replace(/\D/g, ''), String(b.souscripteur || '').replace(/\D/g, ''));
  }
  function sameContract(a, b) { const ka = keyOf(a || {}), kb = keyOf(b || {}); return ka && ka === kb && String((a || {}).risque || (a || {}).relation || '').toLowerCase() === String((b || {}).risque || (b || {}).relation || '').toLowerCase(); }
  function isoDate(s) { const m = String(s || '').match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; const m2 = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : ''; }
  function mergeHousehold(hh, doc) {
    if (!hh || typeof hh !== 'object') return; let n = 0;
    const fill = (path, v) => { if (v === undefined || v === null || v === '') return; const cur = deepGet(S, path); if (cur === undefined || cur === null || cur === '') { deepSet(S, path, String(v).trim()); n++; } };
    ['A', 'B'].forEach((p) => { const src = hh[p] || {}; ['nom', 'prenom', 'matricule', 'lieuNaissance', 'profession', 'tel', 'email'].forEach((k) => fill(`hh.${p}.${k}`, k === 'matricule' ? String(src[k] || '').replace(/\D/g, '') : src[k])); });
    const ad = hh.adresse || {}; ['numero', 'rue', 'cp', 'localite', 'pays'].forEach((k) => fill(`hh.adresse.${k}`, ad[k]));
    fill('hh.dossier', String(hh.dossier || '').replace(/\D/g, ''));
    fill('hh.bureau', hh.bureau); fill('hh.mariage', isoDate(hh.mariage));
    if (hh.etatCivil === 'marie' && hh.from !== 'annexe' && S.hh.regimeFrom === 'annexe') delete S.hh.regimeFrom;      /* der Vordruck 100 des Vorjahres bestätigt die Ehe: keine Annahme mehr */
    if (hh.etatCivil && ['celibataire', 'marie', 'divorce', 'veuf'].includes(hh.etatCivil) && (S.hh.etatCivil === 'celibataire' || !S.hh.etatCivil) && S.hh.regime === 'single' && !S.items.length) { S.hh.etatCivil = hh.etatCivil; n++; }
    const reg = hh.regime; if (S.hh.regime === 'single' && ['married', 'partners', 'cohab'].includes(reg)) { S.hh.regime = reg; S.hh.collective = reg === 'cohab' ? false : (hh.collective !== false); if (reg === 'married') S.hh.etatCivil = 'marie'; if (hh.from === 'annexe') S.hh.regimeFrom = 'annexe'; n++; }
    else if (S.hh.regime === 'single' && (hh.B?.nom || hh.B?.prenom) && hh.etatCivil === 'marie') { S.hh.regime = 'married'; S.hh.collective = true; S.hh.etatCivil = 'marie'; n++; }
    (Array.isArray(hh.children) ? hh.children : []).forEach((c) => {
      if (!c || !(c.prenom || c.nom)) return; const mat = String(c.matricule || '').replace(/\D/g, '');
      const ex = S.children.find((k) => (mat && String(k.matricule || '').replace(/\D/g, '') === mat) || ((k.prenom || '').toLowerCase() === String(c.prenom || '').toLowerCase() && (k.prenom || '')));
      if (ex) { if (!ex.matricule && mat) ex.matricule = mat; if (!ex.naissance && c.naissance) ex.naissance = isoDate(c.naissance); return; }
      S.children.push({ nom: c.nom || '', prenom: c.prenom || '', matricule: mat, naissance: isoDate(c.naissance) || E.birthFromMatricule(mat), household: c.household !== false, attributaire: 'A' }); n++;
    });
    if (doc) doc.hhFilled = (doc.hhFilled || 0) + n;
  }
  async function readFormFields(bytes) {
    if (!window.PDFLib) return null;
    let docu; try { docu = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true }); } catch (e) { return null; }
    let fields; try { fields = docu.getForm().getFields(); } catch (e) { return null; }
    const v = {};
    for (const f of fields) { const nm = f.getName(); try { let x;
      if (f instanceof window.PDFLib.PDFTextField) x = f.getText(); else if (f instanceof window.PDFLib.PDFCheckBox) x = f.isChecked() ? true : ''; else if (f instanceof window.PDFLib.PDFRadioGroup) x = f.getSelected(); else if (f instanceof window.PDFLib.PDFDropdown) x = (f.getSelected() || [])[0]; else x = '';
      if (x !== undefined && x !== null && String(x).trim() !== '' ) v[nm] = typeof x === 'string' ? x.trim() : x; } catch (e) { /* Feld überspringen */ } }
    return v;
  }
  const fv = (v, k) => v[k] ?? v['N.' + k] ?? v['A.' + k] ?? v['T.' + k] ?? v['F.' + k] ?? v['D.' + k];
  const fnum = (x) => { if (x === undefined || x === '') return undefined; const n = E.num(x); return isFinite(n) && n !== 0 ? n : undefined; };
  function mapForm100(v, year) {
    const hh = { A: { nom: fv(v, '0101'), prenom: fv(v, '0103'), matricule: fv(v, '0105'), lieuNaissance: fv(v, '0107'), profession: fv(v, '0110'), tel: fv(v, '0112'), email: fv(v, '0114') }, B: { nom: fv(v, '0102'), prenom: fv(v, '0104'), matricule: fv(v, '0106'), lieuNaissance: fv(v, '0108'), profession: fv(v, '0111'), tel: fv(v, '0113'), email: fv(v, '0115') }, adresse: {}, dossier: fv(v, '0109'), children: [] };
    if (fv(v, '0117')) { hh.adresse.numero = fv(v, '0116'); hh.adresse.rue = fv(v, '0117'); }
    const street = fv(v, '0117') ? '' : String(fv(v, '0116') || ''); const m = street.match(/^\s*(\d+[a-zA-Z]?)\s*[,\s]\s*(.+)$/) || street.match(/^(.+?)\s*,?\s*(\d+[a-zA-Z]?)\s*$/);
    if (m) { if (/^\d/.test(m[1])) { hh.adresse.numero = m[1]; hh.adresse.rue = m[2]; } else { hh.adresse.rue = m[1]; hh.adresse.numero = m[2]; } } else if (street) hh.adresse.rue = street;
    { const bu = String(v['T.Bureaux_d_imposition'] || '').trim(); if (bu && !/^veranlagungsstelle|^bureau d.imposition\s*:?$/i.test(bu)) hh.bureau = bu; }
    hh.adresse.cp = fv(v, '0120'); hh.adresse.localite = fv(v, '0121'); const pays = fv(v, '0124'); if (pays && pays.trim()) hh.adresse.pays = pays.trim().charAt(0) + pays.trim().slice(1).toLowerCase();
    const ec = String(v['R.0301'] || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); if (/mari/.test(ec)) hh.etatCivil = 'marie'; else if (/divor/.test(ec)) hh.etatCivil = 'divorce'; else if (/veu/.test(ec)) hh.etatCivil = 'veuf'; else if (/celib/.test(ec)) hh.etatCivil = 'celibataire';
    if (hh.etatCivil === 'marie') { hh.regime = 'married'; hh.collective = true; if (isoDate(v['D.0305'])) hh.mariage = isoDate(v['D.0305']); } if (v['C.0312']) { hh.regime = 'partners'; hh.collective = true; }
    for (let i = 0; i < 8; i++) { const b = String(201 + i * 3).padStart(4, '0'); const nom = v[`A.${b}a`], pre = v[`A.${b}b`]; if (!nom && !pre) continue; const id = String(v['D.' + String(202 + i * 3).padStart(4, '0')] || '').replace(/\D/g, ''); hh.children.push({ nom, prenom: pre, matricule: id.length >= 11 ? id : '', naissance: id.length === 8 ? `${id.slice(0, 4)}-${id.slice(4, 6)}-${id.slice(6, 8)}` : '' }); }
    const items = []; const push = (type, person, data, extra) => { Object.keys(data).forEach((k) => (data[k] === undefined || data[k] === '') && delete data[k]); if (Object.keys(data).length) items.push(Object.assign({ type, person, data }, extra || {})); };
    const pers = (a, b) => (fnum(a) && fnum(b) ? 'AB' : fnum(b) ? 'B' : 'A');
    const amt = (a, b) => (fnum(a) || 0) + (fnum(b) || 0) || undefined;
    const shareA = (a, b) => { const x = fnum(a) || 0, y = fnum(b) || 0; return x && y ? Math.round(x / (x + y) * 100) : undefined; };
    for (let i = 0; i < 7; i++) { const b = 1401 + i * 5; const cr = v['A.' + b]; if (!cr) continue; const ia = v['N.' + (b + 3)], ib = v['N.' + (b + 4)]; push('consumerLoan', pers(ia, ib), { creancier: cr, relation: v['A.' + (b + 1)], dette: fnum(v['N.' + (b + 2)]), interets: amt(ia, ib) }, { shareA: shareA(ia, ib) }); }
    for (let i = 0; i < 8; i++) { const b = 1436 + i * 4; const co = v['A.' + b]; if (!co) continue; const pa = v['N.' + (b + 2)], pb = v['N.' + (b + 3)]; push('insurance', pers(pa, pb), { compagnie: co, risque: v['A.' + (b + 1)], prime: amt(pa, pb) }, { shareA: shareA(pa, pb) }); }
    for (let i = 0; i < 2; i++) { const b = 1503 + i * 5; const co = v['A.' + b]; if (!co) continue; const pa = v['N.' + (b + 3)], pb = v['N.' + (b + 4)]; push('prevoyance', pers(pa, pb), { compagnie: co, debut: isoDate(v['D.' + (b + 1)]), fin: isoDate(v['D.' + (b + 2)]), montant: amt(pa, pb) }, { shareA: shareA(pa, pb) }); }
    for (let i = 0; i < 4; i++) { const b = 1529 + i * 5; const ca = v['A.' + b]; if (!ca) continue; const pa = v['N.' + (b + 3)], pb = v['N.' + (b + 4)]; push('epargneLogement', pers(pa, pb), { caisse: ca, souscripteur: v['F.' + (b + 1)], debut: isoDate(v['D.' + (b + 2)]), montant: amt(pa, pb) }, { shareA: shareA(pa, pb) }); }
    for (let i = 0; i < 6; i++) { const b = 1615 + i * 3; const be = v['A.' + b]; if (!be) continue; const pa = v['N.' + (b + 1)], pb = v['N.' + (b + 2)]; push('don', pers(pa, pb), { beneficiaire: be, montant: amt(pa, pb) }); }
    const yAvail = String(v['D.1051'] || '').match(/(\d{4})/); const habit = { habitation: 'Eigenheim', numero: v['A.1049'], rue: v['A.1050'], localite: v['A.1048'], annee: yAvail ? +yAvail[1] : undefined, dispo: isoDate(v['D.1051']) || undefined };
    [1033, 1038, 1043].forEach((b) => { const bk = v['A.' + b]; if (!bk) return; const ia = v['N.' + (b + 3)], ib = v['N.' + (b + 4)]; push('homeLoan', pers(ia, ib), Object.assign({ banque: bk, relation: v['A.' + (b + 1)], dette: fnum(v['N.' + (b + 2)]), interets: amt(ia, ib) }, habit), { shareA: shareA(ia, ib) }); });
    if (amt(v['N.1605'], v['N.1606'])) push('regCompl', pers(v['N.1605'], v['N.1606']), { montant: amt(v['N.1605'], v['N.1606']) }, { shareA: shareA(v['N.1605'], v['N.1606']) });
    if (amt(v['N.1501'], v['N.1502'])) push('volontaire', pers(v['N.1501'], v['N.1502']), { montant: amt(v['N.1501'], v['N.1502']) });
    if (v['A.1716'] || fnum(v['N.1722'])) push('childcare', 'AB', { prestataire: v['A.1716'], mensuel: fnum(v['N.1718']), mois: fnum(v['N.1720']), annuel: fnum(v['N.1722']) }, { shareA: 50 });
    if (amt(v['N.0605'], v['N.0606'])) push('liberal', pers(v['N.0605'], v['N.0606']), { activite: 'Freiberufliche Tätigkeit (Vorjahr)', recettes: amt(v['N.0605'], v['N.0606']), depenses: amt(v['N.0609'], v['N.0610']) });
    if (amt(v['N.0501'], v['N.0502'])) push('commercial', pers(v['N.0501'], v['N.0502']), { activite: 'Gewerbebetrieb (Vorjahr)', recettes: amt(v['N.0501'], v['N.0502']), depenses: 0 });
    ['A', 'B'].forEach((p, i) => { const fd = fnum(v['N.' + (i ? '0748' : '0747')]); const lieu = v['A.' + (i ? '0752' : '0751')]; const brut = amt(v['N.' + (i ? '0702' : '0701')]); if (brut || lieu) push('salary', p, { employer: 'Arbeitgeber (Vorjahr)', lieu, fd }); });
    if (fnum(v['N.1001']) || fnum(v['N.1002'])) push('note', 'A', { text: `Vorjahr: Mieteinkünfte ${eur(amt(v['N.1001'], v['N.1002']))} – bitte Anlage 190/210 des Vorjahres ebenfalls hochladen.` });
    return { docType: `Steuererklärung ${year || 'Vorjahr'} (Vordruck 100, ausgefülltes PDF)`, issuer: 'ACD', year, summary: `${Object.keys(v).length} ausgefüllte Formularfelder exakt gelesen.`, household: hh, items, warnings: [] };
  }
  function mapForm190(v, year) {
    const txt = (k) => { const x = v[k]; return x === undefined || x === null ? '' : String(x).trim(); };
    // Der Abschreibungssatz steht im Vordruck oft als Bruchteil (0,02) statt in Prozent (2): intern immer Prozent, die Schreibweise wird gemerkt
    const rawRates = [fnum(v['A.p3352']), fnum(v['A.p3358'])].filter((x) => x); const frac = rawRates.length > 0 && rawRates.every((x) => x < 1); const pct = (x) => { const n = fnum(x); return n && n < 1 ? Math.round(n * 1e6) / 1e4 : n; };
    const d = { numero: txt('A.p1100'), adresse: [txt('A.p1100'), txt('A.p1101')].filter(Boolean).join(' '), etage: txt('A.0102') || txt('A.0120'), cp: txt('A.p1103'), localite: txt('A.p1104'), cadastre: txt('A.p1106'), acheve: isoDate(v['D.p1107']), achete: isoDate(v['D.p1108']), premiereLocation: isoDate(v['D.p1111']), mois: 12,
      prix: fnum(v['A.p2209']), fraisActe: fnum(v['A.p2210']), terrain: fnum(v['A.p2212']), tvaRemb: fnum(v['A.p2214']),
      amortDesignation: txt('A.p3351'), amortBase: fnum(v['A.p3353']) || fnum(v['A.p2216']) || fnum(v['A.p2208']), amortRate: pct(v['A.p3352']), amort2Desc: txt('A.p3357'), amort2Base: fnum(v['A.p3359']), amort2Rate: pct(v['A.p3358']),
      loyers: fnum(v['A.p2218']), garages: fnum(v['A.p2220']), chargesLoc: fnum(v['A.p2222']), banque: txt('A.p4403'), relation: txt('A.p4404'), dette: fnum(v['A.p4405']), interets: fnum(v['A.p4406']), gerance: fnum(v['A.p4425']), impotFoncier: fnum(v['A.p4428']), quotePart: fnum(v['A.p3355']) || 100 };
    if (frac) d.tauxFraction = true;
    // freie Zeilen unter „Sonstige Kosten“: Grundsteuer dorthin, wo sie hingehört
    [['A.p4431', 'A.p4432'], ['A.p4435', 'A.p4436']].forEach(([a, b]) => { const n = fnum(v[b]); if (!n) return; if (/foncier|grundsteuer/i.test(txt(a))) d.impotFoncier = (d.impotFoncier || 0) + n; else { d.autresF = (d.autresF || 0) + n; if (txt(a)) d.autresFDesc = txt(a); } });
    // unveränderliche Blöcke wörtlich mitnehmen: Aktennummer, Steuerbüro, Name, Kaufpreis bei Kauf vom Plan (200–207), Eigentümer (113–118), unentgeltlich abgetretener Anteil
    const form = {}; const keep = ['F.1', 'A.p1Bureau_Imposition', 'A.p1NomContribuable', 'A.p1112', 'A.p2200', 'A.p2201', 'A.p2202', 'A.p2203', 'A.p2204', 'A.p2205', 'A.p2206', 'A.p2207', 'A.p2215'];
    for (let n = 113; n <= 118; n++) keep.push('A.' + n, 'F.p1' + n, 'A.p1' + n + 'a', 'A.p1' + n + 'b', 'A.p1' + n + 'c', 'A.p1' + n + 'd');
    keep.forEach((k) => { if (txt(k)) form[k] = txt(k); }); if (Object.keys(form).length) d.form = form;
    Object.keys(d).forEach((k) => (d[k] === undefined || d[k] === '') && delete d[k]);
    // Anteil der ersten Person: Zeile mit ihrer Matrikelnummer, sonst erste Zeile
    const dg = (x) => String(x || '').replace(/\D/g, ''); const mA = dg(S.hh.A && S.hh.A.matricule); let shareA = 50; const rows = [113, 114].map((n) => ({ m: dg(v['F.p1' + n]), q: fnum(v['A.p1' + n + 'a']) || fnum(v['A.p1' + n + 'b']) }));
    if (rows[0].q && rows[1].q) shareA = (mA && rows[1].m === mA) ? rows[1].q : rows[0].q;
    const single = !(rows[0].q && rows[1].q) && !txt('A.114');
    const once = []; if (fnum(v['T.p3324'])) once.push(`Reparaturen ${eur(fnum(v['T.p3324']))} aus ${year || 'dem Vorjahr'} sind einmalig und nicht übernommen.`);
    /* Haushalt aus der Anlage herleiten (falls kein Vordruck 100 des Vorjahres vorliegt): Aktennummer, Steuerbüro und die Eigentümer mit Matrikelnummer.
       Stehen unter „Name des Steuerpflichtigen“ beide Eigentümer, wird das Paar zusammen veranlagt – Reihenfolge wie dort. Nur leere Felder werden gefüllt. */
    const household = {}; { const split = (full) => { const w = String(full || '').trim().split(/\s+/).filter(Boolean); return w.length > 1 ? { prenom: w[0], nom: w.slice(1).join(' ') } : { nom: w[0] || '' }; }; const nz = (x) => nrm(x).replace(/\s+/g, '');
      const own = [113, 114].map((n) => ({ name: txt('A.' + n), m: dg(v['F.p1' + n]) })).filter((o) => o.name); const tp = txt('A.p1NomContribuable'); const parts = tp.split(/\s*(?:\/|&| et | und |;)\s*/i).map((x) => x.trim()).filter(Boolean);
      const inTp = (o) => { const a = nrm(o.name).split(' ').filter((w) => w.length > 1); return a.length > 0 && a.every((w) => (' ' + nrm(tp) + ' ').includes(' ' + w + ' ')); };
      if (txt('F.1')) household.dossier = txt('F.1'); if (txt('A.p1Bureau_Imposition')) household.bureau = txt('A.p1Bureau_Imposition');
      if (own.length === 2 && parts.length === 2 && own.every(inTp)) { const first = nz(parts[0]); const ord = nz(own[1].name) === first || (first.includes(nz(own[1].name)) && !first.includes(nz(own[0].name))) ? [own[1], own[0]] : own;
        household.A = Object.assign(split(ord[0].name), { matricule: ord[0].m }); household.B = Object.assign(split(ord[1].name), { matricule: ord[1].m }); household.regime = 'married'; household.collective = true; household.etatCivil = 'marie'; household.from = 'annexe'; }
      else if (own.length >= 1 && parts.length === 1) { const me = own.find(inTp); if (me) household.A = Object.assign(split(me.name), { matricule: me.m }); } }
    return { docType: `Anlage 190/210 ${year || 'Vorjahr'} (ausgefülltes PDF)`, issuer: 'ACD', year, summary: `Mietobjekt ${d.adresse || ''}: Kaufdaten, Eigentümer${d.amort2Base ? ', beide Abschreibungen' : ' und Abschreibung'} übernommen; Miete, Zinsen und Kosten als Vorjahreswerte vorgemerkt.`, household, items: [{ type: 'rental', person: single ? 'A' : 'AB', shareA: single ? undefined : shareA, data: d }], warnings: once };
  }
  function prevPromptExtra() {
    return `\n\nWICHTIG: Dies ist eine Steuererklärung oder ein Steuerbescheid aus einem VORJAHR. Ziel ist, die Stammdaten für 2025 zu übernehmen:
- household vollständig: A und B je {nom, prenom, matricule (13 Ziffern), lieuNaissance, profession, tel, email}, adresse {numero, rue, cp, localite, pays}, dossier (Aktennummer), bureau (Steuerbüro), etatCivil [celibataire|marie|divorce|veuf], regime [single|married|partners|cohab], collective (bool), children: [{nom, prenom, matricule, naissance (YYYY-MM-DD)}].
- items: nur WIEDERKEHRENDE Verträge und Objekte (consumerLoan, homeLoan inkl. annee = Jahr der Verfügbarkeit, insurance, prevoyance, epargneLogement, regCompl, don, childcare, rental mit Adresse, Kaufdaten, AfA-Basis und -Satz, banque), dazu salary nur mit employer/lieu/fd. Beträge des Vorjahres übernehmen.
- year = Steuerjahr des Dokuments.`;
  }
  async function onPrevFiles(files) {
    const list = Array.from(files || []); if (!list.length) return;
    if (window.WIZ && window.WIZ.onPrevStart) window.WIZ.onPrevStart(); else if (UI.tab !== 'dokumente') go('dokumente');
    for (const file of list) {
      /* dieselbe Datei noch einmal: gleicher Name – oder ein Vorjahresformular, dessen Datei noch nicht im Programm liegt und das genau gleich groß ist (unter anderem Namen neu hochgeladen, damit die Beleganzeige es zeigen kann) */
      const again = S.docs.find((d) => d.prev && d.name === file.name && (d.size === undefined || d.size === file.size)) || S.docs.find((d) => d.prev && !d.kept && d.size !== undefined && d.size === file.size); if (again && again.name !== file.name) again.name = file.name;
      const doc = again || { id: uid(), name: file.name, size: file.size, added: new Date().toISOString(), prev: true, step: 'prev' }; Object.assign(doc, { status: 'liest …', error: '', summary: '', warnings: [], hhFilled: 0 }); if (!again) S.docs.push(doc); render();
      try {
        let res = null; const isPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name);
        if (isPdf) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const v = await readFormFields(bytes.slice(0));
          const yr = (file.name.match(/20\d\d/) || [])[0] || '';
          if (v && Object.keys(v).length >= 8) {
            if (Object.keys(v).some((k) => /^A\.p1101|^A\.p2209|^A\.p2218/.test(k))) res = mapForm190(v, yr);
            else if (v['A.0101'] || v['F.0105'] || v['A.0103']) res = mapForm100(v, yr);
          }
        }
        if (!res) {
          UI.stepHintFor = null; const exact = isPdf ? await tryCert(file, {}) : null;
          if (exact) { const ty = exact.items && exact.items[0] && exact.items[0].type; const stepKey = (WSTEPS.find((x) => (x.types || []).includes(ty)) || {}).k || 'check'; if (!again) S.docs = S.docs.filter((d) => d !== doc); await readCurrent(file, stepKey); continue; }
        }
        if (!res) {
          if (!CAP.sample) throw new Error('Kein ausfüllbares ACD-PDF erkannt. Für Scans/Fotos der Vorjahreserklärung wird die KI benötigt (API-Schlüssel unter Einstellungen) – oder Daten im nächsten Schritt von Hand eintragen.');
          const maxImg = CAP.limits?.images?.maxCount || 0; let text = '', imgs = [];
          if (isPdf && CAP.sample.pdfNative) { res = await CAP.sample.json(extractionPrompt(file.name, '') + prevPromptExtra(), { pdf: file }); }
          else {
            if (isPdf) { const r = await pdfToInputs(file, Math.min(maxImg, 6)); text = r.text; imgs = r.imgs; }
            else { if (!maxImg) throw new Error('Bilder können in dieser Ansicht nicht ausgewertet werden.'); imgs = [await imageToBlob(file)]; }
            const opts = { modelTier: 'complex' }; if (imgs.length) opts.images = imgs;
            res = await CAP.sample.json(extractionPrompt(file.name, text) + prevPromptExtra(), opts);
          }
        }
        applyExtraction(doc, res, true);
        if (doc.prev) keepFile(doc, file);      /* auch das Formular des Vorjahres bleibt im Programm: Die Beleganzeige zeigt es bei übernommenen Werten (Kaufdaten, Abschreibung, Einzugsdatum) */      /* auch das Formular des Vorjahres bleibt im Programm: Die Beleganzeige zeigt es bei übernommenen Werten (Kaufdaten, Abschreibung, Einzugsdatum) */
        if (S.items.some((i) => i.type === 'rental')) S.items = S.items.filter((i) => !(i.type === 'note' && i.prevYear && /Mieteinkünfte/.test(i.data?.text || '')));
        const its = S.items.filter((i) => i.docId === doc.id).length;
        doc.summary = (doc.summary ? doc.summary + ' ' : '') + `${doc.hhFilled || 0} Stammdaten ergänzt, ${its} ${its === 1 ? 'Eintrag' : 'Einträge'} als Vorlage angelegt.`;
      } catch (e) { doc.status = 'Fehler'; doc.error = errText(e); }
      touch(); render();
    }
    try { dropRedundant(); } catch (e) { /* Belege bleiben */ }
    try { resettleHolders(); } catch (e) { /* Zuordnung bleibt offen */ }      /* Personen und Kinder aus dem Vorjahr sind jetzt bekannt: schon gelesene Belege richtig zuordnen */
  }
  async function onFormFiles(files) {
    for (const f of Array.from(files || [])) { const b = new Uint8Array(await f.arrayBuffer()); const nm = f.name.toLowerCase(); const lang = S.settings.lang === 'F' ? 'f' : 'd'; if (/190/.test(nm)) UI.forms[`190-210${lang}-2025.pdf`] = b; else UI.forms[`100${lang}-2025.pdf`] = b; }
    initFormTab();
  }
  function go(tab) { const map = { haushalt: 'hh', belege: 'check', start: 'check', dokumente: null }; const k = map[tab]; if (k) { const i = WSTEPS.findIndex((s) => s.k === k); if (i >= 0) { wizGo(i, true); return; } } render(); }

  // ---------- Start ----------
  async function initCaps() {
    if (!window.claude || !window.claude.use) { setupApi(); setSaveState('in diesem Browser'); render(); setTimeout(readUnknown, 4000); return; }
    const [db, user, sample, downloads] = await Promise.all(['db', 'user', 'sample', 'downloads'].map((n) => window.claude.use(n).catch(() => null)));
    CAP.sample = sample; CAP.native = !!sample; CAP.downloads = downloads; CAP.db = db; CAP.user = user; CAP.dbTried = true; if (!sample) setupApi();
    if (sample) { try { CAP.limits = await sample.limits(); } catch (e) { CAP.limits = null; } }
    if (db && user) {
      try {
        CAP.uid = await user.id();
        if (CAP.uid) {
          const timer = new Promise((res) => setTimeout(() => res('timeout'), 10000));
          const snap = await Promise.race([db.collection('data/users/' + CAP.uid).doc('steuer2025').get(), timer]);
          if (snap && snap !== 'timeout' && snap.exists) { const remote = JSON.parse(snap.data().json || '{}'); if (remote && remote.v && (!S.updated || (remote.updated || '') >= (S.updated || ''))) S = Object.assign(defaultState(), remote); setSaveState('gespeichert'); }
          else if (S.updated) saveRemote(); else setSaveState('gespeichert');
        }
      } catch (e) { setSaveState('nur in diesem Browser'); }
    } else setSaveState('nur in diesem Browser');
    render();
  }
  // Leser, die allein mit dem gespeicherten Text eines Belegs auskommen
  function textRead(t, ocr) { OCRMODE = !!ocr; return readDividendList(t) || readPagewise(String(t).split(/\n?--- Seite \d+ ---\n?/).filter((x) => x.trim())) || readOnePage(t); }
  /* Die Reihenfolge der Belege darf keine Rolle spielen: Wird eine Person oder ein Kind erst durch einen späteren Beleg bekannt (Vorjahres-Anlage, Rechnung der Maison relais),
     werden Belege, deren Inhaber vorher niemandem zugeordnet werden konnte, aus dem gespeicherten Text noch einmal zugeordnet. Von Hand geänderte Einträge bleiben. */
  const hhSig = () => JSON.stringify([['A', 'B'].map((p) => [S.hh[p] && S.hh[p].nom, S.hh[p] && S.hh[p].prenom, S.hh[p] && S.hh[p].matricule]), S.hh.regime, (S.children || []).map((k) => [k.prenom, k.matricule])]);
  function resettleHolders() {
    const OPEN = /konnte keiner Person|Wof[üu]r ist dieser Kredit|wof[üu]r dieser Kredit ist/;      /* Inhaber unbekannt – oder Kredit, der zu keiner Restschuld des Vorjahres passte */
    const tplLoan = S.items.some((i) => (i.type === 'homeLoan' || i.type === 'consumerLoan' || i.type === 'rental') && (i.prevYear || i.tplYear) && !i.disabled); const unproven = (d) => tplLoan && /^Zinsbescheinigung/.test(d.docType || '') && !/^Gelesen und rechnerisch geprüft/.test(d.summary || '');      /* Zinsbescheinigung, die vor der Erklärung des Vorjahres gelesen wurde */
    const todo = S.docs.filter((d) => !d.prev && d.text && !/^(liest|OCR)/.test(d.status || '') && ((d.warnings || []).some((w) => OPEN.test(w)) || unproven(d)) && !S.items.some((i) => i.docId === d.id && i.edited)); let n = 0;
    todo.forEach((d) => { try { const stp = WSTEPS.find((x) => x.k === d.step); UI.stepHintFor = (stp && stp.hint) || null; const res = textRead(d.text, d.ocr); if (!res || !Array.isArray(res.items) || !res.items.length) return; const before = (d.warnings || []).filter((w) => OPEN.test(w)).length, after = (res.warnings || []).filter((w) => OPEN.test(w)).length; if (after >= before && !(unproven(d) && res._verified)) return; const keepStep = d.step; detachItems(d.id); d.error = ''; applyExtraction(d, res); d.step = keepStep; n++; } catch (e) { /* Beleg bleibt, wie er ist */ } });
    if (n) { touch(); render(); } return n;
  }
  // Nach einem Programm-Update: Belege, die bisher nicht vollständig gelesen wurden und deren Datei auf dem Gerät liegt, mit den verbesserten Lesern neu lesen.
  // Nur ohne KI, und nur wenn danach alles rechnerisch aufgeht; von Hand bestätigte oder geänderte Einträge bleiben unberührt.
  /* Belege, die dasselbe Mietobjekt ergänzen, bauen aufeinander auf (jeder merkt sich, was vor ihm da stand). Einzeln neu gelesen geht dabei Miete oder Honorar verloren.
     Deshalb: alle in umgekehrter Reihenfolge lösen, dann in der ursprünglichen Reihenfolge neu lesen. Klappt das bei einem Beleg nicht, bleibt alles, wie es war. */
  async function rereadRentalGroup(ids) {
    const docs = ids.map((id) => S.docs.find((x) => x.id === id)); if (docs.some((x) => !x || x.prev || S.items.some((i) => i.docId === x.id && i.edited))) return false;
    const snap = JSON.stringify(S.items); docs.slice().reverse().forEach((x) => detachItems(x.id)); let okAll = true;
    for (const x of docs) { let r = null; try { const stp = WSTEPS.find((w) => w.k === x.step); UI.stepHintFor = (stp && stp.hint) || null; const fx = x.kept ? await Files.get(x.id) : null; const tmp = { id: x.id }; const quick = x.ocr && x.text ? textRead(x.text, true) : null; r = quick && quick.items && quick.items.length ? quick : fx ? ((await tryCert(fx, tmp)) || (await offlineExtract(fx, tmp, null))) : (x.text ? textRead(x.text, x.ocr) : null); } catch (e) { r = null; }
      if (!r || r._heur || !(r._verified || !x.verified) || !((r.items || []).length || r._final)) { okAll = false; break; } applyExtraction(x, r); x.offline = true; }
    if (!okAll) { S.items = JSON.parse(snap); return false; } return true;
  }
  // ---------- Alles herunterladen: alle gespeicherten Belege, die Projektdatei und eine Belegliste in EINER ZIP-Datei (ohne Zusatzbibliothek, unkomprimiert) ----------
  const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRCT[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zipStore(files) {
    const enc = new TextEncoder(); const parts = [], cen = []; let off = 0; const now = new Date(); const dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), tm = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    files.forEach((f) => { const nm = enc.encode(f.name), crc = crc32(f.data), len = f.data.length;
      const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true); h.setUint32(18, len, true); h.setUint32(22, len, true); h.setUint16(26, nm.length, true); parts.push(new Uint8Array(h.buffer), nm, f.data);
      const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, len, true); c.setUint32(24, len, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true); cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + len; });
    const cs = cen.reduce((s, x) => s + x.length, 0); const e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }
  async function exportAll() {
    const enc = new TextEncoder(); const safe = (x) => String(x || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100); const files = [], idx = [], used = new Set(); let k = 0, miss = 0;
    for (const d of S.docs) { let f = null; try { f = d.kept ? await Files.get(d.id) : null; } catch (e) { f = null; } k++; const ext = (String(d.name).match(/\.[A-Za-z0-9]{2,5}$/) || ['.pdf'])[0]; const stem = safe(String(d.name).replace(/\.[A-Za-z0-9]{2,5}$/, ''));
      let nm = `Belege/${String(k).padStart(2, '0')} ${safe(String(d.docType || 'Beleg').replace(/ · /g, ' - '))} (${stem})${ext}`; while (used.has(nm)) nm = nm.slice(0, -ext.length) + '_' + ext; used.add(nm);
      if (f) { files.push({ name: nm, data: new Uint8Array(await f.arrayBuffer()) }); idx.push(nm + '\t' + (d.summary || '')); } else { miss++; idx.push('(Datei liegt nicht auf diesem Gerät) ' + d.name + '\t' + (d.summary || '')); } }
    const n = files.length; files.push({ name: 'Projekt (zum Wiederladen).json', data: enc.encode(JSON.stringify(S)) }, { name: 'Belegliste.txt', data: enc.encode(idx.join('\r\n')) });
    const a = document.createElement('a'); a.href = URL.createObjectURL(zipStore(files)); a.download = `Steuererklaerung ${S.year || 2025} - alle Daten und Belege.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    flash(`Heruntergeladen: ${n} ${n === 1 ? 'Beleg' : 'Belege'}, die Projektdatei und die Belegliste in einer ZIP-Datei.${miss ? ' ' + miss + ' Belege fehlen darin, weil ihre Datei nicht auf diesem Gerät liegt.' : ''} Die ausgefüllten Formulare speicherst du im Schritt „Abgeben“.`, 'info');
  }
  // ---------- Anhang für die Steuerverwaltung: alle Belege neu benannt und nummeriert (ZIP) ----------
  /* Reihenfolge wie in der Erklärung; je Teil: Bezeichnung und Seite im Vordruck 100 */
  const ANH = { salary: ['Lohn', 'Seite 7'], self: ['Nebentaetigkeit', 'Seite 6'], rent: ['Vermietung', 'Anlage 190-210'], home: ['Eigenheim', 'Seite 10'], cap: ['Kapital', 'Seite 9 und Anlage 180'], ins: ['Versicherungen und Kredite', 'Seite 14'], vors: ['Vorsorge und Bausparen', 'Seite 15'], kids: ['Kinderbetreuung', 'Seite 17'], adv: ['Vorauszahlungen', 'Seite 19'], other: ['Sonstiges', ''] };
  const ANH_ORDER = ['salary', 'self', 'rent', 'home', 'cap', 'ins', 'vors', 'kids', 'adv'];
  const anhSect = (k) => ANH[k] || ANH.other;
  /* Dateinamen ohne Sonderzeichen: Portale und Windows kommen damit sicher zurecht */
  const plainName = (x) => String(x || '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[·–—]/g, '-').replace(/[^A-Za-z0-9 ._-]+/g, ' ').replace(/\s+/g, ' ').replace(/( - )+/g, ' - ').trim();
  function guessSect(name) { const n = String(name || '').toLowerCase(); return /divid|depot|kapital|wertpapier|steuerbescheinigung|broker|ertr[aä]gnis/.test(n) ? 'cap' : /lohn|salaire|remun|r[ée]mun|gehalt/.test(n) ? 'salary' : /miet|loyer|syndic|hausverwaltung/.test(n) ? 'rent' : /versicher|assur|pr[aä]mie/.test(n) ? 'ins' : /zins|pr[eê]t|kredit|darlehen/.test(n) ? 'home' : /kind|cr[eè]che|maison relais|betreuung/.test(n) ? 'kids' : 'other'; }
  /* Datei nur als Anhang: wird gespeichert, aber nicht ausgelesen – sie verändert keine Zahl und hält keinen Schritt offen */
  function addAttachments(files) {
    let n = 0; (files || []).forEach((f) => { if (!f || S.docs.some((d) => d.attach && d.name === f.name && d.size === f.size)) return; const doc = { id: uid(), name: f.name, size: f.size, added: new Date().toISOString(), step: 'save', status: 'fertig', attach: true, sect: guessSect(f.name), docType: 'Anhang (nicht ausgelesen)', summary: 'Nur als Anhang für die Steuerverwaltung – wird nicht ausgelesen.', warnings: [], error: '', reader: READER, verified: true }; S.docs.push(doc); keepFile(doc, f); n++; });
    if (n) { touch(); flash(`${n} ${n === 1 ? 'Datei' : 'Dateien'} als Anhang abgelegt (nicht ausgelesen).`, 'info'); } else render();
  }
  // ---------- Handeingabe im Formular → Angabe ----------
  /* Tippt man rechts in ein Feld, das 1:1 aus einer Angabe stammt, wird der Wert in die Angabe übernommen: Er zählt in der Rechnung und steht links im Schritt.
     Welche Angabe es ist, zeigt eine Probe: Angabe auf einen Prüfwert setzen – steht er danach genau in diesem Feld? Summen, Anteile und umgerechnete Felder bestehen die Probe nicht und bleiben reine Formular-Eingaben. */
  function setItemField(it, f, v) {
    deepSet(it, f, v); it.edited = true; it.editedF = Object.assign({}, it.editedF, { [f]: true }); it.y2025 = true;
    if (it.type === 'rental' && f === 'data.amortBase') { it.data.afaManual = true; delete it.data.afaAuto; } if (it.type === 'rental' && f === 'data.fraisActe') vefaRule(it);
    if (it.data && it.data.alt != null && (f === 'data.prime' || f === 'data.montant')) delete it.data.alt;
    if (it.type === 'rental' && Array.isArray(it.stale)) { const k = f.replace(/^data\./, ''); if (it.stale.includes(k)) it.stale = it.stale.filter((x) => x !== k); settleRental(it); }
  }
  const PROBE_N = 7654.32, PROBE_T = '\u2063Probe';
  function probeCases(kind, itemId, key, val) {
    const S0 = S;
    try {
      const x = Object.assign({}, S0, { items: JSON.parse(JSON.stringify(S0.items)) }); const it = x.items.find((i) => i.id === itemId); if (!it || !it.data) return null; it.data[key] = val; if (Array.isArray(it.stale)) it.stale = it.stale.filter((k) => k !== key);
      S = x; S = effState(); const e = S.items.find((i) => i.id === itemId); if (!e) return null;
      if (kind === '190') return E.cases190(e, x, E.rental(e));
      const r = {}; for (const sc of scopes()) { const o = E.compute(S, sc); Object.keys(o.cases || {}).forEach((k) => { if (r[k] === undefined) r[k] = o.cases[k]; }); } return r;
    } catch (e) { return null; } finally { S = S0; }
  }
  function reverseOf(kind, field, itemId, isNum) {
    const want = isNum ? 'n' : 't', probe = isNum ? PROBE_N : PROBE_T; let cands = [];
    if (kind === '190') cands = S.items.filter((i) => i.id === itemId);
    else { const m = /\.(\d{2})\d{2}$/.exec(String(field)); const page = m ? +m[1] : 0; const types = new Set(); WSTEPS.forEach((st) => { if ((st.pages || []).includes(page)) (st.types || []).forEach((t) => types.add(t)); }); cands = S.items.filter((i) => !i.disabled && i.data && (!types.size || types.has(i.type))); }
    for (const it of cands) { for (const f of ((TYPES[it.type] || {}).fields || [])) { if (f[2] !== want || /\./.test(f[0])) continue; const c = probeCases(kind, it.id, f[0], probe); if (!c) continue; const v = c[field]; if (isNum ? typeof v === 'number' && Math.abs(v - PROBE_N) < 0.005 : v === PROBE_T) return { id: it.id, k: f[0], label: f[1] }; } }
    return null;
  }
  function formInput(kind, field, value, itemId, onlyEmpty) {
    const isNum = typeof value === 'number'; if (isNum ? !isFinite(value) : (typeof value !== 'string' || !value.trim())) return null;
    const hit = reverseOf(kind, field, itemId, isNum); if (!hit) return null; const it = S.items.find((i) => i.id === hit.id); if (!it) return null;
    const cur = it.data[hit.k]; const empty = cur === undefined || cur === null || cur === '' || (Array.isArray(it.stale) && it.stale.includes(hit.k)); if (onlyEmpty && !empty) return null;
    setItemField(it, 'data.' + hit.k, value); touch(); render(); return { label: ((TYPES[it.type] || {}).label || 'Angabe') + ' · ' + hit.label };
  }
  /* Beim Start: Beträge, die früher nur ins Formular getippt wurden und zu einer noch leeren Angabe gehören, nachträglich übernehmen (vorher zählten sie nirgends mit). Jeder Wert wird nur einmal geprüft. */
  function adoptFormEdits() {
    let n = 0; const tried = Object.assign({}, S.fix && S.fix.formTried); let seen = 0;
    const run = (kind, store, itemId, tag) => { if (!store || !store.manual || !store.v) return; const ks = Object.keys(store.manual).filter((k) => typeof store.v[k] === 'number' && store.v[k]); if (ks.length > 12) return;
      ks.forEach((k) => { const id = tag + '|' + k; if (tried[id] === store.v[k]) return; tried[id] = store.v[k]; seen++; const r = formInput(kind, k, store.v[k], itemId, true); if (r) { delete store.manual[k]; n++; } }); };
    Object.keys(S.annex || {}).forEach((id) => run('190', S.annex[id], id, id)); Object.keys(S.forms || {}).forEach((sc) => run('100', S.forms[sc], null, sc));
    if (seen) { S.fix = Object.assign({}, S.fix, { formTried: tried }); touch(); } if (n) { render(); if (window.FormSync) window.FormSync(); } return n;
  }
  /* Welche Felder bestimmt jeder Beleg? Je Beleg zweimal rechnen (Werte etwas höher, etwas tiefer) und mit dem jetzigen Stand vergleichen */
  function fieldsByDoc() {
    const S0 = S; const out = {};
    const snap = () => { const S1 = S; const raw = S; S = effState(); try { const r = {}; for (const sc of scopes()) { const o = E.compute(S, sc); Object.keys(o.cases || {}).forEach((k) => { if (/^N\.\d{4}$/.test(k) && r['100|' + k] === undefined) r['100|' + k] = JSON.stringify(o.cases[k]); }); } S.items.filter((i) => i.type === 'rental' && !i.disabled).forEach((it) => { const c = E.cases190(it, raw, E.rental(it)); Object.keys(c).forEach((k) => { if (/^A\.p\d{4}$/.test(k) && typeof c[k] === 'number') r['190|' + k] = JSON.stringify(c[k]); }); }); return r; } finally { S = S1; } };
    try { const base = snap(); S0.docs.forEach((d) => { const hit = new Set(); [1, -1].forEach((m) => { const x = stateNudged(S0, d.id, m); if (!x) return; S = x; let r = null; try { r = snap(); } catch (e) { r = null; } S = S0; if (r) Object.keys(base).forEach((k) => { if (r[k] !== base[k]) hit.add(k); }); }); if (hit.size) out[d.id] = Array.from(hit).sort(); }); } finally { S = S0; }
    return out;
  }
  /* Alle Belege in EINER PDF-Datei: vorn ein Verzeichnis (Nummer, Beleg, Felder, ab Seite), dahinter die Belege in derselben Reihenfolge wie im ZIP.
     Für Portale, die nur einzelne Dateien oder keine ZIP-Dateien annehmen. PDFs werden seitenweise übernommen, Fotos (JPG/PNG) auf ein A4-Blatt gesetzt. */
  /* Vorgaben von MyGuichet (30.12.2026 am Vorgang selbst gesehen): höchstens 20 Anlagen, jede Datei unter 15 MB. */
  const PORTAL = { maxFiles: 20, maxBytes: 15e6, target: 11.5e6, hard: 14.3e6 };
  async function attachmentsPdf(files, head, miss) {
    const L = window.PDFLib; if (!L) { flash('Die PDF-Bibliothek ist nicht geladen.', 'warn'); return; }
    flash('Belege werden zu PDF-Dateien zusammengefügt …', 'info');
    const A4 = [595.28, 841.89], PER = 26; let bad = 0, pagesAll = 0;
    /* ein Teil: Verzeichnis vorn, dahinter die Belege; list = [{ f, no }] */
    async function build(list, label) {
      const out = await L.PDFDocument.create(); const font = out.embedStandardFont(L.StandardFonts.Helvetica), bold = out.embedStandardFont(L.StandardFonts.HelveticaBold); const okCh = new Map();
      const safe = (t) => Array.from(String(t == null ? '' : t)).map((ch) => { if (!okCh.has(ch)) { let ok = true; try { font.encodeText(ch); } catch (e) { ok = false; } okCh.set(ch, ok); } return okCh.get(ch) ? ch : (ch === '\u2013' || ch === '\u2014' ? '-' : '?'); }).join('');
      const fit = (t, f, size, w) => { let x = safe(t); if (f.widthOfTextAtSize(x, size) <= w) return x; while (x.length > 3 && f.widthOfTextAtSize(x + '…', size) > w) x = x.slice(0, -1); return x + '…'; };
      const nIdx = Math.max(1, Math.ceil(list.length / PER)); const idxPages = []; for (let i = 0; i < nIdx; i++) idxPages.push(out.addPage(A4)); const rows = []; let failed = 0;
      for (const it of list) {
        const f = it.f; const start = out.getPageCount() + 1; let added = 0;
        try {
          if (f.ext === '.pdf') { const src = await L.PDFDocument.load(f.data, { ignoreEncryption: true, updateMetadata: false }); const pages = await out.copyPages(src, src.getPageIndices()); pages.forEach((pg) => { out.addPage(pg); added++; }); }
          else if (/^\.(jpe?g|png)$/.test(f.ext)) { const img = f.ext === '.png' ? await out.embedPng(f.data) : await out.embedJpg(f.data); const pg = out.addPage(A4); const k = Math.min((A4[0] - 40) / img.width, (A4[1] - 60) / img.height, 1.5); pg.drawImage(img, { x: (A4[0] - img.width * k) / 2, y: (A4[1] - img.height * k) / 2, width: img.width * k, height: img.height * k }); added = 1; }
        } catch (e) { added = 0; }
        if (!added) { failed++; rows.push({ it, start: 0, n: 0 }); continue; }
        rows.push({ it, start, n: added });
        /* kleine Kennzeichnung am unteren Rand der ersten Seite: welcher Beleg das ist */
        try { const pg = out.getPage(start - 1); const { width } = pg.getSize(); const lab = fit(`Anlage ${String(it.no).padStart(2, '0')} - ${f.name.replace(/^\d+\s+/, '').replace(/\.[A-Za-z0-9]+$/, '')}`, font, 6.5, width - 24); const tw = font.widthOfTextAtSize(lab, 6.5); pg.drawRectangle({ x: 10, y: 4, width: tw + 6, height: 10, color: L.rgb(1, 1, 1), opacity: 0.85 }); pg.drawText(lab, { x: 13, y: 7, size: 6.5, font, color: L.rgb(0.25, 0.25, 0.25) }); } catch (e) { /* ohne Kennzeichnung */ }
      }
      idxPages.forEach((pg, pi) => {
        let y = A4[1] - 56; const x0 = 40, wAll = A4[0] - 80;
        if (pi === 0) { pg.drawText(safe((head[0] || 'Anhang zur Einkommensteuererklärung') + (label ? ' – ' + label : '')), { x: x0, y, size: 13, font: bold }); y -= 18; pg.drawText(fit(head[1] || '', font, 10, wAll), { x: x0, y, size: 10, font }); y -= 14; pg.drawText(safe((head[2] || '') + ' · ' + list.length + (list.length === 1 ? ' Beleg' : ' Belege') + ' · ' + out.getPageCount() + ' Seiten'), { x: x0, y, size: 9, font, color: L.rgb(0.35, 0.35, 0.35) }); y -= 24; }
        else { pg.drawText(safe('Verzeichnis (Fortsetzung)'), { x: x0, y, size: 11, font: bold }); y -= 22; }
        pg.drawText('Nr.', { x: x0, y, size: 8, font: bold }); pg.drawText('Beleg', { x: x0 + 28, y, size: 8, font: bold }); pg.drawText('ab Seite', { x: x0 + wAll - 38, y, size: 8, font: bold }); y -= 5; pg.drawLine({ start: { x: x0, y }, end: { x: x0 + wAll, y }, thickness: 0.6, color: L.rgb(0.6, 0.6, 0.6) }); y -= 13;
        rows.slice(pi * PER, (pi + 1) * PER).forEach((r) => { const f = r.it.f; pg.drawText(String(r.it.no).padStart(2, '0'), { x: x0, y, size: 9, font: bold }); pg.drawText(fit(f.name.replace(/^\d+\s+/, '').replace(/\.[A-Za-z0-9]+$/, '').replace(/ - (Anlage 190 )?Feld(er)? .*$/, ''), font, 9, wAll - 80), { x: x0 + 28, y, size: 9, font }); pg.drawText(r.n ? String(r.start) : '-', { x: x0 + wAll - 30, y, size: 9, font }); y -= 11; pg.drawText(fit((f.sect ? f.sect + (f.felder ? ' · ' : '') : '') + (f.felder || '') + (r.n ? '' : ' · nicht eingefügt (Format)'), font, 7.5, wAll - 80), { x: x0 + 28, y, size: 7.5, font, color: L.rgb(0.35, 0.35, 0.35) }); y -= 15; });
      });
      return { bytes: await out.save(), pages: out.getPageCount(), failed, n: rows.filter((r) => r.n).length };
    }
    /* Aufteilen: der Reihe nach, je Teil höchstens ~11,5 MB an Belegen; wird ein Teil trotzdem zu groß, wird er halbiert */
    const all = files.map((f, i) => ({ f, no: i + 1 })); let groups = []; { let cur = [], sum = 0; all.forEach((it) => { const sz = it.f.data.length; if (cur.length && sum + sz > PORTAL.target) { groups.push(cur); cur = []; sum = 0; } cur.push(it); sum += sz; }); if (cur.length) groups.push(cur); }
    let results = []; for (let round = 0; round < 6; round++) { results = []; let again = false; const next = []; for (const g of groups) { const r = await build(g, ''); if (r.bytes.length > PORTAL.hard && g.length > 1) { const h = Math.ceil(g.length / 2); next.push(g.slice(0, h), g.slice(h)); again = true; } else { next.push(g); results.push(r); } } groups = next; if (!again) break; }
    if (groups.length > 1) { results = []; for (let i = 0; i < groups.length; i++) results.push(await build(groups[i], `Teil ${i + 1} von ${groups.length}`)); }
    const year = S.year || 2025; const names = results.map((r, i) => (results.length === 1 ? `Belege Steuererklaerung ${year}.pdf` : `Belege Steuererklaerung ${year} - Teil ${i + 1} von ${results.length}.pdf`)); let tooBig = 0;
    for (let i = 0; i < results.length; i++) { const r = results[i]; bad += r.failed; pagesAll += r.pages; if (r.bytes.length >= PORTAL.maxBytes) tooBig++; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' })); a.download = names[i]; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 8000); if (i < results.length - 1) await new Promise((res) => setTimeout(res, 900)); }
    S.attSaved = new Date().toISOString(); touch(); const mb = (n) => (n / 1e6).toFixed(1).replace('.', ',') + ' MB';
    flash(`Belege für MyGuichet gespeichert: <b>${results.length === 1 ? 'eine PDF-Datei' : results.length + ' PDF-Dateien'}</b> (${results.map((r, i) => esc(names[i]) + ' – ' + mb(r.bytes.length)).join('; ')}), zusammen ${results.reduce((n, r) => n + r.n, 0)} Belege auf ${pagesAll} Seiten.${results.length > 1 ? ' Erlaubt der Browser nur einen Download, die Frage nach „mehreren Dateien“ bestätigen.' : ''}${tooBig ? ' <b>' + tooBig + ' Datei(en) sind über 15 MB</b> – ein einzelner Beleg ist zu groß; ihn kleiner einscannen.' : ''}${bad ? ' ' + bad + ' Datei(en) ließen sich nicht einfügen (Format) – sie stehen im Verzeichnis und liegen im ZIP.' : ''}${miss ? ' ' + miss + ' Belege fehlen, weil ihre Datei nicht auf diesem Gerät liegt.' : ''}`, bad || miss || tooBig ? 'warn' : 'info');
  }
  async function exportAttachments(asPdf) {
    const enc = new TextEncoder(); let fields = {}; try { fields = fieldsByDoc(); } catch (e) { fields = {}; }
    /* Der Teil richtet sich nach den Feldern, die der Beleg bestimmt (ein Autokredit gehört zu Seite 14, auch wenn er beim Eigenheim abgelegt wurde); bei Gleichstand und ohne Felder nach dem Schritt, in dem er liegt */
    const bySect = (n) => (n >= 601 && n <= 699 ? 'self' : n >= 701 && n <= 799 ? 'salary' : n >= 901 && n <= 999 ? 'cap' : n >= 1021 && n <= 1099 ? 'home' : n >= 1401 && n <= 1499 ? 'ins' : n >= 1501 && n <= 1599 ? 'vors' : n >= 1701 && n <= 1799 ? 'kids' : '');
    const sectMemo = {}; const sectOf = (d) => { if (sectMemo[d.id]) return sectMemo[d.id]; const own = d.attach ? d.sect || 'other' : ANH[d.step] ? d.step : 'other'; let r = own; const fl = fields[d.id] || []; if (!d.attach && fl.length) { if (fl.some((x) => x.startsWith('190|'))) r = 'rent'; else { const cnt = {}; fl.forEach((x) => { const k = bySect(+x.slice(6)); if (k) cnt[k] = (cnt[k] || 0) + 1; }); const top = Math.max(0, ...Object.values(cnt)); const best = Object.keys(cnt).filter((k) => cnt[k] === top); if (best.length && !best.includes(own)) r = ANH_ORDER.find((k) => best.includes(k)) || own; } } return (sectMemo[d.id] = r); }; const rank = (d) => { const i = ANH_ORDER.indexOf(sectOf(d)); return i < 0 ? 99 : i; };
    const docs = S.docs.filter((d) => !d.prev).map((d, i) => ({ d, i })).sort((a, b) => rank(a.d) - rank(b.d) || Number(!!a.d.attach) - Number(!!b.d.attach) || a.i - b.i).map((x) => x.d);
    const files = [], used = new Set(), lines = []; let k = 0, miss = 0;
    const A = S.hh.A || {}, B = S.hh.B || {}; const who = [[A.nom, A.prenom].filter(Boolean).join(' '), S.hh.collective ? [B.nom, B.prenom].filter(Boolean).join(' ') : ''].filter(Boolean).join(' / ');
    lines.push(`Anhang zur Einkommensteuererklärung ${S.year || 2025} (Vordruck 100)`, who + (S.hh.dossier ? ` – Aktennummer ${S.hh.dossier}` : ''), `Erstellt am ${new Date().toLocaleDateString('de-LU')}`, '', 'Nr. | Datei | gehört zu | Felder | ursprünglicher Dateiname', '');
    for (const d of docs) {
      let f = null; try { f = d.kept ? await Files.get(d.id) : null; } catch (e) { f = null; } if (!f) { miss++; lines.push(`--  | (Datei liegt nicht auf diesem Gerät) | ${anhSect(sectOf(d))[0]} | | ${d.name}`); continue; }
      k++; const sk = sectOf(d); const [sect, page] = anhSect(sk); const ext = (String(d.name).match(/\.[A-Za-z0-9]{2,5}$/) || ['.pdf'])[0].toLowerCase(); const stem = String(d.name).replace(/\.[A-Za-z0-9]{2,5}$/, '').replace(/^(19|20)\d\d([-_. ]\d\d){0,2}[ _-]+/, '').replace(/_/g, ' ');
      const generic = d.attach || d.unknown || !d.docType || /Belege in einer Datei|ohne KI erkannt|^Beleg\b|^Info\b/.test(d.docType); const art = plainName(generic ? stem : String(d.docType).replace(/\(([^)]*)\)/g, '$1')).slice(0, 60).trim();
      const fl = fields[d.id] || []; const f100 = fl.filter((x) => x.startsWith('100|')).map((x) => x.slice(6).replace(/^0+/, '')), f190 = fl.filter((x) => x.startsWith('190|')).map((x) => fieldNo(x.slice(4)));
      const short = (arr) => arr.slice(0, 5).join(' ') + (arr.length > 5 ? ' usw' : ''); const det = [f100.length ? (f100.length === 1 ? 'Feld ' : 'Felder ') + short(f100) : '', f190.length ? 'Anlage 190 ' + (f190.length === 1 ? 'Feld ' : 'Felder ') + short(f190) : ''].filter(Boolean).join(' - ');
      let nm = `${String(k).padStart(2, '0')} ${plainName(sect)} - ${art}${det ? ' - ' + det : ''}`.slice(0, 120).trim() + ext; while (used.has(nm.toLowerCase())) nm = nm.slice(0, -ext.length) + ' b' + ext; used.add(nm.toLowerCase());
      files.push({ name: nm, data: new Uint8Array(await f.arrayBuffer()), ext, sect: sect + (page ? ', ' + page : ''), felder: [f100.length ? 'Vordruck 100: ' + f100.join(', ') : '', f190.length ? 'Anlage 190/210: ' + f190.join(', ') : ''].filter(Boolean).join('; ') || (d.attach ? 'Nachweis' : '') });
      lines.push(`${String(k).padStart(2, '0')}  | ${nm} | ${sect}${page ? ', ' + page : ''} | ${[f100.length ? 'Vordruck 100: ' + f100.join(', ') : '', f190.length ? 'Anlage 190/210: ' + f190.join(', ') : ''].filter(Boolean).join('; ') || (d.attach ? 'Nachweis' : '–')} | ${d.name}`);
    }
    if (!files.length) { flash('Kein Beleg ist auf diesem Gerät gespeichert – es gibt nichts für den Anhang.', 'warn'); return; }
    if (asPdf) { await attachmentsPdf(files, [lines[0], lines[1], lines[2]], miss); return; }
    const n = files.length; files.unshift({ name: '00 Verzeichnis der Anhaenge.txt', data: enc.encode('\ufeff' + lines.join('\r\n')) });
    const a = document.createElement('a'); a.href = URL.createObjectURL(zipStore(files)); a.download = `Anhang Steuererklaerung ${S.year || 2025}.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    S.attSaved = new Date().toISOString(); touch();
    flash(`Anhang heruntergeladen: ${n} ${n === 1 ? 'Beleg' : 'Belege'} und ein Verzeichnis in einer ZIP-Datei.${miss ? ' ' + miss + ' Belege fehlen darin, weil ihre Datei nicht auf diesem Gerät liegt.' : ''} Vor dem Hochladen bei MyGuichet die ZIP-Datei entpacken.`, 'info');
  }
  // ---------- Schritt 13: Einreichen bei MyGuichet (Ablauf nach den Anleitungen auf guichet.public.lu, Stand 30.12.2026) ----------
  // ---------- Mandatsvertrag (Vordruck 101) ----------
  /* Bei Zusammenveranlagung gehören zwei Unterschriften unter die Erklärung. Der PDF-Vorgang von MyGuichet holt nur eine ein und kann den Vorgang nicht an den Partner weitergeben
     (30.12.2026 am Vorgang gesehen: Menü nur „Ersetzen“, „Herunterladen“, „Bearbeiten“). Mit dem Mandatsvertrag unterschreibt die Person, die einreicht, auch für die andere.
     Das Programm füllt den amtlichen Vordruck aus den vorhandenen Angaben aus – drucken, beide unterschreiben, einscannen, als Anlage anhängen.
     agent = wer einreicht und elektronisch unterschreibt ('A' Steuerpflichtiger, 'B' Partner); die andere Person ist der Mandant. */
  function mandatValues(agent) {
    const hh = S.hh || {}; const A = hh.A || {}, B = hh.B || {}; const bev = agent === 'B' ? B : A, man = agent === 'B' ? A : B; const ad = hh.adresse || {}; const dig = (x) => String(x == null ? '' : x).replace(/\D/g, '');
    const pays = String(ad.pays || 'Luxembourg').toUpperCase(); const land = /LUXEMB/.test(pays) ? 'LUXEMBOURG' : /DEUTSCH|ALLEM|GERMAN/.test(pays) ? 'ALLEMAGNE' : /BELGI/.test(pays) ? 'BELGIQUE' : /FRAN[CK]/.test(pays) ? 'FRANCE' : pays;
    const d = new Date(); const datum = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`; const akte = dig(hh.dossier).slice(0, 11);
    const v = { 'F.1': akte, 'A.01': man.nom, 'A.02': man.prenom, 'F.0105': dig(man.matricule).slice(0, 13), 'F.0109': akte, 'A.05': ad.numero, 'A.06': ad.rue, 'A.07': ad.cp, 'A.08': ad.localite, 'A.09': land,
      'A.16': bev.nom, 'A.17': bev.prenom, 'A.18': ad.numero, 'A.19': ad.rue, 'A.20': ad.cp, 'A.21': ad.localite, 'A.22': land, 'D.23': String(S.year || 2025), 'A.24': ad.localite, 'D.25': datum, 'A.26': ad.localite, 'D.27': datum };
    Object.keys(v).forEach((k) => { if (v[k] === undefined || v[k] === null || String(v[k]).trim() === '') delete v[k]; else v[k] = String(v[k]); }); return v;
  }
  async function mandatPdf(agent) {
    if (!window.PdfFill || !window.PDFLib) throw new Error('Die PDF-Bibliothek ist nicht geladen.'); const r = await fetch('assets/101d-2023.pdf'); if (!r.ok) throw new Error('Der Vordruck 101 ließ sich nicht laden.');
    const res = await window.PdfFill.fillPdf(window.PDFLib, new Uint8Array(await r.arrayBuffer()), mandatValues(agent)); return res.bytes;
  }
  /* neues Fenster sofort beim Klick öffnen (sonst blockiert es der Browser), das PDF kommt hinein, sobald es erstellt ist */
  async function openMandat() {
    const win = window.open('', '_blank'); try { if (win && win.document) { win.document.title = 'Mandatsvertrag wird erstellt …'; win.document.body.innerHTML = '<p style="font:16px system-ui;padding:24px">Mandatsvertrag wird erstellt …</p>'; } } catch (e) { /* Fenster bleibt leer */ }
    try { const bytes = await mandatPdf(S.mandatBy === 'B' ? 'B' : 'A'); const blob = new Blob([bytes], { type: 'application/pdf' }); if (win) win.location.href = URL.createObjectURL(blob); else { await saveBlob(`Mandatsvertrag 101 - Steuerjahr ${S.year || 2025}.pdf`, blob); flash('Das neue Fenster wurde blockiert – der Mandatsvertrag wurde stattdessen gespeichert.', 'info'); } }
    catch (e) { if (win) { try { win.close(); } catch (x) { /* schon zu */ } } flash('Der Mandatsvertrag konnte nicht erstellt werden: ' + esc(e.message || e), 'warn'); }
  }
  function mandatBox() {
    const hh = S.hh || {}; const two = !!(hh.collective && hh.B && (hh.B.nom || hh.B.prenom)); if (!two) return ''; const nm = (p, fb) => esc([p && p.prenom, p && p.nom].filter(Boolean).join(' ') || fb); const by = S.mandatBy === 'B' ? 'B' : 'A';
    return `<h3>Vollmacht für die zweite Unterschrift</h3><p class="muted">Der PDF-Vorgang von MyGuichet nimmt nur eine Unterschrift. Mit dem Mandatsvertrag (Vordruck 101) unterschreibt die Person, die einreicht, auch für die andere: drucken, beide unterschreiben, einscannen, als Anlage anhängen.</p>
        <div class="btnrow"><label class="muted" style="align-self:center">Es reicht ein:</label><select data-mandatby><option value="A" ${by === 'A' ? 'selected' : ''}>${nm(hh.A, 'Steuerpflichtiger')}</option><option value="B" ${by === 'B' ? 'selected' : ''}>${nm(hh.B, 'Partner')}</option></select><button class="btn" data-act="mandat">Mandatsvertrag öffnen und drucken</button></div>`;
  }
  function vGuichet() {
    const two = !!(S.hh.collective && S.hh.B && (S.hh.B.nom || S.hh.B.prenom)); const pa = (S.hh.B && S.hh.B.prenom) || 'dein Ehepartner'; const rent = S.items.filter((i) => i.type === 'rental' && !i.disabled && !isRef(i)).length; const cap = S.items.some((i) => i.type === 'capital' && !i.disabled && ['dtt_div', 'dtt_other', 'nondtt'].includes((i.data || {}).kind));
    const forms = ['Vordruck 100'].concat(rent ? [`Anlage 190/210${rent > 1 ? ' (' + rent + ' Dateien)' : ''}`] : [], cap ? ['Anlage 180 (jedes Blatt)'] : []);
    const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
    return `<div class="need"><b>Das brauchst du</b><ul>
        <li>LuxTrust (App LuxTrust Mobile, Token oder Smartcard) oder den luxemburgischen Personalausweis mit Lesegerät${two ? ` – für dich und für ${esc(pa)}` : ''}.</li>
        <li>Die PDFs aus Schritt ${stepIndex('save') + 1}: ${forms.map(esc).join(', ')}.</li>
        <li>Die Belege als PDF aus Schritt ${stepIndex('save') + 1} („Belege für MyGuichet (PDF)“).</li></ul></div>
      <ol class="howto guichet">
        <li><b>Anmelden.</b> ${link('https://www.myguichet.lu', 'myguichet.lu')} öffnen, mit LuxTrust oder Personalausweis anmelden, den <b>privaten Bereich</b> wählen.</li>
        <li><b>Vorgang öffnen.</b> Direkt über diesen Link (so steht er auf Guichet.lu): <a href="https://redirect.myguichet.lu/procedure/init/?serviceType=ACD_FORM100_2025&amp;xlang=de" target="_blank" rel="noopener"><b>Einkommensteuererklärung für das Jahr 2025 – Vordruck 100 (Einreichung im PDF-Format)</b></a>. Nach dem Anmelden den privaten Bereich wählen. <b>Nicht</b> den Vorgang ohne den Zusatz „(Einreichung im PDF-Format)“ nehmen: Das ist der Assistent, der alles neu abfragt. Im Katalog gibt es außerdem je Jahr einen eigenen Eintrag – es muss 2025 sein.</li>
        <li><b>Hauptformular einsetzen.</b> Im Vorgang steht ein leeres Formular („Zu ergänzen und zu unterzeichnen“). Es über das Menü „…“ durch die gespeicherte Datei „Vordruck100_2025_….pdf“ ersetzen (aktualisieren) – nichts neu eintippen. Danach das Formular einmal öffnen und prüfen, dass die Werte drinstehen.</li>
        <li><b>Anlagen hinzufügen.</b> Unter „Anlage“ hochladen: die Datei(en) „Belege Steuererklaerung 2025 ….pdf“ aus Schritt ${stepIndex('save') + 1}${forms.length > 1 ? ` und ${forms.slice(1).map(esc).join(' und ')}` : ''}${two ? ' sowie den unterschriebenen Mandatsvertrag (siehe nächster Punkt)' : ''}. MyGuichet nimmt höchstens 20 Anlagen, jede unter 15 MB – deshalb die Belege als PDF, nicht einzeln und nicht als ZIP. Je Datei den vorgeschlagenen Anlagentyp kurz prüfen.</li>
        ${two ? `<li><b>Zweite Unterschrift (Zusammenveranlagung).</b> Der PDF-Vorgang nimmt nur <b>eine</b> elektronische Unterschrift und kann den Vorgang nicht an ${esc(pa)} weitergeben. Deshalb den <b>Mandatsvertrag (Vordruck 101)</b> aus Schritt ${stepIndex('save') + 1} drucken, beide unterschreiben, einscannen und als Anlage anhängen. Fragt die Steuerverwaltung später nach der zweiten Unterschrift, ist das der Nachweis.</li>` : ''}
        <li><b>Unterschreiben.</b> Beim Hauptformular auf „Unterschreiben“ klicken und mit LuxTrust bestätigen. Das Formular steht danach auf „Übermittelbar“. Eine Unterschrift von Hand auf Seite 20 ist bei MyGuichet nicht nötig.</li>
        <li><b>Übermitteln.</b> Auf „Übermitteln“ klicken und mit einem zweiten Klick auf „Übermitteln“ bestätigen.</li>
        <li><b>Bestätigung aufheben.</b> Es erscheint die Meldung, dass die Erklärung übermittelt ist, und es kommt eine E-Mail. Den Übermittlungsbeleg im privaten Bereich als PDF speichern.</li>
      </ol>
      <p class="muted">Ablauf und Schaltflächen so, wie sie am 30.12.2026 im PDF-Vorgang zu sehen waren. Die amtlichen Anleitungen zur Doppelunterschrift beschreiben nur den Assistenten; ob das Mandat im PDF-Vorgang verlangt wird, steht dort nicht. Bei Fragen: Steuerverwaltung, Telefon (+352) 247 53 000. ${link('https://guichet.public.lu/de/citoyens/fiscalite/declaration-impot-decompte/activite-professionnelle/declaration-revenus/declaration-impot-electronique.html', 'Amtliche Seite zur Abgabe')} · ${link('https://guichet.public.lu/de/citoyens/support/aide/tutoriels/fonctionnalites-cles/ajout-pieces.html', 'Anleitung: Anlagen hinzufügen')}</p>
      <p class="muted"><b>Frist: 31.12.2026.</b> Ohne LuxTrust geht es nur per Post: alles ausdrucken, Seite 20 von Hand unterschreiben${two ? ' (beide)' : ''} und ans Steuerbüro${S.hh.bureau ? ' ' + esc(S.hh.bureau) : ''} schicken – die Erklärung muss bis zum 31.12.2026 dort sein.</p>
      <div class="btnrow"><button class="btn ${S.filed ? '' : 'primary'}" data-act="filed">${S.filed ? '✓ Eingereicht am ' + new Date(S.filed).toLocaleDateString('de-LU') + ' – zurücknehmen' : 'Ich habe eingereicht'}</button></div>`;
  }
  // ---------- Beleg neben dem Formular: Klick auf ein ausgefülltes Feld zeigt links den Beleg, aus dem der Wert stammt (geteilter Bildschirm) ----------
  /* Herkunft ohne eigene Buchführung. Zu jedem gespeicherten Wert steht fest, welcher Beleg ihn zuletzt gesetzt hat (Eintrag angelegt oder ergänzt).
     Ein Beleg ist Quelle eines Feldes, wenn das Feld einen anderen Wert bekommt, sobald man NUR die Werte dieses Belegs ein wenig verändert:
     bei Beträgen 13 Cent mehr oder weniger, bei Texten ein unsichtbares Zeichen, das im Feld wieder auftauchen muss.
     So zählen Pauschalen, Freibeträge und überschrittene Höchstbeträge nicht als „aus dem Beleg“ – sie bleiben gleich, egal was auf dem Beleg steht.
     (Früher wurde der Beleg ganz weggelassen: Dabei verschwanden auch die Pauschalen, und die Belege wurden nacheinander statt einzeln weggelassen – fast jeder Beleg galt als Quelle.) */
  const MARK = '\u2063';
  const jeq = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
  /* Schreibweisen eines Betrags, wie er auf Belegen steht (1.234,56 · 1 234,56 · 1234,56 · 1,234.56 …) */
  function amountPats(n) { const a = Math.abs(n), f = a.toFixed(2), [i, c] = f.split('.'); const g = (sep) => i.replace(/\B(?=(\d{3})+(?!\d))/g, sep); return Array.from(new Set([g('.') + ',' + c, g(' ') + ',' + c, g('\u00a0') + ',' + c, g('\u202f') + ',' + c, i + ',' + c, g(' ') + '.' + c, g(',') + '.' + c, g("'") + '.' + c, i + '.' + c])); }
  /* Betrag als eigene Zahl: „50,00“ steht nicht in „1.250,00“ */
  function hasAmount(text, n) { const t = String(text || ''); if (!t || !(Math.abs(n) > 0)) return false; return amountPats(n).some((p) => { let i = -1; while ((i = t.indexOf(p, i + 1)) >= 0) { const a = t[i - 1] || ' ', b = t[i + p.length] || ' '; if (!/\d/.test(a) && !(/[.,'\u00a0\u202f ]/.test(a) && /\d/.test(t[i - 2] || '')) && !/\d/.test(b)) return true; } return false; }); }
  const normTxt = (x) => String(x || '').toLowerCase().replace(/\s+/g, ' ');
  /* Text oder Datum eines Feldes wörtlich im Beleg? Zusammengesetzte Angaben („Lalux · Vertrag 00/123“) zählen, wenn ein Teil mit Ziffern oder der erste Teil vorkommt */
  function findText(text, v) { const t = normTxt(text); if (!t) return false; const sv = String(v || '').trim(); if (!sv) return false; const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(sv); if (m) return [sv, `${m[1]}.${m[2]}.${m[3]}`, `${m[3]}-${m[2]}-${m[1]}`, `${m[1]}-${m[2]}-${m[3]}`, `${m[1]}/${m[2]}/${m[3].slice(2)}`, `${m[1]}.${m[2]}.${m[3].slice(2)}`].some((x) => t.includes(x)); const parts = sv.split(/\s+[·+]\s+/).map((x) => normTxt(x.replace(/^vertrag\s+/i, '')).trim()).filter((x) => x.length >= 3); const dig = parts.filter((x) => /\d/.test(x)); return dig.length ? dig.some((x) => t.includes(x)) : parts.length ? t.includes(parts[0]) : false; }
  /* Abfolge der Werte eines Schlüssels: [Beleg, Wert danach]. Der erste Beleg hat den Eintrag angelegt; patches[beleg] hält den Wert VOR diesem Beleg. */
  function keyStates(it, k) { const P = it.patches || {}; const ids = Object.keys(P).filter((id) => P[id] && k in P[id]); if (!ids.length) return [[it.docId || '', it.data[k]]]; const seq = [[it.docId || '', P[ids[0]][k]]]; ids.forEach((id, j) => seq.push([id, j + 1 < ids.length ? P[ids[j + 1]][k] : it.data[k]])); return seq; }
  /* Wem gehört der heutige Wert (oder ein Element einer Liste)? Dem frühesten Beleg, seit dem er unverändert so dasteht. Von Hand geänderte Werte gehören keinem Beleg.
     Zusammengezählter Betrag: Steht die Summe nicht auf dem letzten Beleg, der Betrag davor aber wörtlich auf dem vorigen, hat der letzte nur etwas dazugezählt – beide sind Quelle. */
  function ownersOf(it, k, el, docs) {
    if (it.editedF && it.editedF['data.' + k]) return [];
    if (el && typeof el === 'object' && el.doc) return [el.doc];
    const seq = keyStates(it, k); const has = (v) => (el === undefined ? jeq(v, it.data[k]) : Array.isArray(v) && v.some((x) => jeq(x, el))); let j = seq.length - 1; while (j > 0 && has(seq[j - 1][1])) j--; const own = [seq[j][0]];
    if (el === undefined && typeof it.data[k] === 'number') { let cur = it.data[k]; const txt = (id) => String((docs.find((x) => x.id === id) || {}).text || '');
      while (j > 0) { const pv = seq[j - 1][1]; if (typeof pv !== 'number' || !pv) break; let i = j - 1; while (i > 0 && jeq(seq[i - 1][1], pv)) i--; const t1 = txt(seq[j][0]), t0 = txt(seq[i][0]); if (!t1 || !t0 || hasAmount(t1, cur) || !hasAmount(t0, pv)) break; own.push(seq[i][0]); cur = pv; j = i; } }
    return own.filter(Boolean);
  }
  /* mode 1 / -1: Beträge etwas höher / tiefer; mode 0: Texte bekommen ein unsichtbares Zeichen, Daten einen Tag mehr. Ja/Nein-Angaben bleiben – sie schalten Regeln um und sagen nichts über die Herkunft.
     Die Schrittweite hängt vom Schlüssel ab (11 bis 29 Cent): Sonst höben sich zwei Werte desselben Belegs auf, die voneinander abgezogen werden (Zinsen − Zinszuschuss).
     Kleine Zahlen (Sätze, Monate, Anzahl) bekommen 30 % – 13 Cent gingen bei „2 %“ in der Rundung unter. */
  function nudge(v, mode, salt) {
    const h = String(salt || '').split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 7, 3);
    if (typeof v === 'number') { if (!mode || !v) return v; const a = Math.abs(v); const step = a < 20 ? Math.max(a * 0.3, Math.min(0.11 + 0.03 * h, a / 2)) : 0.11 + 0.03 * h; return Math.round((v + mode * Math.sign(v) * step) * 1e4) / 1e4; }
    if (typeof v === 'string') { const t = v.trim(); if (!t) return v;
      if (mode) { if (/^-?\d+([.,]\d+)?$/.test(t) && t.length < 12) { const n = parseFloat(t.replace(',', '.')); const m = nudge(n, mode, salt); return m === n ? v : String(m); } return v; }
      if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { const d = new Date(t + 'T12:00:00Z'); if (isNaN(d)) return v; d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }
      return v + MARK; }
    if (Array.isArray(v)) return v.map((x, i) => nudge(x, mode, salt + i));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = k === 'doc' ? v[k] : nudge(v[k], mode, salt + '.' + k); }); return o; }
    return v;
  }
  const CSA_SUMS = ['annuel', 'mois', 'mensuel', 'prestataire'];      /* Summen der Betreuungsrechnungen: werden aus den Rechnungen neu gebildet */
  /* Einträge, in denen dem Beleg mindestens ein Wert gehört */
  function itemsOfDoc(base, docId) { return base.items.filter((it) => { const d = it.data || {}; return Object.keys(d).some((k) => (Array.isArray(d[k]) ? d[k].some((el) => ownersOf(it, k, el, base.docs).includes(docId)) : ownersOf(it, k, undefined, base.docs).includes(docId))); }); }
  /* Kopie des Stands, in der nur die Werte dieses Belegs (docId) – oder nur die Werte ohne Beleg, also deine eigenen Angaben (docId null) – leicht verändert sind; auf Wunsch nur in einem Eintrag. null, wenn sich nichts verändern lässt */
  function stateNudged(base, docId, mode, onlyItem) {
    const x = Object.assign({}, base, { items: JSON.parse(JSON.stringify(base.items)) }); let hit = false; const mine = (own) => (docId === null ? !own.length : own.includes(docId));
    x.items.forEach((it, ix) => { if (onlyItem && it.id !== onlyItem) return; const d = it.data || {}; const src = base.items[ix]; const csa = it.type === 'childcare' && Array.isArray(d.factures) && d.factures.length;
      Object.keys(d).forEach((k) => { if (csa && CSA_SUMS.includes(k)) return;
        if (Array.isArray(d[k])) { const own = d[k].map((el) => mine(ownersOf(src, k, el, base.docs))); if (own.includes(true)) { const n = d[k].map((el, i) => (own[i] ? nudge(el, mode, k + i) : el)); if (!jeq(n, d[k])) { d[k] = n; hit = true; } } }
        else if (mine(ownersOf(src, k, undefined, base.docs))) { const n = nudge(d[k], mode, k); if (!jeq(n, d[k])) { d[k] = n; hit = true; } } });
      if (csa) csaTotals(d); });
    return hit ? x : null;
  }
  function stateWithout(base, docIds) { const out = [].concat(docIds); const x = Object.assign({}, base, { items: JSON.parse(JSON.stringify(base.items)) });      /* nur die Einträge werden verändert – Belege und Haushalt bleiben dieselben Objekte (schnell) */ x.items = x.items.filter((i) => !out.includes(i.docId)); x.items.forEach((i) => { out.forEach((docId) => { const pv = i.patches && i.patches[docId]; if (pv) { Object.keys(pv).forEach((k) => { if (pv[k] === null) delete i.data[k]; else i.data[k] = pv[k]; }); delete i.patches[docId]; } }); if (i.type === 'childcare' && i.data && Array.isArray(i.data.factures) && i.data.factures.some((f) => out.includes(f.doc))) { i.data.factures = i.data.factures.filter((f) => !out.includes(f.doc)); csaTotals(i.data); } }); return x; }
  /* Wert eines Feldes im Vordruck 100 (kind '100') oder in der Anlage 190/210 eines Mietobjekts (kind '190', itemId) – für den gerade gesetzten Stand S */
  function fieldValue(field, kind, itemId) {
    const S1 = S; const raw = S; S = effState(); try {
      if (kind === '190') { const it = S.items.find((i) => i.id === itemId && i.type === 'rental' && !i.disabled); if (!it) return ''; const c = E.cases190(it, raw, E.rental(it)); return c[field] === undefined || c[field] === '' ? '' : JSON.stringify(c[field]); }
      for (const sc of scopes()) { const o = E.compute(S, sc); if (o.cases && o.cases[field] !== undefined && o.cases[field] !== '') return JSON.stringify(o.cases[field]); } return '';
    } finally { S = S1; }
  }
  const numOf = (js) => { try { const v = JSON.parse(js); return typeof v === 'number' ? v : null; } catch (e) { return null; } };
  const strOf = (js) => { try { const v = JSON.parse(js); return typeof v === 'string' ? v : ''; } catch (e) { return ''; } };
  function sourcesOf(field, kind, itemId) {
    const S0 = S; const val = () => { try { return fieldValue(field, kind, itemId); } catch (e) { return null; } }; const v0 = val() || ''; const n0 = numOf(v0); const isDate = /^\d{2}\/\d{2}\/\d{4}$/.test(strOf(v0)); const ids = [], part = {}, items = {}; let presence = false, own = false;
    /* verändert das Feld sich, wenn die Werte dieses Belegs (dieses Eintrags) sich ein wenig verändern? */
    const moves = (docId, itemId2) => (n0 !== null ? [1, -1] : [0]).some((mode) => { const x = stateNudged(S0, docId, mode, itemId2); if (!x) return false; S = x; const v1 = val(); if (v1 === null || v1 === v0) return false; return n0 !== null || isDate || v1.includes(MARK); });
    try {
      if (v0 !== '') S0.docs.forEach((d) => { if (moves(d.id)) ids.push(d.id); });
      /* Datei mit mehreren Belegen: welche Einträge daraus gehören zu diesem Feld? */
      ids.forEach((id) => { const its = itemsOfDoc(S0, id); const hit = its.length > 1 ? its.filter((it) => moves(id, it.id)) : its; items[id] = { all: its.length, hit: (hit.length ? hit : its).map((it) => it.id) }; });
      /* Anteil eines Belegs an einer Summe: Wert mit Beleg minus Wert ohne ihn */
      if (n0 !== null) ids.forEach((id) => { S = stateWithout(S0, id); const v1 = val(); if (v1 === null) return; const n1 = v1 === '' ? 0 : numOf(v1); if (n1 !== null) part[id] = Math.round((n0 - n1) * 100) / 100; });
      /* kein Beleg bestimmt den Betrag: Gäbe es das Feld ohne alle Belege trotzdem? Wenn nicht, ist es eine Pauschale, ein Freibetrag oder ein Höchstbetrag */
      if (!ids.length && v0 !== '') { own = moves(null); if (!own) { S = stateWithout(S0, S0.docs.map((d) => d.id)); const v1 = val(); presence = v1 !== null && v1 !== v0; } }      /* own: der Wert ist deine eigene Angabe (von Hand eingetragen oder geändert) */
    } finally { S = S0; }
    return { ids, value: v0, part, presence, own, items };
  }
  const VIEW = {};
  /* Seiten des gelesenen Texts mit ihrer Seitenzahl */
  function docPages(d) { const parts = String((d && d.text) || '').split(/\n?--- Seite (\d+) ---\n?/); const out = []; if (parts[0] && parts[0].trim()) out.push({ n: 1, t: parts[0] }); for (let i = 1; i < parts.length; i += 2) if ((parts[i + 1] || '').trim()) out.push({ n: +parts[i], t: parts[i + 1] }); return out; }
  function pageOf(d, value) { let v = value; if (typeof v === 'string') { try { v = JSON.parse(value); } catch (e) { /* Text */ } } const pages = docPages(d); if (pages.length < 2 || v === '' || v === null || v === undefined) return 0;
    const p = typeof v === 'number' ? pages.find((x) => hasAmount(x.t, v)) : pages.find((x) => findText(x.t, v)); return p ? p.n : 0; }
  function pageOfAny(d, value) { if (!d) return false; const v = typeof value === 'number' ? value : numOf(value); if (v !== null) return hasAmount(d.text, v); const sv = strOf(value); return sv ? findText(d.text, sv) : false; }
  /* Datei mit mehreren Belegen (Sammel-Scan): die Seiten, auf denen die Angaben der betroffenen Einträge stehen. Gewertet wird je Seite, wie viele Angaben des Eintrags (Vertragsnummer, Betrag, Daten) dort vorkommen. */
  function pagesOfItems(d, its, value) {
    const pages = docPages(d); if (pages.length < 2 || !its.length) return null; const sel = new Set();
    its.forEach((it) => { const needles = []; const walk = (v, k) => { if (k === 'doc') return; if (typeof v === 'number') { if (Math.abs(v) >= 1) needles.push([(t) => hasAmount(t, v), 2]); } else if (typeof v === 'string') { const t = v.trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { const [y, m, dd] = t.split('-'); needles.push([(x) => findText(x, `${dd}/${m}/${y}`), 1]); } else t.split(/\s+[·+/]\s+|\s{2,}/).map((x) => normTxt(x.replace(/^vertrag\s+/i, '')).trim()).filter((x) => x.length >= 4).forEach((x) => needles.push([(tx) => normTxt(tx).includes(x), /\d{3}/.test(x) ? 3 : 1])); } else if (Array.isArray(v)) v.forEach((x) => walk(x)); else if (v && typeof v === 'object') Object.keys(v).forEach((kk) => walk(v[kk], kk)); };
      walk(it.data || {}); if (!needles.length) return; const score = pages.map((p) => needles.reduce((a, [f, w]) => a + (f(p.t) ? w : 0), 0)); const best = Math.max.apply(null, score); if (!(best > 0)) return; pages.forEach((p, i) => { if (score[i] >= best * 0.7) sel.add(p.n); }); });
    /* steht der Wert des Feldes selbst auf einem Teil dieser Seiten, genügen diese */
    const n = numOf(value), sv = strOf(value); const exact = pages.filter((p) => sel.has(p.n) && (n !== null ? hasAmount(p.t, n) : sv ? findText(p.t, sv) : false)).map((p) => p.n); const out = (exact.length ? exact : Array.from(sel)).sort((a, b) => a - b);
    return out.length && out.length < pages.length ? out : null;
  }
  async function loadViewer(id) { if (!VIEW[id]) { const d = S.docs.find((x) => x.id === id); let urls = []; try { const f = d && d.kept ? await Files.get(id) : null; if (f && isPdfFile(f)) { const r = await pdfToInputs(f, 60, 1500); urls = r.imgs.map((b) => URL.createObjectURL(b)); } else if (f) urls = [URL.createObjectURL(f)]; } catch (e) { urls = []; } VIEW[id] = { urls }; } if (UI.viewer) render(); }
  /* Feldnummer wie gedruckt: Vordruck 100 „N.0743“ → 743, „N.1470“ → 1470; Anlage 190/210 „A.p2218“ → 218 (p + Seite + Nummer) */
  const fieldNo = (field) => { const m = /^[A-Za-z]+\.p\d(\d{3}[a-z]?)$/.exec(String(field)); return m ? m[1] : String(field).replace(/^[A-Za-z]+\.(p\d)?/, '').replace(/^0+(?=\d)/, '').replace(/_/g, ' '); };
  /* ausgefülltes Formular des Vorjahres (ohne lesbaren Text): Das Feld steht dort auf derselben Seite wie im Formular dieses Jahres */
  function prevPage(d, field, kind) { if (!d || !d.prev || d.text) return 0; const same = kind === '190' ? /190/.test(d.docType || '') : /Vordruck 100|Steuererkl/i.test(d.docType || ''); if (!same) return 0; const def = window.ASSETS && (kind === '190' ? window.ASSETS.def190 : window.ASSETS.def100); const f = def && def.fields.find((x) => x.n === field); return f && f.w && f.w[0] ? f.w[0][0] + 1 : 0; }
  const isTotal = (field) => /^T\.p?\d+$/.test(String(field));
  /* Zeigt die Belege zu einem Feld. Rückgabe: '' wenn die Anzeige offen ist oder nichts zu sagen ist, sonst ein kurzer Satz, warum es keinen Beleg gibt (für den Hinweis am Feld). */
  function showSource(field, kind, quiet, itemId) {
    let ids = [], value = '', part = {}, why = '', pages = {};
    try {
      const r = sourcesOf(field, kind, itemId); value = r.value; part = r.part; const docOf = (id) => S.docs.find((d) => d.id === id); const n = numOf(value); const itemOf = (id) => S.items.find((i) => i.id === id);
      const withVal = r.ids.filter((id) => pageOfAny(docOf(id), value)); ids = withVal.length ? withVal : r.ids;      /* steht der Wert wörtlich in einem der Belege, zählen nur diese – sonst alle, die ihn bestimmen (Summen, berechnete Werte) */
      /* Eigenheim: Zweck, Anschrift und Einzugsdatum stehen nicht auf der Zinsbescheinigung – sie sind aus der Erklärung des Vorjahres übernommen */
      if (kind === '100' && n === null && ids.length && !withVal.length && ids.every((id) => { const d = docOf(id); return d && !d.prev && d.text && r.items[id] && r.items[id].hit.every((x) => (itemOf(x) || {}).type === 'homeLoan'); })) { const pv = S.docs.filter((d) => d.prev && /Vordruck 100|Steuererkl/i.test(d.docType || '')).map((d) => d.id); if (pv.length) ids = pv; }
      /* Mietobjekt: Ein Jahreswert, der nur der Anlage des Vorjahres zugeschrieben ist, steht meist wörtlich in einem Beleg dieses Jahres (Herkunft ging bei einem früheren Neu-Lesen verloren) */
      if (kind === '190' && n !== null && ids.length && (Math.abs(n) > 100 || Math.round(Math.abs(n) * 100) % 100) && !ids.some((id) => { const d = docOf(id); return d && !d.prev; })) { const cur = S.docs.filter((d) => !d.prev && d.step === 'rent' && pageOfAny(d, value)).map((d) => d.id); if (cur.length) ids = cur; }
      ids = S.docs.filter((d) => ids.includes(d.id)).map((d) => d.id).slice(0, 8);
      /* Datei mit mehreren Belegen: nur die Seiten des passenden Belegs zeigen */
      ids.forEach((id) => { const info = r.items[id]; const d = docOf(id); if (!info || !d || !/^\d+ Belege in einer Datei/.test(d.docType || '') || info.all < 2 || info.hit.length >= info.all) return; const pg = pagesOfItems(d, info.hit.map(itemOf).filter(Boolean), value); if (pg) pages[id] = pg; });
      /* ausgefülltes Formular des Vorjahres: nur die Seite mit demselben Feld */
      ids.forEach((id) => { const d = docOf(id); const pg = prevPage(d, field, kind); if (pg) pages[id] = [pg]; });
      if (!ids.length && n !== null) { const no = fieldNo(field); why = r.own ? `Feld ${no} ist deine eigene Angabe. Dazu gibt es keinen Beleg im Programm.` : r.presence ? `Feld ${no} steht so auf keinem Beleg: Es ist eine Pauschale, ein Freibetrag, ein Höchstbetrag oder ein berechneter Wert.` : `Zu Feld ${no} gibt es keinen Beleg: Der Betrag ist deine eigene Angabe oder wird berechnet.`; }
    } catch (e) { ids = []; }
    if (isTotal(field)) { ids = []; pages = {}; why = `Feld ${fieldNo(field)} wird berechnet: Summe oder Übertrag aus anderen Feldern. Dafür gibt es keinen eigenen Beleg.`; }
    if (!ids.length && quiet && !UI.viewer) return why;      /* Klick ins Formular auf ein Feld ohne Beleg: nichts öffnen (Name, Anschrift … bleiben einfach bearbeitbar); bei Beträgen sagt ein Hinweis am Feld, warum */
    UI.viewer = { field, kind, ids, idx: 0, value, part, why, pages, whole: {} }; render(); if (ids.length) loadViewer(ids[0]);      /* eine offene Anzeige folgt immer dem angeklickten Feld – sonst bliebe der Beleg des vorigen Feldes stehen */
    return '';
  }
  function vViewer() {
    const v = UI.viewer; const docs = v.ids.map((id) => S.docs.find((d) => d.id === id)).filter(Boolean); const d = docs[v.idx] || null; const no = fieldNo(v.field); let body = '', pg = 0, cut = ''; const n = numOf(v.value); const fmt = (x) => new Intl.NumberFormat('de-LU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x); const shown = n !== null ? fmt(n) : strOf(v.value);
    const pt = d && v.part ? v.part[d.id] : undefined; const partial = d && n !== null && typeof pt === 'number' && Math.abs(pt) > 0.004 && Math.abs(pt - n) > 0.004 && docs.length > 1;
    if (!d) body = `<p class="hint vnote">${esc(v.why || 'Zu diesem Feld gibt es keinen Beleg: Der Wert kommt aus deinen eigenen Angaben, aus der Erklärung des Vorjahres oder wird berechnet.')}</p>`;
    else { const c = VIEW[d.id]; pg = pageOf(d, v.value) || (partial ? pageOf(d, pt) : 0) || prevPage(d, v.field, v.kind); const only = v.pages && v.pages[d.id] && !(v.whole && v.whole[d.id]) ? v.pages[d.id] : null; const total = c ? c.urls.length : 0;
      if (only && pg && !only.includes(pg)) pg = 0;
      if (c && total > 1 && v.pages && v.pages[d.id]) cut = only ? `<p class="hint vcut">${d.prev && !d.text ? `Formular des Vorjahres (${total} Seiten). Gezeigt wird nur Seite ${only.join(', ')} mit demselben Feld.` : `Die Datei enthält mehrere Belege (${total} Seiten). Gezeigt ${only.length === 1 ? 'wird nur Seite' : 'werden nur die Seiten'} ${only.join(', ')} mit dem passenden Beleg.`} <button class="btn sm" data-vwhole="1">Ganze Datei zeigen</button></p>` : `<p class="hint vcut">Ganze Datei (${total} Seiten). <button class="btn sm" data-vwhole="0">Nur den passenden Beleg zeigen</button></p>`;
      body = !c ? '<p class="hint">Beleg wird geladen …</p>' : c.urls.length ? c.urls.map((u, i) => (only && !only.includes(i + 1) ? '' : `<img class="docpage${pg === i + 1 ? ' hit' : ''}" data-page="${i + 1}" src="${u}" alt="Seite ${i + 1}">`)).join('') : (d.text ? `<p class="hint">Die Datei liegt nicht auf diesem Gerät. Gelesener Text:</p><pre class="doctext">${esc((only ? docPages(d).filter((p) => only.includes(p.n)).map((p) => p.t).join('\n') : String(d.text || '')).slice(0, 20000))}</pre>` : `<p class="hint vnote">${d.prev ? 'Der Wert ist aus diesem Formular des Vorjahres übernommen' + (pg ? ' (dort Seite ' + pg + ', dasselbe Feld)' : '') + '. ' : ''}Die Datei ist nicht im Programm gespeichert. Lade sie noch einmal hoch (⬆ Belege hochladen), dann wird sie hier gezeigt.</p>`); }
    const sum = docs.length > 1 && n !== null && !docs.some((x) => pageOfAny(x, v.value));
    /* Kopf (Zurück, Feld, Beleg-Auswahl) bleibt beim Blättern im Beleg oben stehen */
    return `<section class="viewer"><div class="vhead"><div class="btnrow"><button class="btn" id="closeViewer">← Zurück</button><b class="vfield">Feld ${esc(no)}${shown ? ' · ' + esc(shown.replace(new RegExp(MARK, 'g'), '')) : ''}</b></div>${sum ? `<p class="hint vsum">Der Betrag setzt sich aus ${docs.length} Belegen zusammen.</p>` : ''}${docs.length > 1 ? `<div class="vtabs">${docs.map((x, i) => `<button class="btn sm ${i === v.idx ? 'primary' : ''}" data-vdoc="${i}">${esc(String(x.name || x.docType).replace(/\.[A-Za-z0-9]{2,5}$/, ''))}</button>`).join('')}</div>` : ''}${d ? `<div class="doc-t"><b>${esc(d.docType || 'Beleg')}</b> · ${esc(d.name)}${d.prev ? ' · aus dem Vorjahr übernommen' : ''}${partial ? ' · Anteil ' + esc(fmt(pt)) : ''}${pg ? ' · Seite ' + pg : ''}</div>` : ''}${cut}</div><div class="docview">${body}</div></section>`;
  }
  async function autoReread() {
    const todo = S.docs.filter((d) => !d.prev && !d.attach && (d.kept || d.text) && (d.reader || 0) < READER && !/^(liest|OCR)/.test(d.status || ''));      /* auch rechnerisch geprüfte Belege: ein besserer Leser ordnet anders ein (Sitzstaat, Betriebsrente, Zinsvergütung) – der alte Stand bliebe sonst für immer stehen */      /* auch Belege mit von Hand geänderten Einträgen: diese Einträge bleiben unangetastet, die übrigen werden berichtigt */
    if (!todo.length) return; let n = 0; const grouped = new Set();
    // Leser, die allein mit dem gespeicherten Text auskommen (Belege, die eine ältere Version gelesen hat, deren Datei aber nicht auf dem Gerät liegt)
    const fromText = textRead;
    // Scans brauchen dafür die Texterkennung (bis zu einer Minute je Beleg): Fortschritt anzeigen, und solange gilt das Programm als beschäftigt, damit ein Update nicht mittendrin neu lädt
    UI.rereading = true; let k = 0;
    try {
    for (const d of todo) {
      k++; UI.flash = { text: `Neue Programmversion: ${todo.length === 1 ? 'ein Beleg wird' : todo.length + ' Belege werden'} neu gelesen – <b>${k} von ${todo.length}</b>: ${esc(d.name)}${d.ocr ? ' (Scan, Texterkennung läuft …)' : ''}. Bitte kurz warten, die Einträge erscheinen von selbst.`, kind: 'info' }; render();
      const f = d.kept ? await Files.get(d.id) : null; if (d.kept && !f) d.kept = false;
      if (grouped.has(d.id)) { d.reader = READER; touch(); continue; }
      { const rt = S.items.find((i) => i.type === 'rental' && i.patches && i.patches[d.id]); if (rt) { const ids = Object.keys(rt.patches).filter((id) => S.docs.some((x) => x.id === id)); ids.forEach((id) => grouped.add(id)); let done = false; try { done = !rt.edited && await rereadRentalGroup(ids); } catch (e) { done = false; } if (done) n++; d.reader = READER; touch(); continue; } }
      // der Schritt, in dem der Beleg hochgeladen wurde, entscheidet mit (z. B. Bankkredit im Schritt Versicherungen = Konsumkredit)
      { const stp = WSTEPS.find((x) => x.k === d.step); UI.stepHintFor = (stp && stp.hint) || null; }
      // Ergebnis eines eigenen Lesers ersetzt noch unbestätigte Einträge einer älteren Version auch ohne Rechenprobe; die allgemeine Textsuche nur mit Rechenprobe
      try { const tmp = { id: d.id }; /* Scan mit gespeichertem Text: zuerst daraus lesen (Sekunden statt Minuten Texterkennung) – nur wenn das nichts ergibt, neu erkennen */ const derive = async () => { const quick = d.ocr && d.text ? fromText(d.text, true) : null; const ded = quick && quick.items && quick.items.length ? quick : f ? await tryCert(f, tmp) : (d.text ? fromText(d.text, d.ocr) : null); return ded || (f ? await offlineExtract(f, tmp, null) : null); }; const res = await derive(); const hasOk = S.items.some((i) => i.docId === d.id && i.status === 'ok'); const hasEdit = S.items.some((i) => i.docId === d.id && i.edited); const wasHeur = /Textsuche gefunden|Keine Betr[äa]ge automatisch/.test(d.summary || '');      // alter Stand stammt nur aus der allgemeinen Textsuche: Den ersetzt jeder eigene Leser, auch wenn er schon bestätigt wurde
        /* Von Hand geänderter Lohn-Eintrag: Die neue Aufteilung der Befreiungen (Betriebsrente → Feld 1605, Zinsvergütung des Arbeitgebers) wird nachgezogen, solange die Summe dieselbe ist und genau diese Felder nicht von Hand geändert wurden */
        if (res && res._verified && hasEdit && Array.isArray(res.items)) res.items.filter((x) => x && x.type === 'salary' && x.data).forEach((x) => { const it = S.items.find((i) => i.docId === d.id && i.type === 'salary' && i.edited); if (!it || !it.data) return; const ef = it.editedF || {}; if (ef['data.autresExo'] || ef['data.regCompl']) return; const v = (o, k) => +E.num(o[k]) || 0; if (Math.abs(v(it.data, 'autresExo') + v(it.data, 'regCompl') - v(x.data, 'autresExo') - v(x.data, 'regCompl')) < 0.01 && Math.abs(v(it.data, 'autresExo') - v(x.data, 'autresExo')) > 0.01) { ['autresExo', 'regCompl', 'bonifInt', 'autresExoDesc'].forEach((kk) => { if (x.data[kk] === undefined) delete it.data[kk]; else it.data[kk] = x.data[kk]; }); n++; } });
        // Prämienrechnungen (Scan), bei denen schon etwas bestätigt ist: nur die Beträge je Vertrag nachziehen, wenn die neue Lesung eindeutig etwas anderes ergibt (z. B. 2.450 € → 450 €) – nichts löschen, nichts Neues anlegen
        if (res && !res._verified && (hasOk || hasEdit) && !wasHeur && Array.isArray(res.items)) { let ch = 0; res.items.forEach((x) => { const no = x && x.data && x.data.no; if (!no) return; const it = S.items.find((i) => i.docId === d.id && i.data && i.data.no === no && i.type === x.type); if (!it) return; const k = it.type === 'insurance' ? 'prime' : 'montant'; const nv = +E.num(x.data[k]), ov = +E.num(it.data[k]) || 0;
          /* Betrag von Hand geändert? Nur dann bleibt er. Person umgestellt zählt nicht; ältere Stände ohne Feldangabe: typischer Lesefehler = vorangestellte Tausenderziffer (2.450 statt 450) */
          const misread = ov >= 1000 && [nv, +E.num(x.data.alt)].some((c) => c > 0 && c < 1000 && Math.abs((ov - c) / 1000 - Math.round((ov - c) / 1000)) < 1e-6); const handEdited = it.edited && (it.editedF ? !!it.editedF['data.' + k] : !misread); if (handEdited) return;
          if (x.data.alt != null) { const other = Math.abs(ov - nv) < 0.005 ? +E.num(x.data.alt) : Math.abs(ov - +E.num(x.data.alt)) < 0.005 ? nv : null; if (other != null && it.data.alt == null) { it.data.alt = other; it.status = 'review'; ch++; } else if (misread || other == null) { if (Math.abs(ov - nv) > 0.005) { it.data[k] = nv; it.data.alt = +E.num(x.data.alt); it.status = 'review'; ch++; } } return; }
          if (nv > 0 && Math.abs(nv - ov) > 0.005) { it.data[k] = nv; delete it.data.alt; it.status = x._why ? 'ok' : 'review'; if (x._why) it.why = x._why; ch++; } else if (it.data.alt != null && nv > 0) { delete it.data.alt; if (x._why) it.why = x._why; ch++; } }); if (ch) { if (tmp.text) d.text = tmp.text; n++; } }
        /* Erst die eigenen Einträge des Belegs lösen, DANN lesen: Leser, die nur ergänzen, was noch fehlt (Abrechnungen der Hausverwaltung), sähen sonst ihren eigenen alten Eintrag, meldeten „schon erfasst“ – und nach dem Lösen wäre der Wert weg */
        if (res && !hasEdit && (res._verified || (!res._heur && d.offline && (!hasOk || wasHeur)))) { const before = JSON.stringify(S.items); detachItems(d.id); d.error = ''; if (tmp.text) d.text = tmp.text; let res2 = null; try { res2 = await derive(); } catch (e) { res2 = null; } const use = res2 && (res2._verified || !res._verified) ? res2 : res; applyExtraction(d, use); d.offline = true; if (JSON.stringify(S.items) !== before) n++; } } catch (e) { /* Beleg bleibt, wie er ist */ }
      d.reader = READER; touch();      // erst jetzt als gelesen merken – ein Abbruch mittendrin wiederholt den Beleg beim nächsten Start
    }
    } finally { UI.rereading = false; }
    UI.flash = n ? { text: `${n} ${n === 1 ? 'Beleg wurde' : 'Belege wurden'} mit der neuen Programmversion neu gelesen und ${n === 1 ? 'ist' : 'sind'} jetzt vollständig eingetragen.`, kind: 'info' } : null;
    touch(); render();
  }
  // Beleg von einer älteren Programmversion nur teilweise gelesen, Datei liegt nicht auf dem Gerät → Nutzer muss sie einmal neu hereinziehen
  function docStale(d) { if (d.prev || d.verified || d.kept || (d.reader || 0) >= READER || d.status !== 'fertig' || !d.offline) return false; const its = S.items.filter((i) => i.docId === d.id); return !its.length || its.some((i) => (i.type === 'salary' || i.type === 'pension') && !(E.num(i.data?.brut) > 0)); }
  // Was ist in diesem Schritt noch offen – in klaren Worten
  function openBox(st) {
    const its = stepItems(st).filter((i) => !i.disabled && (!isRef(i) || INCOME.has(i.type))); const docs = S.docs.filter((d) => d.step === st.k && !d.prev); const stale = docs.filter(docStale); const li = [];
    stale.forEach((d) => li.push(`<b>${esc(d.name)}</b> wurde von einer älteren Programmversion nicht vollständig gelesen. Zieh die Datei einfach noch einmal in dieses Fenster – der alte Stand wird ersetzt, mehr ist nicht nötig.`));
    its.forEach((i) => {
      const who = esc(nameOf(i.person)), T = esc(TYPES[i.type]?.label || i.type), sp = i.type === 'salary' || i.type === 'pension';
      if (annexOld(i)) li.push(`Mietobjekt „${esc(i.data.adresse || '—')}“: Die <b>Anlage 190/210 des Vorjahres</b> wurde von einer älteren Programmversion übernommen – ohne Kaufpreis-Block (Felder 200–208), zweite Abschreibung (z. B. Küche), Eigentümer und Aktennummer. Zieh die Datei noch einmal in dieses Fenster; bereits aktualisierte Werte für 2025 bleiben erhalten.`);
      if (i.type === 'rental' && !rentYear(i)) { li.push(`Mietobjekt „${esc(i.data.adresse || '—')}“: Mieten, Zinsen und Kosten 2025 fehlen – Abrechnung 2025 hierher ziehen.`); return; }
      if (i.type === 'volontaire' && i.status === 'review') { li.push(`„Freiwillige Sozialbeiträge“ ${esc(eur2(E.num(i.data && i.data.montant)))} (${who}) stammt aus der Erklärung ${esc(i.prevYear || 'des Vorjahres')} (Feld 1501). Dorthin gehören <b>nur</b> Beiträge an die gesetzliche Sozialversicherung (CNS, Pensionskasse) für eine freiwillig weitergeführte Versicherung oder nachgekaufte Versicherungszeiten. Eine private Krankenversicherung wie die DKV gehört <b>nicht</b> dorthin, sie steht als Versicherungsprämie auf Seite 14. War das die Krankenversicherung: Eintrag löschen. Zahlst du wirklich freiwillig an die gesetzliche Versicherung: Betrag 2025 eintragen und „Geprüft ✓“ klicken.`); return; }
      if (i.prevYear && sp && stale.length) return;      // klärt sich durch das erneute Hereinziehen der Dateien
      if (i.prevYear) li.push(sp ? `${T} 2025 für <b>${who}</b> fehlt noch – Datei hierher ziehen oder die Beträge unten eintragen. Kein Lohn/keine Rente 2025? Eintrag unten löschen.` : `${T} „${esc(itemHeadline(i) || '—')}“: Werte stammen aus ${esc(i.prevYear)} – neue Bescheinigung hochladen oder unten anpassen und „Geprüft“ klicken.`);
      else if (sp && !(E.num(i.data?.brut) > 0)) { if (!stale.some((d) => d.id === i.docId)) li.push(`${T} für <b>${who}</b>: Der Bruttobetrag fehlt – so wird nichts ins Formular eingetragen. Bescheinigung hochladen oder Brutto unten eintragen.`); }
      else if ((i.type === 'insurance' || i.type === 'prevoyance') && i.data && i.data.alt != null) { const a1 = +E.num(i.type === 'insurance' ? i.data.prime : i.data.montant), a2 = +E.num(i.data.alt); li.push(`${T} „${esc(i.data.no || i.data.compagnie || '')}“ (${who}): Auf dem Scan ist der Betrag nicht eindeutig – welcher steht auf der Prämienrechnung? <button class="btn sm" data-altpick="${i.id}|${a1}">${esc(eur2(a1))}</button> <button class="btn sm" data-altpick="${i.id}|${a2}">${esc(eur2(a2))}</button>`); }
      else if ((i.type === 'insurance' || i.type === 'prevoyance') && i.data && i.data.src === 'avis' && !(E.num(i.type === 'insurance' ? i.data.prime : i.data.montant) > 0)) li.push(`${T} „${esc(i.data.no || i.data.compagnie || '')}“ (${who}): Der <b>Betrag</b> der Prämienrechnung war nicht lesbar – beim Eintrag eintragen und „Geprüft ✓“ klicken.`);
      else if (i.type === 'capital' && !(E.num(i.data && i.data.gross) > 0)) li.push(`Kapitalerträge „${esc((i.data && i.data.broker) || '—')}“: Der <b>Bruttoertrag fehlt</b> – so wird nichts ins Formular eingetragen. Bruttoertrag beim Eintrag eintragen oder den Eintrag löschen.`);
      else if (i.status === 'review' && i.type === 'capital' && i.data && (i.data.noIsin || i.data.missGross)) {
        if (i.data.noIsin) li.push(`<b>${i.data.noIsin.length} Wertpapiere ohne ISIN</b> (${esc(i.data.noIsin.join(', '))}): Der Sitzstaat ist nicht erkennbar. Sitzen alle in einem Staat mit Abkommen (EU, USA, Japan, Großbritannien …)? Dann beim Eintrag auf „Geprüft ✓“ klicken – sie sind als Aktien mit 50 % Befreiung angesetzt. Sonst die ISIN in der Liste ergänzen und die Datei neu hereinziehen.`);
        if (i.data.missGross) li.push(`Bei <b>${esc(i.data.missGross.join(', '))}</b> fehlt in der Liste der Bruttobetrag. Angesetzt ist nur der ausgezahlte Betrag – zu erklären ist aber der Bruttobetrag vor Quellensteuer. Brutto in der Liste ergänzen und die Datei neu hereinziehen, oder den Bruttoertrag beim Eintrag „${esc(i.data.broker || '')}“ erhöhen und „Geprüft ✓“ klicken.`);
      }
      else if (i.status === 'review' && i.type === 'consumerLoan' && !(i.data && i.data.relation)) li.push(`Kredit ${esc((i.data && i.data.creancier) || '')} (Zinsen ${esc(eur2(E.num(i.data && i.data.interets)))}${E.num(i.data && i.data.dette) ? ', Restschuld ' + esc(eur2(E.num(i.data.dette))) : ''}): <b>Wofür ist er?</b> Die Bescheinigung der Bank sagt es nicht. ${purposeBtns(i)} Gehört er zu einem Mietobjekt, den Eintrag löschen und die Zinsen beim Mietobjekt eintragen.`);
      else if (i.status === 'review' && i.type === 'homeLoan' && !(i.data && i.data.annee) && +E.num(i.data && i.data.subvention) > 0) li.push(`Kredit ${esc((i.data && i.data.banque) || '')} (Restschuld ${esc(eur2(E.num(i.data && i.data.dette)))}, Zinsen ${esc(eur2(E.num(i.data && i.data.interets)))}, Zinszuschuss des Staates ${esc(eur2(E.num(i.data.subvention)))}): als Kredit für die <b>eigene Wohnung</b> erkannt (den Zuschuss gibt es nur dafür). Stimmt das, auf „Geprüft ✓“ klicken.`);
      else if (i.status === 'review' && i.type === 'homeLoan' && !(i.data && i.data.annee)) li.push(`Kredit ${esc((i.data && i.data.banque) || '')} (Restschuld ${esc(eur2(E.num(i.data && i.data.dette)))}, Zinsen ${esc(eur2(E.num(i.data && i.data.interets)))}): <b>Wofür ist er?</b> Die Bescheinigung der Bank sagt es nicht. ${purposeBtns(i)} Gehört er zu einem Mietobjekt, den Eintrag löschen und die Zinsen beim Mietobjekt eintragen.`);
      else if (hardReview(i)) li.push(`${T} „${esc(itemHeadline(i) || '—')}“ (${who}): Beträge mit dem Beleg vergleichen, dann beim Eintrag auf „Geprüft ✓“ klicken.`);
    });
    if (li.length) return `<div class="need warnbox openbox"><b>Offen</b><ul>${li.map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
    if (its.length && stepState(st) === 'done') return `<div class="need okbox"><b>✓ Schritt erledigt</b></div>`;
    return '';
  }
  // ---------- Was fehlt noch? Eine Liste über alle Schritte: „offen“ (muss geklärt werden) und „angenommen“ (bitte kurz prüfen) ----------
  function afaGap(i) {      // Kaufpreis-Block (Feld 208) gegen abgeschriebenen Wert (Feld 353)
    const vw = (S.annex && S.annex[i.id] && S.annex[i.id].v) || {}; const fm = (i.data && i.data.form) || {}; const g = (k) => +E.num(vw[k] !== undefined && vw[k] !== '' ? vw[k] : fm[k]) || 0;
    const f208 = ['A.p2201', 'A.p2202', 'A.p2203', 'A.p2204', 'A.p2205', 'A.p2207'].reduce((x, k) => x + g(k), 0), base = +E.num(i.data.amortBase) || 0; return f208 > 0 && base > 0 && Math.abs(f208 - base) > 1 ? { f208, base } : null;
  }
  function openPoints() {
    const open = [], assume = []; const add = (arr, k, text, minor) => arr.push({ k: STEP_ALIAS[k] || k, si: stepIndex(k), text, minor: !!minor });
    const hh = S.hh || {}; const two = hh.regime === 'married' || hh.regime === 'partners'; const dg = (x) => String(x || '').replace(/\D/g, '');
    if (!(hh.A && hh.A.nom) || dg(hh.A && hh.A.matricule).length !== 13) add(open, 'hh', 'Name oder Matrikelnummer (13 Ziffern) der ersten Person fehlt.');
    if (two && (!(hh.B && hh.B.nom) || dg(hh.B && hh.B.matricule).length !== 13)) add(open, 'hh', 'Name oder Matrikelnummer (13 Ziffern) des Ehepartners/Partners fehlt.');
    if (!(hh.adresse && hh.adresse.cp && hh.adresse.localite)) add(open, 'hh', 'Anschrift (Postleitzahl und Ort) fehlt.');
    { const cp = S.items.filter((i) => i.type === 'salary' && !i.disabled && +E.num(i.data && i.data.regCompl) > 0); S.items.filter((i) => i.type === 'regCompl' && !i.disabled && !isRef(i)).forEach((i) => { const m = +E.num(i.data && i.data.montant); const c = cp.find((x) => Math.abs(+E.num(x.data.regCompl) - m) < 1); if (c) add(assume, 'vors', `Eintrag „Betriebsrente ${eur2(m)}“ zählt nicht zusätzlich: Derselbe Betrag steht schon auf der Lohnbescheinigung von ${esc(nameOf(c.person))} und ist dort in Feld 1605 angesetzt.`); }); }
    { const bz = S.items.filter((i) => i.type === 'salary' && !i.disabled && +E.num(i.data && i.data.bonifInt) > 0); const hasHome = S.items.some((i) => i.type === 'homeLoan' && !i.disabled && !isRef(i)); bz.forEach((i) => { const b = +E.num(i.data.bonifInt), hb = i.data.bonifHabit === undefined || i.data.bonifHabit === '' ? b : +E.num(i.data.bonifHabit); if (hasHome && hb > 0) add(assume, 'home', `Zinsvergütung des Arbeitgebers ${eur2(hb)} (Lohnbescheinigung ${esc(nameOf(i.person))}) ist von den Zinsen der eigenen Wohnung abgezogen. Gilt ein Teil einem anderen Kredit, beim Lohn „davon für den Kredit der eigenen Wohnung“ ändern.`); }); }
    if (hh.regimeFrom === 'annexe' && hh.regime === 'married') add(assume, 'hh', `Zusammenveranlagung als Ehepaar (${esc(nameOf('A'))} und ${esc(nameOf('B'))}) aus der Anlage 190/210 des Vorjahres hergeleitet – dort stehen beide als Steuerpflichtige. Bei eingetragener Partnerschaft oder Einzelveranlagung im Schritt „Start“ umstellen.`);
    if (hh.adresseFrom === 'belege' && hh.adresse && hh.adresse.rue) add(assume, 'hh', `Anschrift aus den Belegen übernommen: ${esc([hh.adresse.numero, hh.adresse.rue].filter(Boolean).join(', '))}, L-${esc(hh.adresse.cp || '')} ${esc(hh.adresse.localite || '')}.`, true);
    if (two && (S.children || []).length && !S.docs.some((d) => d.prev && /Vordruck 100|Erkl[äa]rung/i.test(d.docType || ''))) add(assume, 'hh', `Kinder im Haushalt aus den Belegen übernommen: ${(S.children || []).map((k) => esc(k.prenom || k.nom || 'Kind')).join(', ')}. Fehlt ein Kind, im Schritt „Start“ ergänzen – jedes Kind erhöht die Höchstbeträge.`, true);
    S.items.filter((i) => i.type === 'consumerLoan' && !i.disabled && i.data && !(E.num(i.data.dette) > 0) && i.data.dette !== 0).forEach((i) => add(assume, 'ins', `Kredit ${i.data.creancier || ''}: Die Restschuld am 31.12.2025 steht nicht auf der Bescheinigung – Feld „Höhe der Schuld“ bleibt leer. Steht sie auf dem Kontoauszug oder Tilgungsplan, beim Eintrag nachtragen.`));
    S.items.filter((i) => i.type === 'volontaire' && !i.disabled && !isRef(i) && i.status === 'review').forEach((i) => add(open, 'vors', `Feld 1501 „Freiwillige Sozialbeiträge“ ${eur2(E.num(i.data && i.data.montant))} aus dem Vorjahr: nur für die gesetzliche Sozialversicherung (CNS, Pensionskasse) – war es die private Krankenversicherung, Eintrag löschen (sie steht schon auf Seite 14).`));
    S.items.filter((i) => i.type === 'childcare' && !i.disabled && i.data && Array.isArray(i.data.factures) && i.data.factures.length).forEach((i) => { const ms = Array.from(new Set(i.data.factures.map((f) => f.mois))).sort(); const nm = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']; const lab = ms.map((m) => nm[+m.slice(5, 7) - 1] || m).join(', ');
      add(assume, 'kids', `Kinderbetreuung: Rechnungen liegen für ${ms.length} ${ms.length === 1 ? 'Monat' : 'Monate'} vor (${lab}) – zusammen ${eur2(E.num(i.data.annuel))}, die ihr selbst bezahlt habt. Der Anteil des Staates (Chèque-Service) zählt nicht. ${ms.length < 12 ? 'Für die übrigen Monate 2025 die Rechnungen hochladen – abziehbar sind bis zu 450 € je Monat, nur für belegte Monate.' : ''}`); });
    { const av = S.items.filter((i) => (i.type === 'insurance' || i.type === 'prevoyance') && !i.disabled && i.data && i.data.src === 'avis');
      if (av.length) { const who = Array.from(new Set(av.map((i) => nameOf(i.person)))).join(' und '); const pv = av.filter((i) => i.type === 'prevoyance');
        add(assume, av.some((i) => i.type === 'insurance') ? 'ins' : 'vors', `${av.length} ${av.length === 1 ? 'Vertrag' : 'Verträge'} von ${who} ${av.length === 1 ? 'stammt' : 'stammen'} aus Prämienrechnungen, nicht aus einer Steuerbescheinigung. Die Vertragsart steht dort nicht${pv.length ? ': Verträge mit lebenslanger Laufzeit sind als Altersvorsorge (Art. 111bis) angesetzt, die übrigen als Versicherungsprämien' : ''}. Für die Abgabe die Steuerbescheinigung des Versicherers für ${who} besorgen und hereinziehen – sie ersetzt diese Einträge.`); } }
    { const caps = S.items.filter((i) => i.type === 'capital' && !i.disabled);
      caps.forEach((i) => { const d = i.data || {};
        if (!(E.num(d.gross) > 0)) add(open, 'cap', `Kapitalerträge „${d.broker || '—'}“: Der Bruttoertrag fehlt – so wird nichts eingetragen.`);
        if (i.status === 'review' && d.noIsin) add(open, 'cap', `${d.noIsin.length} Wertpapiere ohne ISIN (${d.noIsin.join(', ')}): Sitzstaat bestätigen (Schritt „Kapital“).`);
        if (i.status === 'review' && d.missGross) add(open, 'cap', `Bruttobetrag fehlt bei ${d.missGross.join(', ')} – angesetzt ist nur der ausgezahlte Betrag.`);
        if (d.seatByName) add(assume, 'cap', `Sitzstaat nach dem Firmennamen bestimmt (in der Liste fehlt die ISIN oder es ist ein ADR): ${d.seatByName.join(', ')}.`);
        if (d.grossUp) add(assume, 'cap', `Bruttobetrag fehlte in der Liste und ist aus dem ausgezahlten Betrag mit dem Quellensteuersatz des Sitzstaats hochgerechnet: ${d.grossUp.join(', ')}.`);
        if (d.nonDta) add(assume, 'cap', `Ohne Abkommen mit Luxemburg, deshalb voll steuerpflichtig (Feld 907/908, keine 50 %-Befreiung): ${d.nonDta.join(', ')}.`);
        if (d.adr) add(assume, 'cap', `US-ISIN mit untypischem Steuersatz – vermutlich Hinterlegungsscheine (ADR) einer Firma aus einem anderen Staat: ${d.adr.join(', ')}. Es zählt der Sitz der Firma: liegt er in einem Staat ohne Abkommen (z. B. Kaimaninseln), gilt die 50 %-Befreiung nicht.`); });
      if (caps.some((i) => Array.isArray(i.data && i.data.rows))) {
        add(assume, 'cap', 'Wertpapiere wurden nach dem Länderkürzel der ISIN eingeordnet: Aktien aus Staaten mit Abkommen zu 50 % steuerfrei (Feld 903/904), Fonds und ETF voll steuerpflichtig, Luxemburger Fonds in Feld 911/912.', true);
        add(assume, 'cap', 'Ausländische Quellensteuer ist je Wertpapier höchstens mit 15 % des Bruttobetrags angesetzt (Abkommenssatz, Feld 1907/1908). Was das Ausland darüber hinaus einbehalten hat, gibt es nur dort per Erstattungsantrag zurück.', true);
        add(assume, 'cap', 'Zum Vordruck 100 gehört die <b>Anlage 180</b> (Kapitalerträge je Staat). Sie wird beim Speichern mit erzeugt.');
        if (two && caps.some((i) => Array.isArray(i.data.rows) && i.person === 'A')) add(assume, 'cap', 'Das Depot ist der ersten Person zugeordnet. Gehört es beiden oder dem Partner, beim Eintrag die Person ändern – bei Zusammenveranlagung ändert das die Steuer nicht.');
      } }
    { const hl = S.items.find((i) => i.type === 'homeLoan' && !i.disabled && i.data && (i.data.rue || i.data.annee)) || S.items.find((i) => i.type === 'homeLoan' && !i.disabled); const samePl = hl && hh.adresse && hh.adresse.rue && hl.data && hl.data.rue && String(hl.data.rue).toLowerCase().replace(/[^a-z0-9]/g, '').includes(String(hh.adresse.rue).toLowerCase().replace(/[^a-z0-9]/g, '')); if (hl && !(hl.data && (hl.data.numero || /^\s*\d/.test(hl.data.rue || ''))) && !((samePl || !(hl.data && hl.data.rue)) && hh.adresse && hh.adresse.numero)) add(open, 'home', 'Die <b>Hausnummer</b> der selbst bewohnten Wohnung fehlt (Vordruck 100, Feld 1049). In keinem gelesenen Beleg steht sie vor dem Straßennamen. Im Schritt „Eigenheim“ den Kredit aufklappen und im Feld „Hausnummer“ eintragen.'); }
    if (homeYearMissing()) add(open, 'home', 'Eigenheim: Das <b>Jahr, seit dem ihr die Wohnung bewohnen könnt</b>, fehlt. Davon hängt der Höchstbetrag der Zinsen ab (2.000 bis 4.000 € je Person im Haushalt, im Einzugsjahr und im Jahr danach unbegrenzt) – ohne das Jahr rechnet das Programm nur mit 2.000 € je Person. Im Schritt „Eigenheim“ den Kredit aufklappen und „Jahr der Verfügbarkeit“ eintragen.');
    WSTEPS.forEach((st) => {
      if (!st.types) return; const all = stepItems(st).filter((i) => !i.disabled); const its = all.filter((i) => !isRef(i) || INCOME.has(i.type));
      all.filter((i) => isRef(i) && i.type === 'homeLoan').forEach((i) => add(open, st.k, `Zinsbescheinigung 2025 fehlt: ${esc(itemHeadline(i) || 'Kredit Eigenheim')}`));
      if (st.opt && !S.wiz.ans[st.k] && !its.length) add(open, st.k, `Frage noch nicht beantwortet: ${st.q}`);
      if (st.req && !its.length) add(open, st.k, 'Noch keine Lohn- oder Rentenbescheinigung erfasst.');
      S.docs.filter((d) => d.step === st.k && !d.prev).forEach((d) => {
        if (d.unknown && !docItems(d.id).some((i) => !i.disabled)) add(open, st.k, `Beleg „${d.name}“ nicht erkannt – ${CAP.sample ? 'Claude liest ihn gerade.' : 'Claude liest ihn automatisch, sobald unter Einstellungen ein KI-Schlüssel eingetragen ist.'}`);
        else if (d.status === 'Fehler') add(open, st.k, `Beleg „${d.name}“ konnte nicht gelesen werden${d.error ? ' – ' + d.error : ''}`);
        else if (docStale(d)) add(open, st.k, `Beleg „${d.name}“ wurde von einer älteren Programmversion nicht vollständig gelesen – noch einmal hineinziehen.`);
        else if (d.status === 'fertig' && !docItems(d.id).length) add(open, st.k, `Beleg „${d.name}“: daraus wurde nichts übernommen. Gehört er hierher? Sonst entfernen oder die Beträge von Hand eintragen.`);
        else if ((d.warnings || []).some((w) => /nicht erkannt/.test(w))) add(open, st.k, `Beleg „${d.name}“: ${(d.warnings || []).find((w) => /nicht erkannt/.test(w))}`);
      });
      its.forEach((i) => {
        const T = (TYPES[i.type] && TYPES[i.type].label) || i.type, sp = i.type === 'salary' || i.type === 'pension', who = nameOf(i.person), hl = itemHeadline(i) || '—';
        if (annexOld(i)) add(open, st.k, `Mietobjekt „${i.data.adresse || '—'}“: Anlage 190/210 des Vorjahres noch einmal hineinziehen – es fehlen Kaufpreis-Block (Felder 200–208), zweite Abschreibung, Eigentümer und Aktennummer.`);
        if (i.type === 'rental' && !rentYear(i)) add(open, st.k, `Mietobjekt „${i.data.adresse || '—'}“: Mieten, Zinsen und Kosten 2025 fehlen – Abrechnung 2025 hochladen.`);
        else if (i.prevYear) add(open, st.k, sp ? `${T} 2025 für ${who} fehlt (Platzhalter aus dem Vorjahr).` : `${T} „${hl}“: Beleg 2025 fehlt – im Formular steht der Wert aus ${i.prevYear}. Vertrag beendet? Dann den Eintrag auf „Nicht berücksichtigen“ stellen.`);
        else if (sp && !(E.num(i.data && i.data.brut) > 0)) add(open, st.k, `${T} für ${who}: Bruttobetrag fehlt – wird nicht ins Formular eingetragen.`);
        else if (i.status === 'review' && i.type === 'homeLoan' && !(i.data && i.data.annee) && +E.num(i.data && i.data.subvention) > 0) add(open, st.k, `Kredit ${(i.data && i.data.banque) || ''} (Restschuld ${eur2(E.num(i.data && i.data.dette))}, Zinszuschuss des Staates ${eur2(E.num(i.data.subvention))}): als Kredit für die eigene Wohnung erkannt – im Schritt „Eigenheim“ mit „Geprüft“ bestätigen.`);
        else if (i.status === 'review' && i.type === 'homeLoan' && !(i.data && i.data.annee)) add(open, st.k, `Kredit ${(i.data && i.data.banque) || ''} (Restschuld ${eur2(E.num(i.data && i.data.dette))}, Zinsen ${eur2(E.num(i.data && i.data.interets))}): Wofür ist er? Die Bescheinigung der Bank sagt es nicht. Eigene Wohnung → „Geprüft“ klicken. Mietobjekt → Eintrag löschen und die Zinsen beim Mietobjekt eintragen. Auto, Photovoltaik oder anderer Konsum → Eintrag löschen und im Schritt „Versicherungen & Konsumkredite“ eintragen.`);
        else if (hardReview(i)) add(open, st.k, `${T} „${hl}“ (${who}): Beträge mit dem Beleg vergleichen und „Geprüft“ klicken.`);
        else if (i.status === 'review') add(assume, st.k, `${T} „${hl}“ (${who}): vollständig gelesen, aber ohne Rechenprobe (Scan oder eigene Eingabe).`);
      });
    });
    // Annahmen des Programms – nichts davon hält auf, aber jede sollte einmal bewusst bestätigt sein
    const inc = (p) => S.items.some((i) => (i.type === 'salary' || i.type === 'pension') && !i.disabled && i.person === p);
    if (S.items.length && !inc('A')) add(assume, 'salary', `Für ${nameOf('A')} ist kein Lohn und keine Rente erfasst.`); if (S.items.length && two && !inc('B')) add(assume, 'salary', `Für ${nameOf('B')} ist kein Lohn und keine Rente erfasst.`);
    S.items.filter((i) => i.type === 'rental' && !i.disabled).forEach((i) => {
      const d = i.data || {}, nm = d.adresse || '—'; const gap = afaGap(i);
      if (d.afaAuto && !gap) add(assume, 'rent', `Mietobjekt „${nm}“: Die AfA-Basis wurde von ${eur2(d.afaAuto.from)} auf ${eur2(E.num(d.amortBase))} gesetzt (= Feld 208 der Anlage). Die Differenz von ${eur2(d.afaAuto.acte)} steht als gezahlte Aktkosten des Notars in Feld 206. Bei einem Kauf vom Plan zählen sie nur für den Teil, der beim Kauf schon gebaut war${d.afaAuto.share ? ' – das sind ' + eur2(d.afaAuto.share) + ' (Feld 207)' : ' – Feld 201 ist leer, also 0 €'}. Stimmt das nicht (Zusätze des Bauträgers, oder ein Teil war schon gebaut), die AfA-Basis beim Mietobjekt selbst eintragen.`);
      { const ff = d.form || {}; if (!+E.num(d.prix) && !+E.num(d.fraisActe) && (+E.num(ff['A.p2200']) || +E.num(ff['A.p2202']))) add(assume, 'rent', `Mietobjekt „${nm}“: Feld 206 der Anlage (gezahlte Aktkosten des Notars) ist leer. Den Betrag aus der Notarrechnung beim Mietobjekt unter „Notarkosten / Aktkosten“ eintragen. Die Steuer ändert er nur, wenn beim Kauf schon ein Teil gebaut war (Feld 201).`); }
      if (gap) add(assume, 'rent', `Mietobjekt „${nm}“: Die AfA-Basis (${eur2(gap.base)}) passt nicht zum Kaufpreis-Block der Anlage, Feld 208 (${eur2(gap.f208)}) – Differenz ${eur2(Math.abs(gap.base - gap.f208))}. Entweder fehlt rechts auf Seite 2 ein Betrag (Zusätze in Feld 205, Anteil der Aktkosten in Feld 207), oder die AfA-Basis ist anzupassen.`);
      if (!i.prevYear) (i.stale || []).filter((k) => SOFT.includes(k) && d[k] !== undefined && d[k] !== '').forEach((k) => add(assume, 'rent', `Mietobjekt „${nm}“: ${RLABEL[k] || k} ${eur2(E.num(d[k]))} ist der Wert aus ${i.tplYear || 'dem Vorjahr'} und steht deshalb <b>nicht</b> in der Erklärung – für 2025 liegt kein Beleg vor. Bescheid 2025 hochladen oder den Betrag beim Mietobjekt eintragen.`));
      if (!(E.num(d.entretienTotal) > 0) && !(d.entretien || []).length) add(assume, 'rent', `Mietobjekt „${nm}“: keine Reparaturen 2025 erfasst.`, true);
      if (!(E.num(d.fraisDTotal) > 0) && !(d.fraisD || []).length) add(assume, 'rent', `Mietobjekt „${nm}“: keine nicht umgelegten Kosten erfasst (z. B. Versicherung, Rücklage der Eigentümergemeinschaft).`, true);
      if (!(E.num(d.chargesLoc) > 0)) add(assume, 'rent', `Mietobjekt „${nm}“: Nebenkosten-Vorauszahlungen der Mieter sind nicht als Miete angesetzt – das setzt voraus, dass mit den Mietern abgerechnet wird.`, true);
      if (E.num(d.amort2Base) > 0) add(assume, 'rent', `Mietobjekt „${nm}“: Abschreibung „${d.amort2Desc || 'Einrichtung'}“ läuft weiter – sie endet, sobald insgesamt ${eur2(E.num(d.amort2Base))} abgeschrieben sind.`);
    });
    { const el = S.items.filter((i) => i.type === 'epargneLogement' && !i.disabled); if (el.length) add(assume, 'vors', `Bausparbeiträge (${el.length} ${el.length === 1 ? 'Vertrag' : 'Verträge'}): abziehbar nur, wenn die Verträge der Finanzierung der eigenen Wohnung dienen; Verträge der Kinder zählen, solange du für sie die Kinderermäßigung bekommst.`); if (el.length > 4) add(assume, 'vors', `Der Vordruck hat nur vier Zeilen für Bausparverträge – Verträge derselben Kasse und Person sind in einer Zeile zusammengefasst. Lege die Jahresauszüge aller ${el.length} Verträge bei.`); }
    WSTEPS.forEach((st) => { if (st.opt && S.wiz.ans[st.k] === 'no' && !stepItems(st).length) add(assume, st.k, `„${st.t}“ betrifft dich nicht (deine Antwort: Nein).`); });
    return { open, assume };
  }
  const pointList = (arr, withStep) => `<ul>${arr.map((x) => `<li>${esc(x.text).replace(/&lt;(\/?)b&gt;/g, '<$1b>')}${withStep && x.si >= 0 ? ` <a href="#" data-jump="${x.si}">→ Schritt ${x.si + 1}</a>` : ''}</li>`).join('')}</ul>`;
  // Annahmen zum aktuellen Schritt – halten ihn nicht auf
  /* Änderungen aus dem Claude-Eingang ({ note, ops: [{ item, set: { 'data.prime': 450, y2025: true }, del: ['prevYear'] }] }): vorher sichern, je Feld als von Hand geändert merken, Hinweis anzeigen */
  function applyOps(body, from) {
    if (!body || !Array.isArray(body.ops)) return 0; let n = 0; const miss = [];
    if (window.Updater) window.Updater.backup('vor Änderungen von Claude' + (from ? ' (' + from + ')' : ''));
    body.ops.forEach((o) => { const it = o && S.items.find((i) => i.id === o.item); if (!it) { if (o && o.item) miss.push(o.item); return; }
      Object.entries(o.set || {}).forEach(([k, v]) => deepSet(it, k, v)); (o.del || []).forEach((k) => { const ks = String(k).split('.'); let t = it; for (let j = 0; j < ks.length - 1 && t; j++) t = t[ks[j]]; if (t) delete t[ks[ks.length - 1]]; });
      if (o.set && o.set.y2025) { it.stale = []; delete it.prevYear; }
      const dk = Object.keys(o.set || {}).filter((k) => /^data\./.test(k)); if (dk.length) { it.edited = true; it.editedF = Object.assign({}, it.editedF); dk.forEach((k) => { it.editedF[k] = true; }); } n++; });
    UI.flash = { text: '<b>Von Claude eingetragen:</b> ' + esc(body.note || (n + ' Änderung(en)')) + (miss.length ? ` <small>(${miss.length} Eintrag/Einträge nicht gefunden – nichts daran geändert)</small>` : '') + ' <small>Stand vorher gesichert (⚙ Einstellungen → Deine Daten).</small>', kind: 'info' };
    touch(); render(); return n;
  }
  function noteBox(st) { const a = openPoints().assume.filter((x) => x.k === st.k && !x.minor && !/betrifft dich nicht/.test(x.text)); return a.length ? `<div class="need notebox"><b>Bitte kurz prüfen</b>${pointList(a)}</div>` : ''; }
  function init() {
    try { const ls = localStorage.getItem('lux-steuer-2025'); if (ls) S = migrate(JSON.parse(ls)); } catch (e) { /* kein localStorage */ }
    { let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; } let lsOk = true; try { localStorage.setItem('lux-steuer-test', '1'); localStorage.removeItem('lux-steuer-test'); } catch (e) { lsOk = false; } UI.preview = (framed || !lsOk) && !(window.claude && window.claude.use); }
    { const stray = (S.docs || []).filter((d) => d.step === 'prev' && !d.prev); if (stray.length) { const ids = new Set(stray.map((d) => d.id)); S.docs = S.docs.filter((d) => !ids.has(d.id)); S.items = S.items.filter((i) => !ids.has(i.docId)); UI.flash = { text: `${stray.map((d) => esc(d.name)).join(', ')} war beim letzten Mal nicht als Vorjahreserklärung eingelesen worden. Bitte im Schritt „Vorjahr“ noch einmal hereinziehen.`, kind: 'warn' }; try { localStorage.setItem('lux-steuer-2025', JSON.stringify(S)); } catch (e) { /* */ } } }
    document.addEventListener('input', onInput); document.addEventListener('change', (e) => { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') onInput(e); });
    document.addEventListener('click', onClick);
    $('#fileIn').addEventListener('change', (e) => { const fl = Array.from(e.target.files || []); e.target.value = ''; UI.flash = null; onFiles(fl); });
    $('#prevIn').addEventListener('change', (e) => { const fl = Array.from(e.target.files || []); e.target.value = ''; UI.flash = null; onPrevFiles(fl); });
    document.addEventListener('change', (e) => { if (e.target.id === 'attIn') { const fl = Array.from(e.target.files || []); e.target.value = ''; addAttachments(fl); return; } if (e.target.dataset && e.target.dataset.mandatby !== undefined) { S.mandatBy = e.target.value === 'B' ? 'B' : 'A'; touch(); return; } if (e.target.dataset && e.target.dataset.attsect) { const d = S.docs.find((x) => x.id === e.target.dataset.attsect); if (d) { d.sect = e.target.value; touch(); } return; } if (e.target.id === 'formIn') onFormFiles(e.target.files); if (e.target.id === 'importJson') { const f = e.target.files[0]; if (f) f.text().then((t) => { try { const j = JSON.parse(t); if (j && j.v) { if (window.Updater) window.Updater.backup('vor dem Laden einer Projektdatei'); S = migrate(j); UI.settings = false; UI.flash = { text: 'Projektdatei geladen – alle Angaben sind übernommen.', kind: 'info' }; touch(); render(); } else flash('Das ist keine Projektdatei dieses Programms.', 'warn'); } catch (er) { flash('Die Datei konnte nicht gelesen werden.', 'warn'); } }); } });
    const hasFiles = (e) => { const t = e.dataTransfer && e.dataTransfer.types; return !!t && Array.from(t).some((x) => x === 'Files' || x === 'application/x-moz-file'); };
    const dragOff = () => document.body.classList.remove('dragging'); let dragTimer = null;
    const dragOn = (e) => { if (!hasFiles(e)) return; e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (er) { /* */ } const st = wStep(); document.body.dataset.droplabel = st.k === 'hh' && e.target && e.target.closest && e.target.closest('.prevzone') ? 'Loslassen – Vorjahreserklärung wird übernommen' : `Loslassen – wird in „${st.t}“ gelesen`; document.body.classList.add('dragging'); clearTimeout(dragTimer); dragTimer = setTimeout(dragOff, 1500); };
    window.addEventListener('dragenter', dragOn); window.addEventListener('dragover', dragOn);
    window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) dragOff(); });
    window.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return; e.preventDefault(); clearTimeout(dragTimer); dragOff();
      const dt = e.dataTransfer; let fs = Array.from(dt.files || []);
      if (!fs.length && dt.items) fs = Array.from(dt.items).filter((i) => i.kind === 'file').map((i) => i.getAsFile()).filter(Boolean);
      fs = fs.filter((f) => f.size > 0 || f.type);
      if (!fs.length) { flash('Hier kam keine Datei an. Speichere das Dokument zuerst auf dem Computer (z. B. aus der E-Mail oder aus MyGuichet in den Ordner „Downloads“) und ziehe es von dort herein – oder klicke auf das gestrichelte Feld und wähle die Datei aus.', 'warn'); return; }
      UI.dropPrev = !!(e.target && e.target.closest && e.target.closest('.prevzone')); dropFiles(fs);
    });
    render();
    initCaps();
    setTimeout(() => { autoReread().catch(() => {}).then(() => healRentalChains()).catch(() => {}).then(() => { adoptFormEdits(); }).catch(() => {}).then(() => fillTexts()).catch(() => {}).then(() => { if (!UI.flash && S.items.some(annexOld)) { const ri = WSTEPS.findIndex((x) => x.k === 'rent'); UI.flash = { text: `Vermietung: Bitte die <b>Anlage 190/210 des Vorjahres</b> noch einmal in dieses Fenster ziehen. Erst diese Programmversion übernimmt daraus auch Kaufpreis-Block, zweite Abschreibung, Eigentümer und Aktennummer. <a href="#" data-jump="${ri}">→ Schritt ${ri}</a>`, kind: 'warn' }; render(); } }); }, 2500);
  }
  window.APP = { ingest: (files) => onFiles(files, { route: true }), applyOps, persist: () => { S.updated = new Date().toISOString(); try { localStorage.setItem('lux-steuer-2025', JSON.stringify(S)); } catch (e) { /* */ } clearTimeout(saveTimer); saveTimer = setTimeout(saveRemote, 1500); if (window.FileSync) window.FileSync.changed(); if (window.ServerSync) window.ServerSync.changed(); }, state: () => S, setState: (x) => { S = migrate(x); touch(); render(); }, flash, busy: () => !!UI.rereading || S.docs.some((d) => /^(liest|OCR)/.test(d.status || '')), compute: computeAll, eff: effState, isRef, touch, render, nameOf, saveBlob, cap: CAP, scopes, go, ui: UI };
  window.APP.showSource = showSource; window.APP.closeSource = () => { if (UI.viewer) { UI.viewer = null; render(); } }; window.APP.sourcesOf = sourcesOf; window.APP.formInput = formInput; window.APP.mandatPdf = mandatPdf; window.APP.mandatValues = mandatValues;
  window.WIZ = { current: () => wStep(), steps: () => WSTEPS, index: () => S.wiz.step, onPrevStart: () => {} };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
