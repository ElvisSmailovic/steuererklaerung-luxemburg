#!/usr/bin/env python3
"""Baut aus public/ eine einzelne HTML-Datei, die ohne Server per Doppelklick läuft (dist/Steuererklaerung2025_Assistent.html).
Die Online-Version braucht diesen Schritt nicht – sie wird direkt aus public/ ausgeliefert."""
import base64, json, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
rd = lambda p, m='r': open(os.path.join(R, p), m, **({} if 'b' in m else {'encoding': 'utf-8'})).read()
b64 = lambda p: base64.b64encode(rd(p, 'rb')).decode()
html = rd('index.html')
html = html.replace('<link rel="stylesheet" href="css/app.css">', '<style>\n' + rd('css/app.css') + '</style>')
html = re.sub(r'<link rel="(icon|manifest)"[^>]*>\n?', '', html)
def script(m):
    src = m.group(1)
    if src in ('version.js', 'js/update.js', 'js/pwa.js'): return ''   # Updates, Versionen und App-Installation gibt es nur online
    js = rd(src)
    if src == 'assets/forms-def.js':
        A = json.loads(js[js.index('window.ASSETS=') + 14:].rstrip().rstrip(';'))
        A['img100'] = ['data:image/webp;base64,' + b64(p) for p in A['img100']]; A['img190'] = ['data:image/webp;base64,' + b64(p) for p in A['img190']]
        A['blank100'] = b64(A.pop('blank100Url')); A['blank190'] = b64(A.pop('blank190Url'))
        js = 'window.ASSETS=' + json.dumps(A, ensure_ascii=False, separators=(',', ':')) + ';'
    return '<script>' + js.replace('</script', '<\\/script') + '</script>'
html = re.sub(r'<script src="([^"]+)"></script>', script, html)
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, '..', 'dist', 'Steuererklaerung2025_Assistent.html')
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True); open(out, 'w', encoding='utf-8').write(html)
print(os.path.abspath(out), round(len(html) / 1e6, 2), 'MB')
