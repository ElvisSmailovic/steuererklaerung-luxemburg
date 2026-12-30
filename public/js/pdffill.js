/* Füllt offizielle ACD-Formulare (AcroForm) anhand von Feldnamen wie "N.0701" */
(function (root) {
  'use strict';
  /* ---------- Eigene Feld-Darstellung ----------
     Der amtliche Vordruck gibt für fast alle Felder keine Schriftgröße vor und formatiert Zahlen per Skript, das nur in Acrobat läuft. Ohne eigene Darstellung zeigt jeder Betrachter
     (Edge, Chrome, Vorschau) etwas anderes: riesige oder winzige Schrift, „170960.56“ statt „170.960,56“, Ziffern neben den Kästchen. Deshalb bekommt jedes Feld hier eine feste
     Darstellung: einheitliche Schrift, Zahlen wie im Vordruck vorgesehen, Kästchenfelder Ziffer für Ziffer. Die Feldwerte selbst bleiben unverändert (so liest sie die Verwaltung aus). */
  function fmtNumber(v, nDec, sep) {
    const neg = v < 0 && Math.abs(v) >= 0.5 * Math.pow(10, -nDec); const parts = Math.abs(v).toFixed(nDec).split('.'); const th = sep === 0 ? ',' : sep === 2 ? '.' : sep === 4 ? '\'' : ''; const dc = sep === 2 || sep === 3 ? ',' : '.';
    return (neg ? '-' : '') + (th ? parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, th) : parts[0]) + (parts[1] ? dc + parts[1] : '');
  }
  function makeLook(PDFLib, doc) {
    const { PDFName, PDFNumber } = PDFLib; const N = (x) => PDFName.of(x); const font = doc.embedStandardFont(PDFLib.StandardFonts.Helvetica); const okCh = new Map();
    const clean = (t) => Array.from(String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/\t/g, ' ')).map((ch) => { if (ch === '\n') return ch; if (!okCh.has(ch)) { let ok = true; try { font.encodeText(ch); } catch (e) { ok = false; } okCh.set(ch, ok); } return okCh.get(ch) ? ch : '?'; }).join('');
    const wid = (t, size) => font.widthOfTextAtSize(t, size); const nums = (a) => { try { return a.asArray().map((x) => x.asNumber()); } catch (e) { return null; } }; const n3 = (x) => String(Math.round(x * 1000) / 1000);
    const col = (c, stroke) => (!c || !c.length ? '' : c.length === 1 ? `${n3(c[0])} ${stroke ? 'G' : 'g'}` : c.length === 3 ? `${c.map(n3).join(' ')} ${stroke ? 'RG' : 'rg'}` : c.length === 4 ? `${c.map(n3).join(' ')} ${stroke ? 'K' : 'k'}` : '');
    function script(af) { try { const aa = af.dict.lookup(N('AA')); const a = aa && aa.lookup(N('F')); const j = a && a.lookup(N('JS')); if (!j) return ''; if (typeof j.decodeText === 'function') return j.decodeText(); const u = PDFLib.decodePDFRawStream(j).decode(); let t = ''; for (let i = 0; i < u.length; i++) t += String.fromCharCode(u[i]); return t; } catch (e) { return ''; } }
    /* Zahl so anzeigen, wie es das Formatskript des Feldes vorsieht (AFNumber_Format(Nachkommastellen, Trennzeichen, …)) */
    function show(af, raw, fallback) { if (typeof raw !== 'number' || !isFinite(raw)) return fallback; const m = /AFNumber_Format\(\s*(\d+)\s*,\s*(\d+)/.exec(script(af)); return m ? fmtNumber(raw, +m[1], +m[2]) : fallback; }
    function wrap(text, size, maxW) { const out = []; String(text).split('\n').forEach((par) => { let line = ''; par.split(/ +/).forEach((word) => { const t = line ? line + ' ' + word : word; if (!line || wid(t, size) <= maxW) line = t; else { out.push(line); line = word; } }); out.push(line); }); return out; }
    /* o: text, align (0 links, 1 Mitte, 2 rechts), comb (Zahl der Kästchen oder 0), multi, size (Vorgabe oder 0), color (Operator aus dem Feld oder ''), cap (höchste Schriftgröße) */
    function draw(w, o) {
      let r = w.getRectangle(); if (r.width < 0 || r.height < 0) r = { x: Math.min(r.x, r.x + r.width), y: Math.min(r.y, r.y + r.height), width: Math.abs(r.width), height: Math.abs(r.height) };      /* vertauschte Ecken nur für die Darstellung richtigstellen – das Feld selbst bleibt unverändert */
      const W = r.width, H = r.height; if (!(W > 0 && H > 0)) return; const mk = w.dict.lookup(N('MK')); let rot = 0, bg = null, bc = null; if (mk && mk.lookup) { const R = mk.lookup(N('R')); if (R && R.asNumber) rot = ((R.asNumber() % 360) + 360) % 360; const g = mk.lookup(N('BG')); if (g) bg = nums(g); const c = mk.lookup(N('BC')); if (c) bc = nums(c); }
      let bw = 1; try { const bs = w.dict.lookup(N('BS')); const x = bs && bs.lookup && bs.lookup(N('W')); if (x && x.asNumber) bw = x.asNumber(); } catch (e) { bw = 1; }
      const side = rot === 90 || rot === 270; const lw = side ? H : W, lh = side ? W : H; const ops = ['q'];
      if (rot === 90) ops.push(`0 1 -1 0 ${n3(W)} 0 cm`); else if (rot === 180) ops.push(`-1 0 0 -1 ${n3(W)} ${n3(H)} cm`); else if (rot === 270) ops.push(`0 -1 1 0 0 ${n3(H)} cm`);
      if (bg && col(bg)) ops.push(col(bg), `0 0 ${n3(lw)} ${n3(lh)} re f`);
      if (bc && col(bc, true) && bw > 0) { ops.push(col(bc, true), `${n3(bw)} w`, `${n3(bw / 2)} ${n3(bw / 2)} ${n3(lw - bw)} ${n3(lh - bw)} re S`); if (o.comb > 1) { for (let i = 1; i < o.comb; i++) ops.push(`${n3(i * lw / o.comb)} 0 m ${n3(i * lw / o.comb)} ${n3(lh)} l S`); } }
      const text = clean(o.text); const pad = 2; const cap = o.cap || 9; const colorOp = o.color || '0 g';
      if (text.trim() !== '') {
        ops.push('/Tx BMC', 'q', `0 0 ${n3(lw)} ${n3(lh)} re W n`, 'BT', colorOp);
        if (o.comb > 1) {
          const cw = lw / o.comb; let size = Math.min(o.size > 0 ? o.size : cap, lh * 0.66, cw * 1.1); size = Math.max(4, size); const y = (lh - size * 0.718) / 2; ops.push(`/F0 ${n3(size)} Tf`); let px = 0, py = 0;
          Array.from(text.replace(/\n/g, '')).slice(0, o.comb).forEach((ch, i) => { const x = i * cw + (cw - wid(ch, size)) / 2; ops.push(`${n3(x - px)} ${n3(y - py)} Td`, `${font.encodeText(ch)} Tj`); px = x; py = y; });
        } else if (o.multi || /\n/.test(text)) {
          let size = Math.min(o.size > 0 ? o.size : cap, cap); let lines = wrap(text, size, lw - 2 * pad); while (size > 4.5 && lines.length * size * 1.15 > lh - 2) { size -= 0.5; lines = wrap(text, size, lw - 2 * pad); }
          ops.push(`/F0 ${n3(size)} Tf`); const lead = size * 1.15; const top = lines.length === 1 ? (lh - size * 0.718) / 2 : lh - 1.5 - size * 0.86;
          lines.forEach((ln, i) => { if (!ln) return; const x = o.align === 2 ? lw - pad - wid(ln, size) : o.align === 1 ? (lw - wid(ln, size)) / 2 : pad; ops.push(`1 0 0 1 ${n3(x)} ${n3(top - i * lead)} Tm`, `${font.encodeText(ln)} Tj`); });
        } else {
          let size = Math.min(o.size > 0 ? o.size : cap, lh * 0.66); size = Math.max(4, size); while (size > 5 && wid(text, size) > lw - 2 * pad) size -= 0.25;      /* sehr langer Text: bis 5 pt verkleinern, der Rest wird am Feldrand abgeschnitten */
          const tw = wid(text, size); const x = o.align === 2 ? lw - pad - tw : o.align === 1 ? (lw - tw) / 2 : pad; const y = (lh - size * 0.718) / 2;
          ops.push(`/F0 ${n3(size)} Tf`, `${n3(Math.max(0.5, x))} ${n3(y)} Td`, `${font.encodeText(text)} Tj`);
        }
        ops.push('ET', 'Q', 'EMC');
      }
      ops.push('Q');
      const stream = doc.context.stream(ops.join('\n'), { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, W, H], Resources: { Font: { F0: font.ref } } });
      w.dict.set(N('AP'), doc.context.obj({ N: doc.context.register(stream) }));
    }
    function field(f, displayText, opts) {
      const af = f.acroField; let da = ''; try { da = (af.getDefaultAppearance && af.getDefaultAppearance()) || ''; } catch (e) { da = ''; }
      const ms = /\/\S+\s+([\d.]+)\s+Tf/.exec(String(da)); const size = ms ? +ms[1] : 0; const mc = /((?:-?[\d.]+\s+){1,4})(g|rg|k)(?=\s|$)/.exec(String(da)); const color = mc ? mc[1].trim() + ' ' + mc[2] : '';      /* Größe und Farbe aus der Vorgabe des Feldes, in beliebiger Reihenfolge */
      let flags = 0; try { flags = af.getFlags ? af.getFlags() : 0; } catch (e) { flags = 0; } let ml = 0; try { ml = (f.getMaxLength && f.getMaxLength()) || 0; } catch (e) { ml = 0; } let align = 0; try { align = f.getAlignment ? f.getAlignment() : 0; } catch (e) { align = 0; }
      const comb = (flags & (1 << 24)) && ml > 1 ? ml : 0; const multi = !!(flags & (1 << 12));
      af.getWidgets().forEach((w) => { try { draw(w, { text: displayText, align, comb, multi, size, color, cap: (opts && opts.fontSize) || 9 }); } catch (e) { /* Darstellung dieses Feldes bleibt, wie sie war */ } });
    }
    return { field, show };
  }
  /* Geänderte Objekte an die Originaldatei anhängen (wie Adobe Reader beim Speichern): Die Bytes des amtlichen Vordrucks bleiben unverändert, seine Signatur für die Nutzungsrechte bleibt gültig. */
  /* Höchste Objektnummer, die in der Datei vergeben ist. Die Bibliothek zählt Sammel- und Querverweis-Objekte nicht mit – neue Objekte bekämen sonst deren Nummern und die Datei wäre zerstört. */
  function fileObjectCount(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); let max = 0; const str = (from, to) => { let t = ''; for (let i = Math.max(0, from); i < Math.min(b.length, to); i++) t += String.fromCharCode(b[i]); return t; };
    const offs = []; { const pat = [115, 116, 97, 114, 116, 120, 114, 101, 102]; for (let i = 0; i + pat.length < b.length; i++) { if (b[i] !== 115) continue; let ok = true; for (let k = 1; k < pat.length; k++) if (b[i + k] !== pat[k]) { ok = false; break; } if (ok) { const m = /^startxref\s+(\d+)/.exec(str(i, i + 40)); if (m) offs.push(+m[1]); i += 8; } } }
    offs.forEach((o) => { const t = str(o, o + 6000); const head = /^\s*(\d+)\s+\d+\s+obj/.exec(t); if (head) max = Math.max(max, +head[1] + 1); const cut = /^\s*xref/.test(t) ? t.slice(t.indexOf('trailer') >= 0 ? t.indexOf('trailer') : 0) : t.slice(0, t.indexOf('stream') > 0 ? t.indexOf('stream') : 3000); const m = /\/Size\s+(\d+)/.exec(cut); if (m) max = Math.max(max, +m[1]); });
    return max;
  }
  async function saveIncremental(PDFLib, origBytes, doc) {
    const orig = origBytes instanceof Uint8Array ? origBytes : new Uint8Array(origBytes);
    const base = await PDFLib.PDFDocument.load(orig, { ignoreEncryption: true, updateMetadata: false });
    await doc.flush();
    const ser = (o) => { const b = new Uint8Array(o.sizeInBytes()); o.copyBytesInto(b, 0); return b; };
    const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
    const changed = [];
    for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
      const nb = ser(obj); const old = base.context.lookup(ref); if (old) { let ob = null; try { ob = ser(old); } catch (e) { ob = null; } if (ob && same(ob, nb)) continue; }
      changed.push({ num: ref.objectNumber, gen: ref.generationNumber, bytes: nb });
    }
    if (!changed.length) return orig;
    /* Ende der Originaldatei: letzter Querverweis-Abschnitt */
    let tail = ''; for (let i = Math.max(0, orig.length - 2048); i < orig.length; i++) tail += String.fromCharCode(orig[i]);
    const ms = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(tail); if (!ms) throw new Error('Ende der PDF-Datei nicht gefunden'); const prev = +ms[1];
    let at = ''; for (let i = prev; i < Math.min(orig.length, prev + 12); i++) at += String.fromCharCode(orig[i]); const classic = /^\s*xref/.test(at);
    const enc = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
    const parts = []; let pos = orig.length; const push = (u) => { parts.push(u); pos += u.length; };
    push(enc('\r\n')); changed.sort((a, b) => a.num - b.num);
    for (const c of changed) { c.off = pos; push(enc(`${c.num} ${c.gen} obj\n`)); push(c.bytes); push(enc('\nendobj\n')); }
    const ti = doc.context.trailerInfo; const maxNum = Math.max(doc.context.largestObjectNumber, ...changed.map((c) => c.num));
    const trailer = (size) => `/Size ${size} /Root ${ti.Root} ${ti.Info ? '/Info ' + ti.Info + ' ' : ''}${ti.ID ? '/ID ' + String(ti.ID).replace(/\s+/g, ' ') + ' ' : ''}/Prev ${prev}`;
    const xoff = pos;
    if (classic) {
      let x = 'xref\n'; for (const c of changed) x += `${c.num} 1\n${String(c.off).padStart(10, '0')} ${String(c.gen).padStart(5, '0')} n\r\n`;
      push(enc(x + `trailer\n<< ${trailer(maxNum + 1)} >>\n`));
    } else {
      const xnum = maxNum + 1; const rows = changed.map((c) => [c.num, c.off, c.gen]).concat([[xnum, xoff, 0]]); const data = new Uint8Array(rows.length * 7); const idx = [];
      rows.forEach((r, i) => { const o = i * 7; data[o] = 1; data[o + 1] = (r[1] >>> 24) & 255; data[o + 2] = (r[1] >>> 16) & 255; data[o + 3] = (r[1] >>> 8) & 255; data[o + 4] = r[1] & 255; data[o + 5] = (r[2] >>> 8) & 255; data[o + 6] = r[2] & 255; const last = idx[idx.length - 1]; if (last && last[0] + last[1] === r[0]) last[1]++; else idx.push([r[0], 1]); });
      push(enc(`${xnum} 0 obj\n<< /Type /XRef ${trailer(xnum + 1)} /W [ 1 4 2 ] /Index [ ${idx.map((p) => p.join(' ')).join(' ')} ] /Length ${data.length} >>\nstream\n`)); push(data); push(enc('\nendstream\nendobj\n'));
    }
    push(enc(`startxref\n${xoff}\n%%EOF\n`));
    const out = new Uint8Array(pos); out.set(orig, 0); let p = orig.length; for (const u of parts) { out.set(u, p); p += u.length; }
    return out;
  }
  async function fillPdf(PDFLib, bytes, cases, opts) {
    opts = opts || {};
    const { PDFDocument, PDFTextField, PDFCheckBox, PDFRadioGroup, PDFName, PDFBool } = PDFLib;
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });      /* Angaben zum Dokument (Ersteller, Datum) bleiben, wie sie im amtlichen Vordruck stehen */
    try { const n = fileObjectCount(bytes); if (n - 1 > doc.context.largestObjectNumber) doc.context.largestObjectNumber = n - 1; } catch (e) { /* dann wird unten neu geschrieben */ opts = Object.assign({}, opts, { rewrite: true }); }
    const form = doc.getForm();
    const byName = new Map(form.getFields().map((f) => [f.getName(), f]));
    const done = [], missing = [], errors = []; const look = makeLook(PDFLib, doc); const shown = new Map();
    for (const [name, raw] of Object.entries(cases)) {
      const f = byName.get(name);
      if (!f) { missing.push(name); continue; }
      try {
        if (f instanceof PDFTextField) {
          let v = raw;
          if (typeof v === 'number') v = (Math.round(v * 100) / 100).toFixed(name.startsWith('F.') ? 0 : 2);
          v = String(v ?? '');
          const ml = f.getMaxLength(); if (ml && v.length > ml) v = v.slice(0, ml);
          if (opts.fontSize) {      /* Anlage 180: Felder druckbar machen; Größe und Lage der Schrift regelt die eigene Darstellung */
            f.acroField.getWidgets().forEach((w) => { try { const fl = w.dict.lookup(PDFName.of('F')); const n = fl && typeof fl.asNumber === 'function' ? fl.asNumber() : 0; if (!(n & 4)) w.dict.set(PDFName.of('F'), PDFLib.PDFNumber.of(n | 4)); } catch (e) { /* Feld bleibt, wie es ist */ } });
          }
          f.setText(v); shown.set(name, look.show(f.acroField, typeof raw === 'number' ? Math.round(raw * 100) / 100 : raw, v));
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
    /* Jedes Text- und Auswahlfeld bekommt seine feste Darstellung – auch leere (Hintergrund, Rahmen), damit kein Betrachter selbst etwas erfinden muss */
    for (const f of form.getFields()) {
      try {
        const name = f.getName();
        if (f instanceof PDFTextField) { const has = f.acroField.getWidgets().every((w) => w.dict.lookup(PDFName.of('AP'))); if (shown.has(name)) look.field(f, shown.get(name), opts); else if (!has) look.field(f, f.getText() || '', opts); }
        else if (f instanceof PDFLib.PDFDropdown) { const has = f.acroField.getWidgets().every((w) => w.dict.lookup(PDFName.of('AP'))); let sel = ''; if (done.includes(name)) { try { sel = (f.getSelected() || [])[0] || ''; } catch (e) { sel = ''; } } if (done.includes(name) || !has) look.field(f, sel, opts); }
      } catch (e) { errors.push(f.getName() + ': Darstellung ' + e.message); }
    }
    /* Verlangt der Vordruck ausdrücklich, dass der Betrachter die Darstellung neu erfindet, wird das abgestellt; sonst bleibt das Formularverzeichnis unberührt */
    try { const na = form.acroForm.dict.lookup(PDFName.of('NeedAppearances')); if (na && String(na) === 'true') form.acroForm.dict.set(PDFName.of('NeedAppearances'), PDFBool.False); } catch (e) { /* optional */ }
    /* Speichern wie Adobe Reader: Änderungen werden an den amtlichen Vordruck angehängt, seine Bytes und damit seine Signatur für die Nutzungsrechte bleiben unverändert.
       Nur so nimmt MyGuichet die Datei als Hauptformular an. Klappt das Anhängen nicht, wird wie früher neu geschrieben. */
    let out = null, appended = false;
    if (!opts.rewrite) { try { out = await saveIncremental(PDFLib, bytes, doc); appended = true; } catch (e) { errors.push('Anhängen: ' + (e.message || e)); out = null; } }
    if (!out) out = await doc.save({ updateFieldAppearances: false });
    return { bytes: out, done, missing, errors, appended };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { fillPdf, fmtNumber, saveIncremental }; else root.PdfFill = { fillPdf, fmtNumber, saveIncremental };
})(typeof window !== 'undefined' ? window : globalThis);
