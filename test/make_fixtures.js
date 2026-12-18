'use strict';
/* Erzeugt die erfundenen Test-PDFs in test/fixtures/ (ausgefüllter Vordruck 100 + Anlage 190 des Musterhaushalts). */
const fs = require('fs'), path = require('path'), P = path.join(__dirname, '..', 'public');
const PDFLib = require(path.join(P, 'vendor/pdf-lib.min.js')), E = require(path.join(P, 'js/engine.js')), { fillPdf } = require(path.join(P, 'js/pdffill.js'));
const s = require('./sample.js');
(async () => {
  const a = await fillPdf(PDFLib, fs.readFileSync(path.join(P, 'assets/100d-2025.pdf')), E.compute(s, 'AB').cases);
  fs.writeFileSync(path.join(__dirname, 'fixtures/Erklaerung_2024.pdf'), a.bytes);
  const it = s.items.find((i) => i.type === 'rental');
  const b = await fillPdf(PDFLib, fs.readFileSync(path.join(P, 'assets/190-210d-2025.pdf')), E.cases190(it, s, E.rental(it)));
  fs.writeFileSync(path.join(__dirname, 'fixtures/Anlage190_2024.pdf'), b.bytes);
  console.log('Vordruck 100:', a.done.length, 'Felder ·', 'Anlage 190:', b.done.length, 'Felder ·', 'Fehler:', a.errors.length + b.errors.length);
})();
