import pypdf,json,re,collections
def geo(fn):
    r=pypdf.PdfReader(fn); pages=[]; fields={}
    for pi,pg in enumerate(r.pages):
        mb=[float(x) for x in pg.mediabox]; pages.append({'w':mb[2]-mb[0],'h':mb[3]-mb[1]})
        for a in pg.get('/Annots',[]) or []:
            a=a.get_object()
            if a.get('/Subtype')!='/Widget': continue
            node=a; parts=[]; ft=None; ff=None; ml=None; opt=None; tu=None; q=None; da=None
            while node is not None:
                if '/T' in node: parts.insert(0,str(node['/T']))
                ft=ft or node.get('/FT'); ff=ff if ff is not None else node.get('/Ff'); ml=ml or node.get('/MaxLen'); opt=opt or node.get('/Opt'); tu=tu or node.get('/TU'); q=q if q is not None else node.get('/Q'); da=da or node.get('/DA')
                p=node.get('/Parent'); node=p.get_object() if p is not None else None
            name='.'.join(parts); rect=[float(x) for x in a['/Rect']]
            ap=a.get('/AP'); on=None
            if ap and '/N' in ap:
                n=ap['/N'].get_object()
                if hasattr(n,'keys'):
                    ks=[k for k in n.keys() if k!='/Off']; on=ks[0][1:] if ks else None
            fl=int(a.get('/F',0)); fsz=None
            if da:
                m=re.search(r'([\d.]+)\s+Tf',str(da)); fsz=float(m.group(1)) if m else None
            f=fields.setdefault(name,{'ft':str(ft),'ff':int(ff or 0),'ml':int(ml) if ml else None,'q':int(q or 0),'fs':fsz,'tu':str(tu) if tu else None,'w':[]})
            if opt and 'opt' not in f: f['opt']=[(str(o[1]) if isinstance(o,list) else str(o)) for o in opt]
            f['w'].append({'p':pi,'r':rect,'on':on,'hidden':bool(fl&2)})
    return r,pages,fields
def _names(x):
    o=x.get_object(); n=[]
    while o is not None:
        if '/T' in o: n.append(str(o['/T']))
        p=o.get('/Parent'); o=p.get_object() if p is not None else None
    return n
def scripts(r):
    af=r.trailer['/Root']['/AcroForm']; out={}
    def js_of(v):
        js=v.get_object().get('/JS'); return js.get_data().decode('latin1') if hasattr(js,'get_data') else str(js)
    def walk(f,parent=''):
        o=f.get_object(); name=(parent+'.' if parent else '')+str(o['/T']) if '/T' in o else parent
        aa=o.get('/AA')
        if aa:
            for k,v in aa.get_object().items(): out.setdefault(name,{})[k[1:]]=js_of(v)
        for kd in o.get('/Kids',[]) or []:
            ko=kd.get_object()
            if '/T' in ko: walk(kd,name)
            elif '/AA' in ko and name:
                for k,v in ko['/AA'].get_object().items(): out.setdefault(name,{}).setdefault(k[1:],js_of(v))
    for f in af['/Fields']: walk(f)
    co=['.'.join(reversed(_names(x))) for x in (af.get('/CO') or [])]
    return out,co
for fn,out in [('/home/claude/dl/100d-2025.pdf','f100'),('/home/claude/dl/190-210d-2025.pdf','f190')]:
    r,pages,fields=geo(fn); sc,co=scripts(r)
    W,H=pages[0]['w'],pages[0]['h']
    F=[]; skip=re.compile(r'^(I2\.|B\.|X\.|link$|listePagesImpression$)')
    for name,f in fields.items():
        if skip.match(name): continue
        s=sc.get(name,{}); ft=f['ft']; ff=f['ff']
        if ft=='/Sig': continue
        if ft=='/Btn': typ='push' if ff & 65536 else ('radio' if ff & 32768 else 'check')
        elif ft=='/Ch': typ='choice'
        else: typ='text'
        fmt=None; dec=None; Fs=s.get('F','')
        m=re.search(r'AFNumber_Format\((\d+)',Fs)
        if m: fmt='num'; dec=int(m.group(1))
        m=re.search(r'AFDate_FormatEx\("([^"]+)"',Fs)
        if m: fmt='date:'+m.group(1)
        tip=None
        if typ=='push':
            m=re.search(r'infomessage="([^"]+)"',s.get('E',''))
            if not m: continue
            tip=m.group(1)
        wd=[]
        for w in f['w']:
            x1,y1,x2,y2=w['r']; x1,x2=sorted([x1,x2]); y1,y2=sorted([y1,y2])
            wd.append([w['p'],round(x1,1),round(H-y2,1),round(x2-x1,1),round(y2-y1,1),w['on'] if typ in('radio','check') else None,1 if w['hidden'] else 0])
        e={'n':name,'t':typ,'w':wd}
        if ff&1: e['ro']=1
        if ff&(1<<24): e['comb']=1
        if ff&4096: e['ml']=1
        if f['ml']: e['max']=f['ml']
        if f['q']: e['q']=f['q']
        if f.get('fs'): e['fs']=f['fs']
        if f.get('opt'): e['opt']=f['opt']
        if fmt: e['fmt']=fmt
        if dec is not None: e['dec']=dec
        if tip: e['tip']=tip
        if f.get('tu') and typ!='push': e['tu']=f['tu']
        if 'C' in s: e['calc']=s['C']
        if 'V' in s and s['V'].lstrip().startswith('event.target.hidden'): e['vis']=s['V']
        F.append(e)
    data={'pages':len(pages),'W':W,'H':H,'fields':F,'co':co}
    json.dump(data,open(f'/home/claude/form/{out}.json','w'),ensure_ascii=False,separators=(',',':'))
    print(out,len(pages),W,H,len(F),collections.Counter(e['t'] for e in F),'calc',sum(1 for e in F if 'calc' in e),'co',len(co))
