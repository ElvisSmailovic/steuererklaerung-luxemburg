'use strict';
/* Erzeugt erfundene Lohnbescheinigungen in allen Formen, in denen sie in der Praxis vorkommen (für test/run.js):
   – staat:    eigener Ausdruck mit Beschriftungen als Text (Aufbau wie beim Staat/CGPO)
   – overlay:  nur die Beträge sind Text, das Formular wäre ein Bild (Aufbau wie bei KeyPaye)
   – f/d:      amtliches Modell 160 (französisch/deutsch), Werte als Text aufgedruckt
   – felder:   amtliches Modell 160 als ausgefülltes Formular (Formularfelder)
   Alle Personen und Beträge sind erfunden. */
const fs = require('fs'), path = require('path');
const { PDFDocument, StandardFonts } = require(path.join(__dirname, '..', 'public', 'vendor', 'pdf-lib.min.js'));
const NB = '\u00a0';

const STAAT = [[783.3, 94.2, 'LE GOUVERNEMENT DU'], [772, 94.2, 'GRAND-DUCHÉ DE LUXEMBOURG'], [761.7, 94.2, 'Centre de gestion du personnel'], [751.5, 94.2, "et de l'organisation de l'État"],
  [705, 283.4, 'MUSTER Mia Maria'], [683.9, 283.4, '1, Rue Test'], [677.4, 56.7, "Numéro d'identité : 1982 0202 123 45"], [667.8, 56.7, 'Dossier : TEST / X0 / 00000'], [662.8, 283.4, 'L-1234 Musterdorf'], [643.3, 56.7, 'Certificat N°: 1'],
  [612.1, 107.8, "Certificat de salaire, de retenue d'impôt et de crédits d'impôt bonifiés"], [594, 59.5, 'Période du 01.01.2025 au 31.12.2025'], [594, 314.6, "classe d'impôt et taux (suivant fiche) 200 / 15 %"],
  [567, 59.5, 'A) rémunérations brutes'], [567, 247.1, 'S'], [567, 269.2, '46.000,00'], [567, 314.6, "J) désignation de l'employeur ou de l'organisme de"], [557.4, 314.6, 'pension'], [544.3, 314.6, 'BEISPIELAMT LUXEMBOURG'], [532.3, 195.6, 'Nature *'], [530.9, 314.6, 'Service exemple'],
  [504.6, 68, 'prime participative'], [489.1, 213.4, 'sous-total'], [489.1, 269.2, '46.000,00'], [478.1, 59.5, 'B) déductions'], [466.7, 68, '1. cotisations sociales'], [466.7, 216.8, '5.200,00'], [455.3, 76.6, 'cotisations sociales non'], [451.1, 236.9, '0,00'], [450.4, 314.6, 'K) fiduciaire ou personne de contact chargée de la'], [449.1, 76.6, 'déductibles'], [440.8, 314.6, 'comptabilité des salaires'], [439.8, 76.5, 'cotisations sociales non déducti-'], [433.6, 76.5, 'bles sur prime participative'],
  [419.9, 126.8, 'cotisations sociales déductibles'], [419.9, 273.5, '5.200,00'], [408.1, 68.1, '2. déductions des cases 11 à 15 de'], [404.3, 232.4, 'FD'], [404.3, 293.6, '0,00'], [399.7, 76.5, 'la fiche de retenue'], [388.8, 232.4, 'FO'], [388.8, 293.6, '0,00'], [373.2, 233.1, 'FFO'], [373.2, 293.6, '0,00'], [357.6, 232.4, 'DS'], [357.6, 293.6, '0,00'], [343.8, 314.6, 'L) indemnisation par la Caisse Nationale de Santé'], [342, 233.1, 'FDS'], [342, 293.6, '0,00'], [330.5, 421.2, 'NON'], [326.4, 232.4, 'CE'], [326.4, 293.6, '0,00'], [311.6, 314.6, 'N)'], [310.8, 232.4, 'AC'], [310.8, 278.1, '4.500,00'], [302.1, 328.8, 'nombre de jours imposables'], [295.3, 232.1, 'AMD'], [295.3, 293.6, '0,00'], [292.5, 328.8, 'au Luxembourg'], [292.5, 523.8, '0,00'],
  [284.3, 59.5, 'C) exemptions'], [277.2, 328.8, 'nombre de jours non imposables'], [273.9, 68.1, '1. salaires payés pour les heures supplémentaires'], [273.9, 293.6, '0,00'], [267.6, 328.8, 'au Luxembourg'], [267.6, 523.8, '0,00'], [260.5, 76.5, 'suppléments de salaires'], [247, 76.6, 'suppléments de salaires pour travail de nuit, de'], [243.9, 328.8, 'montant net exonéré'], [243.9, 523.8, '0,00'], [242.8, 293.6, '0,00'], [240.8, 76.6, 'dimanche et de jours fériés'], [227.2, 76.5, 'prime participative exemptée'], [211.6, 68.1, '2. autres exemptions'], [211.6, 293.6, '0,00'],
  [196, 59.5, 'D) rémunérations servant de base à la retenue'], [196, 273.5, '36.300,00'], [180.4, 59.5, 'E) impôt retenu'], [180.4, 273.5, '3.900,00'], [164.8, 59.5, "F) crédit d'impôt pour salariés bonifié"], [164.8, 232.4, 'CIS'], [164.8, 293.6, '0,00'], [149.2, 59.5, "G) crédit d'impôt CO"], [149.2, 147.7, 'salariés bonifié'], [149.2, 228.2, 'CI-CO'], [149.2, 293.6, '0,00'], [147.5, 250.9, '2'], [133.6, 59.5, "H) crédit d'impôt salaire social minimum"], [133.6, 228.2, 'CISSM'], [133.6, 293.6, '0,00'], [118, 59.5, 'I)'], [118, 72.6, "crédit d'impôt monoparental bonifié"], [118, 232.4, 'CIM'], [118, 293.6, '0,00'], [90.7, 17, '1982020212345']];

