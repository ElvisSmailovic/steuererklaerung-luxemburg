/* Füllt offizielle ACD-Formulare (AcroForm) anhand von Feldnamen wie "N.0701" */
(function (root) {
  'use strict';
  async function fillPdf(PDFLib, bytes, cases, opts) {
    opts = opts || {};
    const { PDFDocument, PDFTextField, PDFCheckBox, PDFRadioGroup, PDFName, PDFBool } = PDFLib;
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const form = doc.getForm();
    const byName = new Map(form.getFields().map((f) => [f.getName(), f]));
    const done = [], missing = [], errors = [];
    for (const [name, raw] of Object.entries(cases)) {
      const f = byName.get(name);
      if (!f) { missing.push(name); continue; }
      try {
        if (f instanceof PDFTextField) {
          let v = raw;
          if (typeof v === 'number') v = (Math.round(v * 100) / 100).toFixed(name.startsWith('F.') ? 0 : 2);
          v = String(v ?? '');
          const ml = f.getMaxLength(); if (ml && v.length > ml) v = v.slice(0, ml);
          if (opts.fontSize) {      // Vordruck ohne Schriftvorgabe (Anlage 180): feste Größe, und Feldrahmen mit vertauschten Ecken richtigstellen – sonst wird die Schrift winzig
            f.acroField.getWidgets().forEach((w) => { const r = w.getRectangle(); if (r.width < 0 || r.height < 0) w.setRectangle({ x: Math.min(r.x, r.x + r.width), y: Math.min(r.y, r.y + r.height), width: Math.abs(r.width), height: Math.abs(r.height) }); try { w.dict.set(PDFName.of('F'), PDFLib.PDFNumber.of(4)); } catch (e) { /* Feld bleibt, wie es ist */ } });
            try { f.setFontSize(opts.fontSize); } catch (e) { /* Größe bleibt automatisch */ }
          }
          f.setText(v);
          /* Summen- und Ergebnisfelder sind im amtlichen Vordruck versteckt, solange sie leer sind – das Formular blendet sie in Acrobat per Skript ein.
             Dieses Skript läuft hier nicht (und auch nicht in Edge, Chrome oder beim Druck): Ein Feld mit Wert wird deshalb sichtbar und druckbar gemacht, sonst fehlen im gespeicherten PDF alle Summen. */
          if (v.trim() !== '' && !/^-?0+(?:[.,]0+)?$/.test(v.trim())) f.acroField.getWidgets().forEach((w) => { try { const fl = w.dict.lookup(PDFName.of('F')); const n = fl && typeof fl.asNumber === 'function' ? fl.asNumber() : 0; if (n & 2) w.dict.set(PDFName.of('F'), PDFLib.PDFNumber.of((n & ~2) | 4)); } catch (e) { /* Feld bleibt, wie es ist */ } });
        } else if (f instanceof PDFCheckBox) { if (raw) f.check(); else f.uncheck(); }
        else if (f instanceof PDFRadioGroup) { const optsR = f.getOptions(); const val = optsR.find((o) => o === raw) || optsR.find((o) => o.normalize('NFD').replace(/[̀-ͯ]/g, '') === String(raw)); if (val) f.select(val); else { errors.push(name + ': Option ' + raw + ' fehlt'); continue; } }
        else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) {
          const o = f.getOptions(); const want = String(raw).toLowerCase();
          const hit = o.find((x) => x.toLowerCase() === want) || o.find((x) => x.toLowerCase().startsWith(want.slice(0, 4)));
          if (hit) f.select(hit); else if (f instanceof PDFLib.PDFDropdown && f.isEditable && f.isEditable()) f.select(String(raw)); else { errors.push(name + ': Auswahl ' + raw + ' nicht vorhanden'); continue; }
        }
        else if (f instanceof PDFLib.PDFDropdown || f instanceof PDFLib.PDFOptionList) {
          const o = f.getOptions(); const want = String(raw).toLowerCase();
          const hit = o.find((x) => x.toLowerCase() === want) || o.find((x) => x.toLowerCase().startsWith(want.slice(0, 4)));
          if (hit) f.select(hit); else if (f instanceof PDFLib.PDFDropdown && f.isEditable && f.isEditable()) f.select(String(raw)); else { errors.push(name + ': Auswahl ' + raw + ' nicht vorhanden'); continue; }
        }
        else { errors.push(name + ': Typ nicht unterstützt'); continue; }
        done.push(name);
      } catch (e) { errors.push(name + ': ' + e.message); }
    }
    try { form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFBool.True); } catch (e) { /* optional */ }
    const out = await doc.save({ updateFieldAppearances: true });
    return { bytes: out, done, missing, errors };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fillPdf }; else root.PdfFill = { fillPdf };
})(typeof window !== 'undefined' ? window : globalThis);
