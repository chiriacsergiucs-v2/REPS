"""Draws UI-174..UI-186 (SCR-098..SCR-110) in dark glass with kit.py. Sources: screens.md index rows, feature register,
planning tasks. No detail sections exist; names, numbers and rules not in the sources are neutral samples marked "exemplu".
Run: python3 gen-ui-174-186.py <outdir>; themes.py derives dark solid."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
def li(t,sub='',right=''):
    s=f'<div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;border-top:1px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div>{s}</span><span style="display:flex;gap:4px;align-items:center">{right}</span></div>'
def chk(t,on=False,sub=''):
    box=f'<span style="width:24px;height:24px;border-radius:8px;border:2px solid {BRAND if on else BD};background:{BRAND if on else "transparent"};flex:none"></span>'
    s=f'<div style="font-size:14px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px">{box}<span><div style="font-size:16px">{t}</div>{s}</span></div>'
def chips(items,on=0):
    return '<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">'+''.join(f'<span style="min-height:44px;padding:0 16px;display:flex;align-items:center;justify-content:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if i==on else glass()}">{k}</span>' for i,k in enumerate(items))+'</div>'
def bars(vals,col=BRAND,h=96):
    w=300;n=len(vals);m=max(vals);bw=w/n-6
    b=''.join(f'<rect x="{i*(w/n)+3:.0f}" y="{h-v/m*h:.0f}" width="{bw:.0f}" height="{v/m*h:.0f}" rx="4" fill="{col}"/>' for i,v in enumerate(vals))
    return f'<svg width="100%" viewBox="0 0 {w} {h}" role="img" aria-label="Grafic">{b}</svg>'
def line(vals,col=FRESH,h=96):
    w=300;n=len(vals);lo=min(vals);hi=max(vals)
    pts=' '.join(f'{i*w/(n-1):.0f},{h-4-(v-lo)/(hi-lo)*(h-8):.0f}' for i,v in enumerate(vals))
    return f'<svg width="100%" viewBox="0 0 {w} {h}" role="img" aria-label="Grafic de tendință"><polyline points="{pts}" fill="none" stroke="{col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
def ex(): return f'<span style="font-size:12px;color:{MUT}"> (exemplu)</span>'
def stack(*b): return '<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+''.join(b)+'</div>'
def toggle(on=True):
    return f'<span role="switch" aria-checked="{str(on).lower()}" style="width:52px;height:32px;border-radius:16px;display:flex;align-items:center;padding:2px;box-sizing:border-box;background:{BRAND if on else BD};justify-content:{"flex-end" if on else "flex-start"}"><span style="width:28px;height:28px;border-radius:14px;background:#fff"></span></span>'
def inp(ph,val=''):
    return f'<div style="min-height:48px;box-sizing:border-box;padding:8px 16px;display:flex;align-items:center;font-size:16px;background:#ffffff1f;border:1px solid {BD};border-radius:14px;margin-bottom:12px">{val or f"<span style=color:{MUT}>{ph}</span>"}</div>'
def save(uid,name,scr,body,navk,back=None,overlay=''):
    t=f'{name} ({scr})'
    write(out,uid,t,page(t,body,navk=navk,back=back,overlay=overlay))
GR=lambda t:f'<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:{MUT}">{t}</p>'

# UI-174 SCR-098 trends (F-125)
save('UI-174','Tendințe pe termen lung','SCR-098',
 H1('Tendințe')+GR('Evoluția din jurnalul tău de mâncare pe perioade lungi.')+chips(['30 de zile','90 de zile','1 an'],1)
 +sec('Energie zilnică medie',line([2150,2200,2080,2240,2190,2120,2060,2110,2050,2000])+f'<div style="display:flex;justify-content:space-between;margin-top:8px">{BIGNUM("2 050 kcal")}<span>{tag("−5% față de perioada anterioară · exemplu","info")}</span></div>'+GR('Valori de exemplu.'),mt=8)
 +sec('Proteine pe săptămână',bars([118,124,110,131,127,135,129,138],BRAND)+GR('Medie pe săptămână, în grame (exemplu).'),mt=12)
 +sec('Zile înregistrate','<div style="display:flex;align-items:center;gap:16px">'+ring(78,'Zile înregistrate 78%',88,BRAND)+'<div><div style="font-size:16px;line-height:24px">70 din 90 de zile</div>'+GR('Tendințele se bazează doar pe zilele înregistrate.')+'</div></div>',mt=12),'m',back='Mâncare')

# UI-175 SCR-099 activity sync (F-126)
save('UI-175','Sincronizare activitate','SCR-099',
 H1('Sincronizare activitate')+GR('Alege ce aplicații sau dispozitive de sănătate și fitness aduc date în Reps. Poți opri oricând.')
 +banner('Datele importate sunt ale tale și rămân în jurnalul tău. Un antrenor le vede doar dacă ai acceptat să le partajezi.','info')
 +group([li('Aplicație de sănătate'+ex(),'Pași și activitate · ultima sincronizare azi, 08:12',toggle(True)),li('Ceas sau brățară'+ex(),'Nesincronizat încă',toggle(False)),li('Aplicație de fitness'+ex(),'Conectare necesară',toggle(False))])
 +sec('Date importate',chk('Pași',True)+chk('Activitate',True)+chk('Greutate',False),mt=16)
 +stack(btn1('Sincronizează acum'),btn3('Deconectează toate')),'m',back='Setări')

# UI-176 SCR-100 kitchen mode (F-127)
save('UI-176','Mod bucătărie','SCR-100',
 f'<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px"><span style="font-size:14px;font-weight:600;color:{MUT}">Pasul 3 din 6</span>{tag("Ecranul rămâne aprins","info")}</div>'
 +f'<div style="height:6px;border-radius:3px;background:{BD};margin-bottom:20px"><div style="width:50%;height:6px;border-radius:3px;background:{BRAND}"></div></div>'
 +H1('Omletă cu legume')
 +f'<section style="border-radius:26px;padding:24px 16px;margin-top:16px;{glass()}"><p style="margin:0;font-size:24px;line-height:34px;font-weight:600">Toarnă ouăle bătute în tigaie și lasă 2 minute la foc mic. <span style="font-size:14px;color:#ffffffa0">exemplu</span></p></section>'
 +sec('Ingrediente la acest pas',chk('3 ouă',True)+chk('Legume tăiate cubulețe',False),mt=12)
 +f'<div style="display:flex;gap:8px;margin-top:16px"><button style="flex:1;min-height:56px;border-radius:999px;border:1px solid {BD};background:#ffffff1f;color:{INK};font:inherit;font-size:16px;font-weight:700">Înapoi</button><button style="flex:2;min-height:56px;border:0;border-radius:999px;background:{BRAND};color:#000;font:inherit;font-size:16px;font-weight:700">Pasul următor</button></div>','m',back='Ieși din modul bucătărie')

# UI-177 SCR-101 recipe library (F-128)
rc=lambda n,s,t='':li(n,s,t)
save('UI-177','Biblioteca de rețete','SCR-101',
 H1('Rețete')+inp('Caută o rețetă','')+chips(['Toate','Favorite','Ale mele'],0)
 +group([rc('Omletă cu legume','2 porții · 25 min'+' · exemplu',ICO['r']),rc('Iaurt cu fructe','1 porție · 5 min · exemplu',ICO['r']),rc('Paste cu pui','4 porții · 40 min · exemplu',ICO['r']),rc('Supă de legume','6 porții · 50 min · exemplu',ICO['r'])])
 +GR('Numărul de porții și timpii sunt exemple.')
 +stack(btn1('Adaugă o rețetă')),'m',back='Mâncare')

# UI-178 SCR-102 goal-based plan (F-129)
save('UI-178','Plan pe obiectiv','SCR-102',
 H1('Plan pe obiectiv')+GR('Alege obiectivul și planul se potrivește țintelor tale.')
 +sec('Obiectiv',chips(['Scădere în greutate','Menținere','Creștere musculară'],2),mt=8)
 +sec('Ținte zilnice'+ex(),'<div style="display:flex;gap:16px;align-items:center">'+ring(100,'Țintă energie',88,BRAND)+'<div style="font-size:16px;line-height:26px">2 600 kcal<br>Proteine 160 g<br>Carbohidrați 310 g</div></div>'+GR('Valorile sunt un exemplu; ținta ta vine din profilul tău.'),mt=12)
 +sec('Masa de pornire',group([li('Luni','Omletă cu legume · exemplu'),li('Marți','Iaurt cu fructe · exemplu')]),mt=12)
 +stack(btn1('Creează planul'),btn3('Schimbă obiectivul')),'m',back='Plan')

# UI-179 SCR-103 grocery sync and delivery (F-130)
save('UI-179','Cumpărături și livrare','SCR-103',
 H1('Livrare cumpărături')+GR('Trimite lista de cumpărături către un serviciu ales de tine.')
 +banner('Se trimite doar lista de cumpărături, nu jurnalul tău.','info')
 +sec('Serviciu',group([li('Serviciul tău de cumpărături'+ex(),'Conectat',tag('Activ'))]),mt=8)
 +sec('Lista de trimis (3 produse)',chk('Ouă, 6 buc',True)+chk('Legume pentru supă',True)+chk('Iaurt natural',True),mt=12)
 +GR('Prețurile și disponibilitatea le arată serviciul ales, nu Reps.')
 +stack(btn1('Trimite lista'),btn3('Deconectează serviciul')),'m',back='Lista de cumpărături')

# UI-180 SCR-104 sharing (F-131)
save('UI-180','Partajare rețete și liste','SCR-104',
 H1('Partajare')+GR('Alege ce trimiți și cui. Primești un link pe care îl poți opri oricând.')
 +chips(['Rețetă','Listă de cumpărături'],0)
 +sec('Ce partajezi',group([li('Omletă cu legume','Rețetă · 6 pași',ICO['check'])]),mt=8)
 +sec('Link de partajare','<div style="min-height:48px;display:flex;align-items:center;padding:8px 16px;border-radius:14px;background:#ffffff1f;border:1px solid '+BD+';font-size:14px;color:'+MUT+'">Linkul apare după ce îl creezi</div>'+GR('Cine are linkul vede doar rețeta, nu jurnalul tău.'),mt=12)
 +sec('Linkuri active',group([li('Omletă cu legume','Creat ieri · exemplu',btn3('Oprește'))]),mt=12)
 +stack(btn1('Creează linkul')),'m',back='Mâncare')

# UI-181 SCR-105 specialist collaboration (F-132)
save('UI-181','Colaborare cu specialist','SCR-105',
 H1('Specialist')+GR('Un nutriționist sau alt specialist vede jurnalul tău doar cu acordul tău.')
 +banner('Tu alegi categoriile și le poți retrage oricând.','info')
 +sec('Conexiune',group([li('Specialistul tău'+ex(),'Invitație acceptată',tag('Activ'))]),mt=8)
 +sec('Ce vede specialistul',f'<div style="display:flex;flex-direction:column">'+''.join(f'<div style="display:flex;align-items:center;justify-content:space-between;min-height:48px"><span style="font-size:16px">{n}</span>{toggle(o)}</div>' for n,o in [('Jurnal de mâncare',True),('Greutate și măsurători',True),('Antrenamente',False)])+'</div>',mt=12)
 +stack(btn2('Invită un specialist'),btnd('Retrage tot accesul')),'c',back='Conexiuni')

# UI-182 SCR-106 specialist plan export (F-133)
save('UI-182','Exportă planul pentru specialist','SCR-106',
 H1('Exportă planul')+GR('Trimite planul tău unui specialist conectat.')
 +sec('Destinatar',group([li('Specialistul tău'+ex(),'Conectat · vede jurnalul de mâncare')]),mt=8)
 +sec('Ce incluzi',chk('Planul de mese săptămânal',True)+chk('Mesajele din conversație',False,'Doar cele alese de tine')+chk('Lista de cumpărături',True),mt=12)
 +banner('Exportul se trimite doar specialistului conectat la care ai dat acordul.','warn')
 +stack(btn1('Trimite exportul'),btn3('Anulează')),'c',back='Specialist')

# UI-183 SCR-107 support (F-134)
save('UI-183','Suport prioritar','SCR-107',
 H1('Suport')+GR('Scrie-ne și îți răspundem în aplicație.')
 +sec('Starea cererii tale',group([li('Cerere deschisă'+ex(),'Trimisă azi · în lucru',tag('În lucru','info'))]),mt=8)
 +sec('Cerere nouă',field('Subiect',ph='Despre ce este vorba?')+field('Mesaj',ph='Descrie problema'),mt=12)
 +GR('Nu scrie date personale sau din jurnal în mesaj. Termenul de răspuns nu este stabilit încă (exemplu: se afișează aici).')
 +stack(btn1('Trimite cererea')),'p',back='Setări')

# UI-184 SCR-108 scan report (F-135)
sb=(H1('Raportează produsul')+GR('Spune-ne ce nu a mers la scanare.')
 +sec('Ce s-a întâmplat',chk('Produsul nu a fost găsit',True)+chk('Produsul găsit este greșit',False)+chk('Codul nu a putut fi citit',False),mt=8)
 +sec('Detalii',field('Cod de bare',value='5940000000000',suffix='exemplu')+field('Nume produs',ph='Scrie ce scrie pe ambalaj'),mt=12)
 +stack(btn1('Trimite raportul'),btn3('Scrie valorile de pe etichetă')))
save('UI-184','Raportare produs din scanare','SCR-108',sb,'m',back='Scanare')

# UI-185 SCR-109 chat (F-136)
def msg(t,me,time):
    a='flex-end' if me else 'flex-start'
    bg='#92e82a47' if me else '#ffffff1f'
    return f'<div style="display:flex;flex-direction:column;align-items:{a};margin-bottom:12px"><div style="max-width:78%;padding:10px 14px;border-radius:20px;font-size:16px;line-height:22px;background:{bg};border:1px solid {BD}">{t}</div>{CAP(time)}</div>'
photo=f'<div style="width:180px;height:120px;border-radius:14px;background:#ffffff1f;border:1px solid {BD};display:flex;align-items:center;justify-content:center;color:{MUT};font-size:14px">Fotografie (exemplu)</div>'
save('UI-185','Conversație cu antrenorul','SCR-109',
 f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><h1 style="margin:0;font-size:22px;line-height:28px;font-weight:800">Antrenorul tău{ex()}</h1>{tag("Conectat")}</div>'
 +msg('Salut! Cum a mers antrenamentul de azi?',False,'09:10')+msg('Bine, am terminat toate seturile.',True,'09:14')
 +f'<div style="display:flex;flex-direction:column;align-items:flex-end;margin-bottom:12px">{photo}{CAP("09:15 · Livrat")}</div>'
 +msg('Arată bine. Mâine creștem greutatea.',False,'09:20')
 +f'<div style="position:absolute;left:12px;right:12px;bottom:84px;display:flex;gap:8px;align-items:center"><span aria-label="Atașează" style="width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;{glass()}">{ICO["plus"]}</span><div style="flex:1;min-height:48px;box-sizing:border-box;padding:8px 16px;display:flex;align-items:center;border-radius:24px;color:{MUT};{glass()}">Scrie un mesaj</div><span aria-label="Trimite" style="width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;background:{BRAND};color:#000">{ICO["r"]}</span></div>','c',back='Conexiuni')

# UI-186 SCR-110 training places (F-052)
save('UI-186','Locuri de antrenament','SCR-110',
 H1('Locuri de antrenament')+GR('Fiecare loc are propriul echipament. Alegerea unui loc filtrează exercițiile.')
 +group([li('Sala principală'+ex(),'3 etichete de echipament',tag('Ales')),li('Acasă'+ex(),'1 etichetă de echipament',ICO['r'])])
 +sec('Echipament la „Sala principală”','<div style="display:flex;gap:8px;flex-wrap:wrap">'+''.join(f'<span style="min-height:44px;padding:0 16px;display:flex;align-items:center;gap:8px;border-radius:999px;font-size:14px;font-weight:600;{glass()}">{n}{ICO["x"]}</span>' for n in ['Bară','Gantere','Bancă'])+'</div>'+GR('Etichetele sunt text liber scris de tine; biblioteca pornește goală. Cele de mai sus sunt un exemplu.'),mt=16)
 +stack(btn1('Adaugă un loc'),btn3('Adaugă o etichetă')),'a',back='Antrenamente')
print(13)