async function staat(file) {
  const doc = await PDFDocument.create(); const page = doc.addPage([595.3, 841.9]); const f = await doc.embedFont(StandardFonts.Helvetica);
  STAAT.forEach(([y, x, s]) => page.drawText(s, { x, y, size: 8, font: f }));
  fs.writeFileSync(file, await doc.save());
}
async function overlay(file) {
  const doc = await PDFDocument.create(); const page = doc.addPage([595.28, 841.89]); const f = await doc.embedFont(StandardFonts.Helvetica);
  const T = (y, x, s, size) => page.drawText(s, { x, y, size: size || 5, font: f });
  const R = (y, xr, s) => page.drawText(s, { x: xr - f.widthOfTextAtSize(s, 5), y, size: 5, font: f });       // rechtsbündig wie im Original
  T(749.1, 166.8, "Certificat de salaire, de retenue d'impôt et de crédits d'impôt bonifié 2025", 7);
  '1980010112345'.split('').forEach((c, i) => T(773.5, [347.2, 359.6, 371.4, 383.9, 396.1, 408.6, 419.9, 432.5, 444.8, 457, 469.1, 482.2, 493.7][i], c));
  [[764.1, 364.3, 'année : 2025'], [733.4, 312.6, 'MUSTER'], [733.4, 448.3, 'Max'], [721.6, 85.4, 'Références KeyPaye'], [711.7, 383, '1, Rue Test'], [708.9, 85.3, 'Code Salarié:'], [708.9, 131, 'TEST-01'], [696.6, 85.3, 'Code Société:'], [696.6, 131, '99'], [692.1, 284.5, 'L-1234'], [692.1, 400.3, 'MUSTERDORF'], [671.4, 191.9, '01/01/2025'], [671.4, 266.9, '31/12/2025'], [670.5, 446.5, '2'],
    [656.5, 244.4, 'S'], [643.5, 424.6, 'BEISPIEL'], [642.8, 244.2, 'C'], [630, 244.1, 'R'], [628.5, 421, '1 rue Exemple'], [615.8, 376.8, 'L-9990'], [615.8, 438.6, 'BEISPIELSTADT'], [601.5, 418.1, '20200000000'], [560.3, 202.2, 'XXXX | Aj. imp.'], [508.5, 404.8, 'TREUHAND BEISPIEL'], [490.5, 375.5, '05'], [490.5, 426.6, 'Rue Exemple'], [473.4, 376.6, 'L-9990'], [473.3, 442.6, 'Beispielstadt'], [288, 462.5, '220'], [188.3, 179.6, 'XXXX'], [162.4, 441.7, '13/02/2026'], [162, 359.9, 'BEISPIELSTADT']].forEach(([y, x, s]) => T(y, x, s));
  // Betragsspalte: Brutto, Zuschlag, Zwischensumme | Sozialbeiträge | FD, Überstunden, Nacht/Sonntag, sonstige Befreiung | Bemessungsgrundlage, Steuer, CIS, CI-CO2
  [[656.5, `72${NB}000,00`], [560.1, `1${NB}500,00`], [546.6, `73${NB}500,00`], [425.5, `8${NB}100,00`], [411.3, '396,00'], [294.9, '300,00'], [266.5, '200,00'], [187.1, '500,00'], [147.6, `64${NB}004,00`], [133.5, `11${NB}000,00`], [119.6, '120,00'], [105.7, '60,00']].forEach(([y, s]) => R(y, 310.5, s));
  R(526.4, 256.2, `8${NB}100,00`);
  fs.writeFileSync(file, await doc.save());
}
const V160 = { 'A.NOM': 'Muster', 'A.PRENOM': 'Max', 'F.1': '1980010112345', 'A.EMP': 'BEISPIEL S.A.', 'D.DEBPER': '01.01.2025', 'D.FINPER': '31.12.2025', 'A.NAT1': 'S', 'N.REM1': '50 000,00', 'N.REM4': '2 000,00', 'T.TOTREM': '52 000,00', 'N.CASS': '6 000,00', 'N.CASSNONDEDPP': '100,00', 'T.COTDED': '5 900,00', 'N.11': '990,00', 'N.18': '1 200,00', 'N.20': '800,00', 'N.22': '300,00', 'N.23': '1 000,00', 'T.27': '41 810,00', 'N.IMPRET': '6 500,00', 'N.CIS': '120,00', 'N.CIE': '60,00' };
async function official(blank, file, asFields) {
  const doc = await PDFDocument.load(fs.readFileSync(blank)); const form = doc.getForm(); const page = doc.getPages()[0]; const f = await doc.embedFont(StandardFonts.Helvetica);
  for (const [name, val] of Object.entries(V160)) {
    let tf; try { tf = form.getTextField(name); } catch (e) { throw new Error('Feld fehlt im Vordruck: ' + name); }
    if (asFields) { try { tf.setText(val); } catch (e) { tf.acroField.setValue(require(path.join(__dirname, '..', 'public', 'vendor', 'pdf-lib.min.js')).PDFString.of(val)); } continue; }
    const q = tf.acroField.getWidgets()[0].getRectangle(); const r = { x: Math.min(q.x, q.x + q.width), y: Math.min(q.y, q.y + q.height), width: Math.abs(q.width), height: Math.abs(q.height) };   // manche Felder sind „auf dem Kopf“ hinterlegt
    const num = /^[NT]\./.test(name); const size = 8;
    if (name === 'F.1') { val.split('').forEach((c, i) => page.drawText(c, { x: r.x + (i + 0.35) * r.width / 13, y: r.y + 3, size, font: f })); continue; }
    page.drawText(val, { x: num ? r.x + r.width - 3 - f.widthOfTextAtSize(val, size) : r.x + 3, y: r.y + 3.5, size, font: f });
  }
  fs.writeFileSync(file, await doc.save({ updateFieldAppearances: false }));
}
// Bescheinigung über Sitzungsgelder (jetons de présence) einer Gemeinde – erfunden, Aufbau wie üblich: Beschriftung links, Betrag rechts in derselben Zeile
async function jetons(file) {
  const pdf = await PDFDocument.create(); const page = pdf.addPage([595, 842]); const f = await pdf.embedFont(StandardFonts.Helvetica), fb = await pdf.embedFont(StandardFonts.HelveticaBold);
  const T = (x, y, t, bold, size) => page.drawText(t, { x, y, size: size || 10, font: bold ? fb : f });
  T(330, 730, 'Max Muster', true); T(330, 700, '5, rue de l\'Exemple', true); T(330, 686, 'L-9999 Musterdorf', true); T(225, 600, 'Certificat', false, 26);
  [[540, 'Il est certifié par la présente que :', 'Max Muster'], [515, 'en qualité de :', 'membre d\'une commission consultative de la commune de Musterdorf'], [480, 'demeurant à :', '5, rue de l\'Exemple'], [445, 'a perçu en :', '2025'], [420, 'la somme suivante à titre de jetons :', '480,00 €'],
    [360, 'Abattement forfaitaire :', '105 €'], [335, 'Montant imposable :', '375,00 €'], [310, 'Impôt retenu :', '0,00 €']].forEach(([y, l, v]) => { T(62, y, l); T(236, y, v, true); });
  T(345, 420, '(montant brut)'); T(62, 385, 'Renseignements pour la déclaration d\'impôt'); T(420, 230, 'Musterdorf, le 15 avril 2026'); T(120, 40, 'Administration communale de Musterdorf - 1, Grand-Rue - L-9999 Musterdorf', false, 8);
  fs.writeFileSync(file, await pdf.save());
}
// Anlage 190/210 des Vorjahres, ausgefüllt wie in der Praxis: Kauf vom Plan (Felder 200–207), Abschreibungssatz als Bruchteil, zweite Zeile „Cuisine“, Grundsteuer in der freien Zeile, zwei Eigentümer
async function annex(file) {
  const blank = fs.readdirSync(path.join(__dirname, '..', 'public', 'assets')).find((f) => /190/.test(f) && /\.pdf$/i.test(f));
  const pdf = await PDFDocument.load(fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', blank))); const form = pdf.getForm();
  const V = { 'F.1': '00123456789', 'A.p1Bureau_Imposition': 'Musterbüro', 'A.p1NomContribuable': 'Max Muster/Mia Muster', 'A.p1100': '5', 'A.p1101': "Rue de l'Exemple", 'A.0102': '2', 'A.p1103': '9999', 'A.p1104': 'Musterdorf', 'A.p1106': '1234', 'D.p1107': '01/06/2017', 'D.p1108': '01/10/2015', 'D.p1111': '01/12/2017',
    'A.113': 'Max Muster', 'F.p1113': '1980010112345', 'A.p1113a': '50', 'A.114': 'Mia Muster', 'F.p1114': '1982020212345', 'A.p1114a': '50', 'A.p2200': '40000', 'A.p2202': '150000', 'A.p2203': '25000', 'A.p2204': '7000', 'A.p2217': '12', 'A.p2218': '12000', 'A.p2220': '1200',
    'A.p3300': 'Firma', 'A.p3301': 'Pumpe', 'A.p3303': '300', 'A.p3304': '100', 'A.p3305': '300', 'T.p3324': '300', 'A.p3351': 'Appartement', 'A.p3352': '0,02', 'A.p3353': '200000', 'A.p3354': '4000', 'A.p3355': '100', 'A.p3356': '4000', 'A.p3357': 'Cuisine', 'A.p3358': '0,1', 'A.p3359': '6000', 'A.p3360': '600', 'A.p3361': '100', 'A.p3362': '600',
    'A.p4403': 'BCEE', 'A.p4404': 'Crédit', 'A.p4405': '150000,50', 'A.p4406': '5000', 'A.p4407': '100', 'A.p4408': '5000', 'A.p4425': '700', 'A.p4426': '100', 'A.p4427': '700', 'A.p4431': 'Impôt foncier', 'A.p4432': '40', 'A.p4433': '100', 'A.p4434': '40' };
  Object.entries(V).forEach(([k, v]) => { try { const f = form.getTextField(k); try { f.setMaxLength(undefined); } catch (e) { /* */ } f.setText(v); } catch (e) { /* Feld in dieser Ausgabe nicht vorhanden */ } });
  fs.writeFileSync(file, await pdf.save({ updateFieldAppearances: false }));
}
async function textPdf(file, lines) { const pdf = await PDFDocument.create(); const page = pdf.addPage([595, 842]); const f = await pdf.embedFont(StandardFonts.Helvetica); lines.forEach(([y, x, t]) => page.drawText(t, { x, y, size: 9, font: f })); fs.writeFileSync(file, await pdf.save()); }
// Zinsbescheinigung der Bank: Anfangssaldo = Restschuld der Vorjahres-Anlage
const pret = (file) => textPdf(file, [[780, 60, 'Certificat émis au nom de'], [766, 60, 'MUSTER MAX'], [753, 60, "5 RUE DE L'EXEMPLE"], [740, 60, 'Co-demandeur'], [726, 60, 'MUSTER MIA'], [690, 60, 'Solde redû au 31.12.2025 : 144.000,25 EUR'], [676, 60, 'Solde redû au 01.01.2025 : 150.000,50 EUR'], [662, 60, 'Intérêts échus 2025 en notre faveur : 4.800,10 EUR'], [648, 60, 'Subvention / Bonification étatique : 0,00 EUR'], [634, 60, "Taux d'intérêt : 3,03 % p.a."], [600, 60, 'Date: 31.12.2025 No: IBAN LU00 0011 0000 0000 0000'], [580, 60, "CERTIFICAT POUR L'ADMINISTRATION DES CONTRIBUTIONS DIRECTES"]]);
// Mietaufstellung der Verwaltung: je Einheit Kaltmiete + Nebenkosten = Brutto, Brutto − Verwaltung = Auszahlung; darunter Monatsübersicht
// Dividendenliste (erfunden): je Wertpapier Netto, Brutto, Steuer; ein Wert ohne ISIN, einer ohne Bruttobetrag, die Steuer-Summe wie in solchen Listen üblich als Brutto − Netto
const dividenden = (file) => { const rows = ['Steuerliste 2025 8 Wertpapiere mit Dividende · Netto und Brutto je Wertpapier, Summen unten', 'Nr Aktie ISIN Netto Brutto Steuern', 'ETF', '1 Muster Welt ETF LU00000MUST0 100,00 € 100,00 € 0,00 €', '2 Beispiel Europa ETF IE00000MUST5 200,00 € 200,00 € 0,00 €', 'Aktien', '3 Muster AG DE00000MUST0 73,62 € 100,00 € 26,38 €', '4 Example Corp US00000MUST3 85,00 € 100,00 € 15,00 €', '5 Exemple SA FR00000MUST3 75,00 € 100,00 € 25,00 €', '6 Insel Ltd BM00000MUST2 50,00 € 50,00 € 0,00 €', '7 Ohne Nummer AG 40,00 € 40,00 € 0,00 €', '8 Luecke SpA IT00000MUST8 37,00 € — —', 'Gesamt 2025 660,62 € 690,00 € 29,38 €', 'Netto = ausgezahlt, Brutto = vor Abzug. Bei 1 Aktie fehlt der Brutto-Wert.'];
  return textPdf(file, rows.map((t, i) => [800 - i * 16, 40, t])); };
const mieten = (file) => { const L = [[800, 40, 'Mieteinnahmen & -ausgaben 2025 – Zusammenfassung'], [786, 40, "Vermietete Immobilie: 5 Rue de l'Exemple, Musterdorf   Verwalter: Beispiel Gestion"], [760, 40, 'Objekt / Einheit Mandat Mieter Kaltmiete NK-VZ Brutto-Einn. Verwaltung Netto-Ausz.'],
    [746, 40, 'Appartement (Lot 1)'], [734, 40, '11 Mieter Eins 13.200,00 € 3.000,00 € 16.200,00 € 772,20 € 15.427,80 €'], [720, 40, 'Parking (Lot 2) 12'], [708, 40, 'Mieter Zwei'], [696, 40, '1.200,00 € 240,00 € 1.440,00 € 70,20 € 1.369,80 €'], [680, 40, 'GESAMT BEIDE EINHEITEN 14.400,00 € 3.240,00 € 17.640,00 € 842,40 € 16.797,60 €']];
  ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'].forEach((m, i) => L.push([640 - i * 13, 40, `${m} 2025 2 1.200,00 € 270,00 € 1.470,00 € 70,20 € 1.399,80 €`]));
  L.push([470, 40, 'JAHRESSUMME 2025 24 14.400,00 € 3.240,00 € 17.640,00 € 842,40 € 16.797,60 €']); return textPdf(file, L); };
// Ein Stapel in einer Datei: Seite 1 Grundsteuerbescheid, Seite 2 und 3 Jahresauszüge von Bausparverträgen, Seite 4 etwas Unbekanntes
async function stapel(file) {
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
  const pg = (lines) => { const page = pdf.addPage([595, 842]); lines.forEach((t, i) => page.drawText(t, { x: 50, y: 790 - i * 16, size: 10, font: f })); };
  pg(['Administration communale de la Ville de Musterdorf', "Bulletin de l'impôt foncier", 'Monsieur Max Muster', 'Période : Impôt foncier B_2025', 'IMPOT FONCIER B-2025 41,00', 'Total HTVA 41,00', 'Total à payer 41,00 € TTC']);
  const auszug = (anrede, name, nr, debut, rate, zins) => ['BHW Bausparkasse AG - Succursale de Luxembourg', anrede, name, "5, rue de l'Exemple", 'N° du contrat ' + nr, 'début du contrat ' + debut, `dépenses avec avant. fiscal ${(12 * rate + zins).toFixed(2).replace('.', ',')} €`, 'Extrait de compte 2025', "=== Compte d'épargne-immobilière ===", '31.12.2024 Report du solde 5.000,00']
    .concat(['06.01', '05.02', '05.03', '07.04', '05.05', '05.06', '07.07', '05.08', '05.09', '06.10', '05.11', '05.12'].map((d) => `${d}.2025 Versement ${rate.toFixed(2).replace('.', ',')}`)).concat([`31.12.2025 Intérêts créditeurs ${zins.toFixed(2).replace('.', ',')}`]);
  pg(auszug('Monsieur', 'Max Muster', '1 234 567 0 01', '03.01.2017', 56, 57.12)); pg(auszug('Madame', 'Lea Muster', '1 234 567 0 02', '20.11.2019', 112, 16.61));
  pg(['Sehr geehrter Herr Muster,', 'anbei erhalten Sie die gewünschten Unterlagen zu Ihrer Anfrage vom 3. März.', 'Mit freundlichen Grüßen', 'Beispiel GmbH']);
  fs.writeFileSync(file, await pdf.save());
}
// Bescheinigung eines Versicherers (erfunden): zwei Seiten Altersvorsorge (Art. 111bis), eine Prämienliste mit Summenzeile für eine Person, eine für beide
async function versicherer(file) {
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
  const pg = (lines) => { const page = pdf.addPage([595, 842]); lines.forEach((t, i) => page.drawText(t, { x: 50, y: 790 - i * 16, size: 10, font: f })); };
  const av = (nr, eff, prime) => ['BALOISE VIE LUXEMBOURG', "Certificat d'Assurance prévoyance-vieillesse (article 111bis L.I.R)", "Veuillez trouver ci-après les données relatives à votre contrat, pour l'exercice 2025", 'Numéro de contrat ' + nr, 'Effet du contrat ' + eff, 'Expiration du contrat 01.12.2045', "Prime émise de l'exercice " + prime + ' EUR', "Capital garanti à l'échéance 40 000,00 EUR", 'Monsieur Max MUSTER', "5, rue de l'Exemple"];
  pg(av('00/111111', '01.12.2017', '1 700,00')); pg([]); pg(av('00/222222', '01.12.2014', '1 500,00'));
  pg(['BALOISE VIE LUXEMBOURG', "Certificat d'Assurance 2025", 'Type de contrat / effet - expiration Contrat n° Prime totale (*)', 'Risiko-Leben', '01.12.2014 - 01.12.2045', '00/333333 157,28 EUR', 'Mixte Dix', '01.12.2024 - 01.12.2034', '00/444444 450,00 EUR', 'Total 607,28 EUR', "(*) Primes émises de l'exercice 2025, en principe déductibles comme dépenses spéciales.", 'Monsieur Max MUSTER']);
  pg(['BALOISE VIE LUXEMBOURG', "Certificat d'Assurance 2025", 'Type de contrat / effet - expiration Contrat n° Prime totale (*)', 'Solde restant', '01.01.2016 - 01.01.2031', '00/555555 600,00 EUR', 'Total 600,00 EUR', 'Monsieur Max MUSTER', 'Madame Mia MUSTER']);
  fs.writeFileSync(file, await pdf.save());
}
// Prämienrechnungen (erfunden): zwei Verträge der Partnerin (einer lebenslang, einer mit Ablauf) und ein Vertrag, der auch in der Steuerbescheinigung steht
async function praemien(file) {
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
  const pg = (lines) => { const page = pdf.addPage([595, 842]); lines.forEach((t, i) => page.drawText(t, { x: 50, y: 790 - i * 16, size: 10, font: f })); };
  const av = (nr, name, dauer, betrag) => ['BALOISE VIE LUXEMBOURG', 'Contrat n° ' + nr + '-0 Échéance: 01.12.2025', "Avis d'échéance", name, "5, rue de l'Exemple", 'Décompte de la prime à payer', 'Le contrat ' + nr + '-0 prend effet le 01.12.2014 et ' + dauer, "Le présent décompte est effectué pour l'échéance annuelle du 01.12.2025.", 'Total à payer ' + betrag + ' EUR'];
  pg(av('00/777777', 'MUSTER MIA', 'sa durée est viagère.', '1 500,00')); pg(av('00/888888', 'MUSTER MIA', 'expire le 01.12.2046.', '157,89')); pg(av('00/333333', 'MUSTER MAX', 'expire le 01.12.2045.', '157,28'));
  fs.writeFileSync(file, await pdf.save());
}
// Krankenversicherer (erfunden): Spalten je Versicherungsart und eine Betragszeile; Bausparauszug so, wie ihn die Texterkennung liefert (Bezeichnung und Betrag in getrennten Zeilen, Beträge verrutscht)
const kranken = (file) => textPdf(file, ['DKV Luxembourg S.A.', 'Herrn', 'Max MUSTER', "5, rue de l'Exemple", 'STEUERBESCHEINIGUNG', 'Die Gesellschaft bescheinigt, dass der Versicherungsnehmer im Jahr 2025 folgende Versicherungsbeiträge gezahlt hat.', 'Versicherungsnehmer Krankenkostenversicherung Tagegeldversicherung', '(Beträge in EUR - inkl. Versicherungssteuer)', 'Max MUSTER', 'Versicherte Person(en)', 'Mia MUSTER', 'Max MUSTER', '474,84 0,00', 'Die Bescheinigung ist auch in der LALUX easyAPP abrufbar.'].map((t, i) => [800 - i * 16, 40, t]));
const bausparOcr = (file) => textPdf(file, ['BHW Bausparkasse AG - Succursale de Luxembourg du contrat', 'Madame', 'Mia Muster montant du contrat', '14.000,00 €', 'début du contrat', '03.01.2017', '38,09', 'dépenses avec avant. fiscal', '729,12 €', "Compte d'épargne-immobilière ===", '31 12 2024. Report du solde', '06 01 2025 5.355,25', 'Versement', '05 02 2025 Versement 56,00', '05 03 2025 Versement 56,00', '07 04 2025 56,00', 'Versement', '05 05 2025 56,00', 'Versement', '05 06 2025 Versement 56,00', '07 07 2025 Versement 56,00', '05 08 2025 Versement 56,00', '05 09 2025 Versement 56,00', '06 10 2025 Versement 56,00', '05 11 2025 Versement 56,00', '05 12 2025 Versement 56,00', '31 12 2025 Intérêts crediteurs 56,00', 'Situation du 57,12', '6.084,37'].map((t, i) => [800 - i * 16, 40, t]));
// Steuerbescheinigung eines Konsumkredits (erfunden) und Zinsbescheinigung eines 2025 neu aufgenommenen Kredits
const autokredit = (file) => textPdf(file, [[780, 60, 'ATTESTATION FISCALE'], [760, 60, 'Par la présente, Beispiel Credit SA ayant son siège social à Bruxelles, déclare avoir accordé le 04/10/2022 un prêt à :'], [744, 60, 'MAX MUSTER, domicilié(e) à RUE DE L EXEMPLE 5, 9999 MUSTERDORF.'], [724, 60, 'But du prêt : voiture exemple'], [708, 60, 'Montant net : 12.000,00 EUR'], [692, 60, 'Montant échu en 2025 : 2.400,00 EUR dont 2.200,00 EUR en capital et 200,00 EUR en intérêts.'], [676, 60, 'Date : 31/12/2025']]);
const ratenkredit = (file) => textPdf(file, [[780, 60, 'ATTESTATION FISCALE'], [760, 60, 'Par la présente, Beispiel Credit SA ayant son siège social à Bruxelles, déclare avoir accordé le 01/02/2023 un prêt à :'], [744, 60, 'MAX MUSTER, domicilié(e) à RUE DE L EXEMPLE 5, 9999 MUSTERDORF.'], [724, 60, 'But du prêt : moto exemple'], [708, 60, 'Montant net : 10.000,00 EUR'], [692, 60, 'Montant brut : 10.881,12 EUR, remboursable en 48 mensualités de 226,69 EUR'], [676, 60, 'Date de la première échéance : 05/03/2023'], [660, 60, 'Montant échu en 2025 : 2.720,28 EUR dont 2.532,41 EUR en capital et 187,87 EUR en intérêts.'], [644, 60, 'Date : 31/12/2025']]);
// Rechnungen Chèque-Service Accueil (erfunden): März für zwei Kinder (zusammen über 450 €), April für ein Kind
async function csa(file) {
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
  const pg = (lines) => { const page = pdf.addPage([595, 842]); lines.forEach((t, i) => page.drawText(t, { x: 50, y: 790 - i * 16, size: 10, font: f })); };
  const inv = (no, kid, mat, du, au, rows, etat, total) => ['Administration communale de Musterdorf', 'Chèque-Service Accueil Facture', 'Max MUSTER', "5, rue de l'Exemple", 'N° Facture ' + no, 'Enfant ' + kid + ' (' + mat + ')', 'Période du ' + du + ' au ' + au, 'SEA Musterdorf (service d\'éducation et d\'accueil agréé)'].concat(rows, ["Participation totale de l'Etat " + etat + ' €', 'Participation totale des parents ' + total + ' €', 'Montant à régler ' + total + ' €']);
  pg(inv('2025.3.0001', 'Lea Muster', '2016010112345', '01/03/2025', '31/03/2025', ['Heures barème CSA 40,00 h 240,00 € 60,00 €', 'Repas barème CSA 10 45,00 € 0,00 €'], '60,00', '285,00'));
  pg(inv('2025.3.0002', 'Tim Muster', '2019020212345', '01/03/2025', '31/03/2025', ['Heures période scolaire 7h-19h* 10,00 h 0,00 € 60,00 €', 'Heures barème CSA 40,00 h 210,00 € 30,00 €', 'Repas barème CSA 9 40,00 € 0,00 €'], '90,00', '250,00'));
  pg(inv('2025.4.0003', 'Tim Muster', '2019020212345', '01/04/2025', '30/04/2025', ['Heures barème CSA 20,00 h 90,00 € 30,00 €', 'Repas barème CSA 2 10,00 € 0,00 €'], '30,00', '100,00'));
  fs.writeFileSync(file, await pdf.save());
}
const neukredit = (file) => textPdf(file, [[780, 60, 'Certificat émis au nom de'], [766, 60, 'MUSTER MAX'], [740, 60, 'Co-demandeur'], [726, 60, 'MUSTER MIA'], [690, 60, 'Solde redû au 31.12.2025 : 13.000,00 EUR'], [676, 60, 'Solde redû au 30.01.2025 : 16.000,00 EUR'], [662, 60, 'Intérêts échus 2025 en notre faveur : 500,00 EUR'], [648, 60, 'Subvention / Bonification étatique : 0,00 EUR'], [600, 60, 'Date: 31.12.2025 No: IBAN LU00 0011 0000 0000 1111'], [580, 60, "CERTIFICAT POUR L'ADMINISTRATION DES CONTRIBUTIONS DIRECTES"]]);
// Derselbe Bausparauszug noch einmal als eigene Datei, wie ihn die Texterkennung beim zweiten Scan liefert: Vertragsbeginn nicht gelesen, Vertragsnummer abgeschnitten. Dazu die Anschrift unter dem Namen.
const bausparZweit = (file) => textPdf(file, [[790, 50, 'BHW Bausparkasse AG - Succursale de Luxembourg'], [774, 50, 'Monsieur'], [758, 50, 'Max Muster'], [742, 50, "5, rue de l'Exemple"], [726, 50, 'L-9999 Musterdorf'], [700, 50, 'N° du contrat 1 234 567 0'], [684, 50, 'dépenses avec avant. fiscal 729,12 €'], [668, 50, 'Extrait de compte 2025'], [652, 50, "=== Compte d'épargne-immobilière ==="], [636, 50, '31.12.2024 Report du solde 5.000,00']]
  .concat(['06.01', '05.02', '05.03', '07.04', '05.05', '05.06', '07.07', '05.08', '05.09', '06.10', '05.11', '05.12'].map((d, i) => [620 - i * 14, 50, `${d}.2025 Versement 56,00`])).concat([[450, 50, '31.12.2025 Intérêts créditeurs 57,12'], [436, 50, 'Situation du compte au 31.12.2025 5.729,12']]));
// Zinsbescheinigung mit Zinszuschuss des Staates: den gibt es nur für die eigene Wohnung
const eigenheimkredit = (file) => textPdf(file, [[780, 60, 'Certificat émis au nom de'], [766, 60, 'MUSTER MAX'], [752, 60, "5 RUE DE L'EXEMPLE"], [738, 60, 'L-9999 MUSTERDORF'], [720, 60, 'Co-demandeur'], [706, 60, 'MUSTER MIA'], [690, 60, 'Solde redû au 31.12.2025 : 480.000,00 EUR'], [676, 60, 'Solde redû au 01.01.2025 : 495.000,00 EUR'], [662, 60, 'Intérêts échus 2025 en notre faveur : 9.000,00 EUR'], [648, 60, 'Subvention / Bonification étatique : 500,00 EUR'], [600, 60, 'Date: 31.12.2025 No: IBAN LU00 0011 0000 0000 2222'], [580, 60, "CERTIFICAT POUR L'ADMINISTRATION DES CONTRIBUTIONS DIRECTES"]]);
// Vordruck 100 des Vorjahres mit drei Krediten für die eigene Wohnung bei derselben Bank und mit gleicher Bezeichnung (Hauskredit und Renovierungskredite), dazu das Heiratsdatum
async function erklaerungDreiKredite(file) {
  const pdf = await PDFDocument.load(fs.readFileSync(path.join(__dirname, '..', 'public', 'assets', '100d-2025.pdf'))); const form = pdf.getForm();
  const V = { 'A.0101': 'Muster', 'A.0103': 'Max', 'F.0105': '1980010112345', 'A.0102': 'Muster', 'A.0104': 'Mia', 'F.0106': '1982020212345', 'A.0116': '5', 'A.0117': "rue de l'Exemple", 'A.0120': '9999', 'A.0121': 'Musterdorf', 'D.0305': '05.03.2016',
    'A.1033': 'BCEE', 'A.1034': 'Prêt Immobilier', 'N.1035': '495000', 'N.1036': '9500', 'A.1038': 'BCEE', 'A.1039': 'Prêt Immobilier', 'N.1040': '30000', 'N.1041': '1000', 'A.1043': 'BCEE', 'A.1044': 'Prêt Immobilier', 'N.1045': '20000', 'N.1046': '700', 'A.1048': 'Musterdorf', 'A.1049': '5', 'A.1050': "rue de l'Exemple", 'D.1051': '15/11/2012' };
  Object.entries(V).forEach(([k, v]) => { try { form.getTextField(k).setText(v); } catch (e) { /* Feld fehlt in dieser Fassung */ } });
  try { const r = form.getRadioGroup('R.0301'); const o = r.getOptions().find((x) => /mari/i.test(x.normalize('NFD'))); if (o) r.select(o); } catch (e) { /* ohne Familienstand */ }
  fs.writeFileSync(file, await pdf.save({ updateFieldAppearances: false }));
}
const renokredit = (file) => textPdf(file, [[780, 60, 'Certificat émis au nom de'], [766, 60, 'MUSTER MAX'], [740, 60, 'Co-demandeur'], [726, 60, 'MUSTER MIA'], [690, 60, 'Solde redû au 31.12.2025 : 28.000,00 EUR'], [676, 60, 'Solde redû au 01.01.2025 : 30.000,00 EUR'], [662, 60, 'Intérêts échus 2025 en notre faveur : 900,00 EUR'], [648, 60, 'Subvention / Bonification étatique : 0,00 EUR'], [600, 60, 'Date: 31.12.2025 No: IBAN LU00 0011 0000 0000 3333'], [580, 60, "CERTIFICAT POUR L'ADMINISTRATION DES CONTRIBUTIONS DIRECTES"]]);
// Jahresabrechnung der Hausverwaltung für den Eigentümer (eine Einheit je Abrechnung); „kurz“ = Datei bricht mitten in der Tabelle ab
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
function verwaltung(file, o) {
  const L = [[800, 40, 'Période du 01/01/2025 au 31/12/2025'], [786, 40, 'M. et Mme MUSTER Max et Mia'], [772, 40, 'DECOMPTE PROPRIETAIRE'], [758, 40, 'REVENUS LOCATIFS'], [744, 40, 'Date facture Libellé Loyers à recevoir Loyers encaissés Solde']]; let y = 730;
  const n = o.kurz ? 9 : 12; for (let i = 0; i < n; i++) { L.push([y, 40, `01/${String(i + 1).padStart(2, '0')}/2025 ${o.lot} - Loyer ${MOIS[i]} 2025, RESIDENCE EXEMPLE ${o.m} ${o.m} 0.00`]); y -= 13; }
  if (o.kurz) L.push([y, 40, `01/10/2025 ${o.lot} - Loyer`]);
  else { [`Totaux : ${o.tot} ${o.tot} 0.00`, 'DECOMPTE FINAL', `Total des revenus locatifs ${o.tot}`, `Avances sur charges ${o.av}`, `Total des frais à charge du propriétaire ${o.fr}`, `Total des honoraires ${o.hon}`, 'REVENU LOCATIF NET : 1.00 €'].forEach((x) => { L.push([y, 40, x]); y -= 13; }); }
  return textPdf(file, L);
}
// Monatsabrechnungen der Hausverwaltung (CRG): ein Blatt je Monat und Einheit, Wohnung und Stellplatz in einer Datei
async function crgDossier(file) {
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica); const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const pg = (lines) => { const page = pdf.addPage([595, 842]); lines.forEach((t, i) => page.drawText(t, { x: 50, y: 790 - i * 16, size: 10, font: f })); };
  [['168 A2.02', '1 000.00', '200.00', '50.00', '8.50', '58.50', '1 200.00'], ['071 P23', '100.00', '20.00', '5.00', '0.85', '5.85', '120.00']].forEach(([lot, loyer, av, hon, tva, dep, rec]) => mois.forEach((m, i) => pg([`CRG ${m} 2025 - Num. Mandat : 999`, 'EXEMPLE Gestion M. et Mme MUSTER Max et Mia', 'Libellé Dépenses Recettes Solde Date Tiers', `Lot : ${lot}`, `Loyer ${MOIS[i]} 2025, RESIDENCE EXEMPLE - Jean LOCATAIRE ${loyer} 23/12/2024`, `Avances sur charges : ${MOIS[i]} 2025, RESIDENCE EXEMPLE - Jean LOCATAIRE ${av} 23/12/2024`, `Honoraires / Gestion 5% ${hon} 23/12/2024`, `T.V.A S/Honoraires 17.00% ${tva} 23/12/2024`, `Total : ${dep} ${rec} 1 141.50`, `Totaux : ${dep} ${rec} 1 141.50`, 'Opérations sur propriétaire', `CRG ${mois[(i + 11) % 12].toUpperCase()} 2025 - NUM. MANDAT / : 999 /`, 'LU000000000000000000 / MUSTER M. 1 141.50 20/01/2025'])));
  fs.writeFileSync(file, await pdf.save());
}
async function makeCerts(dir) {
  fs.mkdirSync(dir, { recursive: true }); const p = (n) => path.join(dir, n); const forms = path.join(__dirname, 'fixtures', 'forms');
  await staat(p('lohn_staat.pdf')); await overlay(p('lohn_overlay.pdf'));
  await official(path.join(forms, '160f-2025.pdf'), p('lohn_160f_text.pdf'), false); await official(path.join(forms, '160d-2025.pdf'), p('lohn_160d_text.pdf'), false);
  await official(path.join(forms, '160f-2025.pdf'), p('lohn_160_felder.pdf'), true);
  await stapel(p('stapel_mehrere_belege.pdf')); await bausparZweit(p('bauspar_zweitscan.pdf')); await erklaerungDreiKredite(p('erklaerung_2024_drei_kredite.pdf')); await renokredit(p('renovierungskredit.pdf')); await crgDossier(p('verwaltung_monatsblaetter.pdf')); await verwaltung(p('verwaltung_wohnung.pdf'), { lot: 'APP 1 CH 168 A2.02', m: '1 000.00', tot: '12 000.00', av: '2 400.00', fr: '5.50', hon: '702.00' }); await verwaltung(p('verwaltung_wohnung_kopie.pdf'), { lot: 'APP 1 CH 168 A2.02', m: '1 000.00', tot: '12 000.00', av: '2 400.00', fr: '5.50', hon: '702.00' }); await verwaltung(p('verwaltung_stellplatz.pdf'), { lot: 'PARK 071 P23', m: '100.00', tot: '1 200.00', av: '240.00', fr: '2.50', hon: '70.20' }); await verwaltung(p('verwaltung_stellplatz_kurz.pdf'), { lot: 'PARK 071 P23', m: '100.00', kurz: true }); await eigenheimkredit(p('eigenheimkredit_zuschuss.pdf'));
  await jetons(p('sitzungsgelder.pdf')); await annex(p('anlage190_vorjahr_2024.pdf')); await pret(p('zinsbescheinigung.pdf')); await mieten(p('mieten_2025.pdf')); await dividenden(p('dividenden.pdf')); await versicherer(p('versicherer.pdf')); await praemien(p('praemienrechnungen.pdf')); await kranken(p('krankenversicherung.pdf')); await bausparOcr(p('bauspar_wie_texterkennung.pdf')); await autokredit(p('autokredit.pdf')); await neukredit(p('neukredit.pdf')); await csa(p('csa_rechnungen.pdf')); await ratenkredit(p('ratenkredit.pdf'));
  return { crg: p('verwaltung_monatsblaetter.pdf'), vwW: p('verwaltung_wohnung.pdf'), vwW2: p('verwaltung_wohnung_kopie.pdf'), vwP: p('verwaltung_stellplatz.pdf'), vwPk: p('verwaltung_stellplatz_kurz.pdf'), erkl3: p('erklaerung_2024_drei_kredite.pdf'), reno: p('renovierungskredit.pdf'), bsZweit: p('bauspar_zweitscan.pdf'), heim: p('eigenheimkredit_zuschuss.pdf'), stapel: p('stapel_mehrere_belege.pdf'), annex: p('anlage190_vorjahr_2024.pdf'), pret: p('zinsbescheinigung.pdf'), mieten: p('mieten_2025.pdf'), div: p('dividenden.pdf'), vers: p('versicherer.pdf'), praem: p('praemienrechnungen.pdf'), kranken: p('krankenversicherung.pdf'), bsOcr: p('bauspar_wie_texterkennung.pdf'), auto: p('autokredit.pdf'), neu: p('neukredit.pdf'), csa: p('csa_rechnungen.pdf'), raten: p('ratenkredit.pdf'), jetons: p('sitzungsgelder.pdf'), staat: p('lohn_staat.pdf'), overlay: p('lohn_overlay.pdf'), f: p('lohn_160f_text.pdf'), d: p('lohn_160d_text.pdf'), felder: p('lohn_160_felder.pdf') };
}
module.exports = { makeCerts };
if (require.main === module) makeCerts(path.join(__dirname, 'out')).then((r) => console.log(r));
