"""Draws UI-200 to UI-210 (the screens of the screens run, PR #593, that had no drawing) as built, in dark glass with
kit.py and in the three other themes with themes.py. Run: python3 gen-ui-200.py <outdir>. Text is the built screens'
(packages/i18n/src/ro-screens-s1.ts, -s3, -s4, -s5.ts); names, dates and values are sample facts."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from themes import T,transform
out=sys.argv[1] if len(sys.argv)>1 else '.'

def small(t,mt=0): return f'<p style="margin:{mt}px 0 0;font-size:14px;line-height:20px;color:{MUT}">{t}</p>'
def h2(t,mt=24): return f'<h2 style="margin:{mt}px 0 8px;font-size:18px;line-height:26px;font-weight:600">{t}</h2>'
def back(): return f'<div style="display:flex;align-items:center;gap:4px;min-height:44px;font-weight:600;color:{LINK}">{ICO["l"]}Înapoi</div>'
def pill(t,kind='s'):
    st={'p':f'border:0;background:{BRAND};color:#000','s':f'border:1px solid #92e82a8c;background:#92e82a47;color:{INK}','t':f'border:0;background:none;color:{LINK}'}[kind]
    return f'<button style="min-height:44px;padding:0 {12 if kind=="t" else 20}px;border-radius:999px;{st};font:inherit;font-size:16px;font-weight:700">{t}</button>'
def acts(*items): return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px">'+''.join(items)+'</div>'
def link(t): return f'<a href="#" style="display:flex;align-items:center;min-height:44px;color:{LINK};font-weight:600">{t}</a>'
def seg(legend,items,on=None):
    opts=''.join(f'<span role="radio" aria-checked="{str(t==on).lower()}" style="display:flex;align-items:center;justify-content:center;gap:4px;flex:1 1 auto;min-height:44px;padding:0 16px;border-radius:999px;font-size:14px;border:1px solid {BRAND if t==on else BD};background:{"#92e82a47" if t==on else "#ffffff14"}">{ICO["check"] if t==on else ""}{t}</span>' for t in items)
    return f'<div role="radiogroup" aria-label="{legend}" style="margin-bottom:16px"><div style="font-size:14px;line-height:20px;margin-bottom:4px">{legend}</div><div style="display:flex;flex-wrap:wrap;gap:8px">{opts}</div></div>'
def radios(legend,items,on):
    opts=''.join(f'<div role="radio" aria-checked="{str(t==on).lower()}" style="display:flex;align-items:center;gap:8px;min-height:44px"><span style="box-sizing:border-box;width:22px;height:22px;border-radius:999px;border:{"7px solid "+BRAND if t==on else "1px solid "+BD};background:#ffffff1f"></span>{t}</div>' for t in items)
    return f'<div role="radiogroup" aria-label="{legend}" style="margin-bottom:16px"><div style="font-size:14px;line-height:20px;margin-bottom:4px">{legend}</div>{opts}</div>'
def check(label,on=False):
    box=f'<span style="flex:none;box-sizing:border-box;width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;border:1px solid {BRAND if on else BD};background:{BRAND if on else "#ffffff1f"};color:#000">{ICO["check"] if on else ""}</span>'
    return f'<div role="checkbox" aria-checked="{str(on).lower()}" style="display:flex;align-items:center;gap:8px;min-height:44px">{box}<span>{label}</span></div>'
def card(inner,mt=12): return f'<div style="border-radius:26px;padding:16px;margin-top:{mt}px;{glass()}">{inner}</div>'
def item(inner,first=False): return f'<div style="padding:16px 0;border-top:{0 if first else 1}px solid {BD}">{inner}</div>'
def name(t): return f'<div style="font-size:18px;line-height:26px;font-weight:600">{t}</div>'
def dl(rows): return '<dl style="margin:8px 0">'+''.join(f'<dt style="font-size:14px;line-height:20px;color:{MUT}">{k}</dt><dd style="margin:0 0 8px">{v}</dd>' for k,v in rows)+'</dl>'
def emit(uid,title,body,height=844,navk='x',signed=True):
    html=page(title,body,navk=navk,acct=signed,navbar=signed).replace('height:844px',f'height:{height}px').replace('"height":844',f'"height":{height}')
    write(out,uid,title,html)
    for th in T: write(out,f'{uid}-{th}',title,transform(html,th))

def todo(label,kind,state,first=False):
    return item(f'<div>{label}</div><div role="status" style="font-size:14px;line-height:20px;color:{MUT};margin-top:4px">{kind} · {state}</div>'
        +acts(pill('Făcut','p' if state=='Făcut' else 's'),pill('Sărit','p' if state=='Sărit' else 's')),first)
emit('UI-200','Lista de azi (SCR-146)',back()+H1('Lista de azi')+P('30 decembrie 2026')
 +todo('Iaurt cu ovăz (exemplu)','Masă','Făcut',True)+todo('Salată cu pui (exemplu)','Masă','Planificat')+todo('Antrenament picioare (exemplu)','Antrenament','Sărit')
 +h2('Adaugă în listă',8)+seg('Ce adaugi',['Masă','Antrenament'],'Masă')+field('Denumire')+pill('Adaugă'),1000,navk='j')

emit('UI-201','Calculator corporal (SCR-147)',back()+H1('Calculator corporal')+P('Valorile sunt estimări și nu se salvează.')
 +field('Vârsta (ani)','30')+field('Înălțimea (cm)','170')+field('Greutatea (kg)','65')+seg('Sex',['Feminin','Masculin'],'Feminin')
 +radios('Nivel de activitate (factor)',['Sedentar (1,2)','Ușor activ (1,375)','Moderat activ (1,55)','Foarte activ (1,725)','Extrem de activ (1,9)'],'Moderat activ (1,55)')
 +btn1('Calculează')+h2('Rezultate')+dl([('Indice de masă corporală (IMC)','22,5'),('Metabolism bazal','1.402 kcal pe zi'),('Necesar caloric zilnic','2.172 kcal pe zi')]),1280)

def status(t,kind): return tag(t,kind)
emit('UI-202','Cereri către antrenori (SCR-145)',back()+H1('Cereri către antrenori')
 +h2('Primite',8)+card(name('Cerere primită 28 dec.')+'<div style="margin:8px 0">'+status('În așteptare','info')+'</div><div>Aș vrea un program de forță, de trei ori pe săptămână (exemplu).</div>'+acts(pill('Acceptă','p'),pill('Refuză')),0)
 +h2('Trimise')+card(name('Cerere trimisă 20 dec.')+'<div style="margin:8px 0">'+status('Acceptată','ok')+'</div><div>Caut un antrenor pentru antrenamente online (exemplu).</div>'+link('Vezi profilul antrenorului')
   +'<p style="margin:8px 0">Antrenorul a acceptat. Alege ce partajezi și acceptă invitația.</p><div style="font-size:14px;margin-bottom:4px">Nimic nu se partajează dacă nu bifezi.</div>'
   +check('Partajez antrenamentele')+small('Dacă partajezi o categorie, antrenorul vede tot istoricul ei până când retragi accesul.')
   +check('Partajez jurnalul de mâncare')+small('Dacă partajezi o categorie, antrenorul vede tot istoricul ei până când retragi accesul.')+acts(pill('Accept invitația','p')),0),1060)

def plan(n,meta,first=False):
    return item(name(n)+small(meta)+acts(link('Atribuie'),pill('Editează'),pill('Șterge planul','t')),first)
emit('UI-203','Planuri de antrenament (SCR-126)',back()+H1('Planuri de antrenament')
 +plan('Forță, corp întreg (exemplu)','Exerciții: 3 · versiunea 2',True)+plan('Picioare (exemplu)','Exerciții: 4 · versiunea 1')+'<div style="margin-top:8px">'+pill('Plan nou','p')+'</div>',navk='c')

def exercise(n,nm,s,r,load,remove):
    return (f'<fieldset style="border:1px solid {BD};border-radius:14px;padding:12px;margin:0 0 16px"><legend style="padding:0 4px;font-weight:600">Exercițiul {n}</legend>'
        +field('Numele exercițiului',nm)+field('Serii',s)+field('Repetări',r)+field('Încărcare în kg (opțional)',load)+(pill(f'Scoate exercițiul {n}','t') if remove else '')+'</fieldset>')
emit('UI-204','Plan nou (SCR-126)',back()+H1('Planuri de antrenament')+h2('Plan nou',8)+field('Numele planului','Forță, corp întreg (exemplu)')
 +exercise(1,'Genuflexiuni','3','8','40',True)+exercise(2,'Flotări','3','12','',True)+pill('Adaugă exercițiu')+'<div style="height:16px"></div>'
 +field('Notă pentru client (opțional)','Pauză de 90 de secunde (exemplu).')+acts(pill('Salvează planul','p'),pill('Renunță','t')),1480,navk='c')

emit('UI-205','Atribuie planul (SCR-126)',back()+H1('Atribuie planul')+name('Forță, corp întreg (exemplu)')+'<div style="height:12px"></div>'
 +seg('Client',['Client exemplu','Al doilea client'],'Client exemplu')+field('Ziua antrenamentului',ph='zz.ll.aaaa')+btn1('Atribuie antrenamentul')
 +h2('Antrenamente atribuite din acest plan')+item(name('Client exemplu · 6 ian. 2027')+pill('Retrage','t'),True),navk='c')

def work(n,due,extra,rows,note='',first=False):
    return item(name(n)+small(due)+(small(extra) if extra else '')+'<ul style="margin:8px 0;padding-left:20px">'+''.join(f'<li>{r}</li>' for r in rows)+'</ul>'+(f'<p style="margin:0">{note}</p>' if note else ''),first)
emit('UI-206','Antrenamente primite (SCR-126)',back()+H1('Antrenamente primite')+h2('Săptămâna din 4 ianuarie 2027',8)
 +work('Forță, corp întreg (exemplu)','Pentru 6 ian. 2027','',['Genuflexiuni: 3 serii × 8 repetări, 40 kg','Flotări: 3 serii × 12 repetări'],'Pauză de 90 de secunde (exemplu).',True)
 +work('Picioare (exemplu)','Pentru 9 ian. 2027','Mutat de pe 8 ian. 2027',['Fandări: 3 serii × 10 repetări']),navk='c')

def tmpl(n,meta,sent,first=False):
    return item(name(n)+small(meta)+f'<fieldset style="border:0;padding:0;margin:8px 0"><legend style="padding:0;font-size:14px">Trimis către</legend>'+check('Client exemplu',sent)+check('Al doilea client')+'</fieldset>'+acts(pill('Editează'),pill('Șterge','t')),first)
emit('UI-207','Șabloane de alimente (SCR-132)',back()+H1('Șabloane de alimente')+tmpl('Iaurt grecesc (exemplu)','97 kcal · la 100 g',True,True)+tmpl('Smoothie de fructe (exemplu)','52 kcal · la 100 ml',False)+pill('Șablon nou','p'),navk='c')

emit('UI-208','Șablon nou (SCR-132)',back()+H1('Șabloane de alimente')+h2('Șablon nou',8)+field('Nume','Iaurt grecesc (exemplu)')+seg('Cantitate de referință',['la 100 g','la 100 ml'],'la 100 g')
 +field('Energie','97')+seg('Unitate',['kcal','kJ'],'kcal')+field('Proteine (g, opțional)','9')+field('Grăsimi (g, opțional)','5')+field('Carbohidrați (g, opțional)')
 +field('Porție obișnuită în g sau ml (opțional)','150')+acts(pill('Salvează șablonul','p'),pill('Renunță','t')),1180,navk='c')

emit('UI-209','Alimente de la antrenor (SCR-132)',back()+H1('Alimente de la antrenor')
 +item(name('Iaurt grecesc (exemplu)')+small('97 kcal · la 100 g')+acts(pill('Vezi valorile'))
   +dl([('Energie','97 kcal'),('Proteine','9'),('Grăsimi','5'),('Carbohidrați','necompletat'),('Porție obișnuită','150')])
   +'<p style="margin:0 0 12px">Verifică valorile înainte să salvezi. Copia rămâne a ta, fără porția obișnuită.</p>'+pill('Salvează în alimentele mele','p'),True)
 +item(name('Smoothie de fructe (exemplu)')+small('52 kcal · la 100 ml')+acts(pill('Vezi valorile'))),1100,navk='m')

emit('UI-210','Link Reps primit (SCR-128)',H1('Ai primit un link Reps')
 +P('Reps este un jurnal de mâncare și antrenamente. Deschiderea acestei pagini nu trimite și nu înregistrează nimic.',False)+btn1('Autentifică-te ca să continui'),signed=False)

def grant(c,state,cover,changed):
    return f'<div style="margin-bottom:12px"><div style="font-weight:600">{c}</div><div>{state}</div>'+(small(cover) if cover else '')+small(changed)+'</div>'
emit('UI-211','Ce partajezi (SCR-137)',back()+H1('Ce partajezi')+small('Starea confirmată de server, pentru fiecare antrenor.')+h2('Antrenor exemplu')
 +grant('Antrenamente','Partajat','Tot istoricul, până când revoci.','Ultima modificare: 28 dec., 14:30')
 +grant('Jurnal de mâncare','Nepartajat','','Ultima modificare: 20 dec., 09:15')
 +btn2('Modifică sau revocă pentru Antrenor exemplu'),navk='c')
