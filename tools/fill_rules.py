"""Aus dem amtlichen Vordruck die Regeln „Auswahlfeld setzt anderes Feld“ lesen (z. B. Steuerbüro → Adresse)
und in public/assets/forms-def.js eintragen. Für jedes neue Steuerjahr nach dem Einsetzen des neuen PDFs ausführen:
    python3 tools/fill_rules.py public/assets/100d-2025.pdf def100
Liest die Prüfskripte (/V) der Auswahlfelder: doc.getField("ZIEL") … if (event.value=="A") { x.value="B" }."""
import sys, re, json, pypdf

def rules(pdf):
    r = pypdf.PdfReader(pdf); H = float(r.pages[0].mediabox[3]); out = {}; geo = {}
    def js(v):
        o = v.get_object().get('/JS'); o = o.get_object() if hasattr(o, 'get_object') else o
        return o.get_data().decode('latin-1') if hasattr(o, 'get_data') else str(o)
    for pi, pg in enumerate(r.pages):
        for a in pg.get('/Annots', []) or []:
            a = a.get_object(); node = a; parts = []
            while node is not None:
                if '/T' in node: parts.insert(0, str(node['/T']))
                p = node.get('/Parent'); node = p.get_object() if p is not None else None
            name = '.'.join(parts); x1, y1, x2, y2 = [float(v) for v in a['/Rect']]; x1, x2 = sorted([x1, x2]); y1, y2 = sorted([y1, y2])
            geo.setdefault(name, []).append([pi, round(x1, 1), round(H - y2, 1), round(x2 - x1, 1), round(y2 - y1, 1), None, 0])
            aa = a.get('/AA') or (a.get('/Parent').get_object().get('/AA') if a.get('/Parent') else None)
            if not aa or '/V' not in aa.get_object(): continue
            code = js(aa.get_object()['/V']); m = re.search(r'(\w+)\s*=\s*doc\.getField\("([^"]+)"\)', code)
            if not m: continue
            var, target = m.group(1), m.group(2); mp = {}
            for k, v in re.findall(r'event\.value\s*==\s*"([^"]*)"\s*\)\s*\{\s*' + re.escape(var) + r'\.value\s*=\s*"((?:[^"\\]|\\.)*)"', code):
                mp[k] = v.encode('latin-1').decode('unicode_escape').encode('latin-1').decode('utf-8', 'replace') if '\\' in v else v
            if mp: out[name] = {'to': target, 'map': mp}
    return out, geo

if __name__ == '__main__':
    pdf, key = sys.argv[1], sys.argv[2]; fr, geo = rules(pdf); path = 'public/assets/forms-def.js'
    src = open(path, encoding='utf-8').read(); m = re.match(r'(.*?window\.ASSETS=)(\{.*\})(;?\s*)$', src, re.S); A = json.loads(m.group(2)); D = A[key]
    names = {f['n']: f for f in D['fields']}
    for ch, rule in fr.items():
        if ch not in names: continue
        names[ch]['fill'] = rule
        if rule['to'] not in names:
            f = {'n': rule['to'], 't': 'text', 'w': geo.get(rule['to'], []), 'ml': 1, 'fs': 8.0}
            D['fields'].append(f); names[rule['to']] = f
        print(ch, '→', rule['to'], len(rule['map']), 'Einträge')
    open(path, 'w', encoding='utf-8').write(m.group(1) + json.dumps(A, ensure_ascii=False, separators=(',', ':')) + m.group(3))
