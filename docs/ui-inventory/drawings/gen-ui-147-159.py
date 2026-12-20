"""Draws UI-147..UI-159 (SCR-071..SCR-083, F-005/F-015, F-099..F-110) in dark glass with kit.py.
Run: python3 gen-ui-147-159.py <outdir>. Numbers and rules the sources do not give are sample data marked "exemplu"."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
EX=f'<span style="font-size:12px;color:{MUT}"> exemplu</span>'
def li(t,sub='',right=''):
    s=f'<div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;border-top:1px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div>{s}</span><span style="display:flex;align-items:center;gap:4px">{right}</span></div>'
def chk(t,on=False,sub=''):
    box=f'<span style="width:24px;height:24px;border-radius:8px;border:2px solid {BRAND if on else BD};background:{BRAND if on else "transparent"};flex:none"></span>'
    s=f'<div style="font-size:14px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px">{box}<span><div style="font-size:16px">{t}</div>{s}</span></div>'
def seg(items,on):
    return '<div style="display:flex;gap:8px;margin-bottom:12px">'+''.join(f'<span style="flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if k==on else glass()}">{k}</span>' for k in items)+'</div>'
def chip(t,on=False):
    return f'<span style="min-height:44px;padding:0 16px;display:inline-flex;align-items:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if on else glass()}">{t}</span>'
def chips(l,on): return '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">'+''.join(chip(x,x==on) for x in l)+'</div>'
def bar1(pct,col=BRAND):
    return f'<div style="height:10px;border-radius:5px;background:{col}33;overflow:hidden"><div style="width:{pct}%;height:100%;background:{col}"></div></div>'
def lbl(a,b): return f'<div style="display:flex;justify-content:space-between;font-size:14px;line-height:20px;margin-bottom:4px"><span>{a}</span><span style="color:{MUT}">{b}</span></div>'
def sw(on=True): return f'<span style="width:48px;height:28px;border-radius:14px;background:{BRAND if on else "#ffffff33"};position:relative;flex:none"><span style="position:absolute;top:3px;{"right" if on else "left"}:3px;width:22px;height:22px;border-radius:11px;background:#fff"></span></span>'
def stars(n,s=28):
    return '<span style="display:inline-flex;gap:4px" role="img" aria-label="'+f'{n} din 5">'+''.join(f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="{"#f2b85b" if i<n else "none"}" stroke="#f2b85b" stroke-width="2"><path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.8 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/></svg>' for i in range(5))+'</span>'
def grade(l,col):
    return f'<span style="width:44px;height:44px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;color:#000;background:{col}">{l}</span>'
def tbl(head,rows):
    th=''.join(f'<th style="text-align:left;font-size:12px;font-weight:600;color:{MUT};padding:8px 6px;border-bottom:1px solid {BD}">{h}</th>' for h in head)
    tr=''.join('<tr>'+''.join(f'<td style="font-size:14px;line-height:20px;padding:12px 6px;border-top:1px solid {BD};font-variant-numeric:tabular-nums">{c}</td>' for c in r)+'</tr>' for r in rows)
    return f'<table style="width:100%;border-collapse:collapse"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'
def acts(a,b=''): return '<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+btn1(a)+(btn3(b) if b else '')+'</div>'
def stepper(label):
    s='width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;'+glass()
    return f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><span aria-label="Înapoi" style="{s}">{ICO["l"]}</span><span style="font-size:16px;font-weight:600">{label}</span><span aria-label="Înainte" style="{s}">{ICO["r"]}</span></div>'
S={}
def add(uid,scr,name,body,navk='m',back=None): S[uid]=(f'{name} ({scr})',page(f'{name} ({scr})',body,navk=navk,back=back))
# UI-147 SCR-071 Scan product
view=f'<div style="height:200px;border-radius:26px;position:relative;background:#000000aa;border:1px solid {BD};display:flex;align-items:center;justify-content:center"><div style="width:220px;height:100px;border:2px solid {BRAND};border-radius:14px"></div><span style="position:absolute;bottom:12px;font-size:14px;color:{MUT}">Încadrează codul de bare</span></div>'
add('UI-147','SCR-071','Scanează produs',H1('Scanează produs')+P('Îndreaptă camera spre codul de bare. Imaginea rămâne pe telefon.')+view
 +sec('Produs găsit',group([li('Iaurt grecesc, natur','Cod 5 941234 567890 · exemplu',tag('Potrivit','ok')),li('Porție','150 g · 140 kcal exemplu')]).replace('border-top:1px solid','border-top:0px solid',1),mt=16)
 +acts('Adaugă în jurnal','Scrie codul de la tastatură'),back='Mâncare')
# UI-148 SCR-072 Custom foods and recipes
add('UI-148','SCR-072','Alimente și rețete proprii',H1('Alimente proprii')+seg(['Alimente','Rețete'],'Alimente')
 +group([row('Pâine de casă','1 felie · 90 kcal exemplu',first=True),row('Sos de roșii','100 g · 45 kcal exemplu'),row('Baton de ovăz','1 buc. · 180 kcal exemplu')])
 +sec('Aliment nou',field('Nume','Granola de casă')+field('Cantitate de referință','100',suffix='g')+field('Energie','450',suffix='kcal exemplu'))
 +'<div style="margin-top:12px">'+btn1('Salvează alimentul')+'</div>',back='Mâncare')
# UI-149 SCR-073 Nutri-Score
add('UI-149','SCR-073','Nutri-Score',H1('Nutri-Score')+P('Litera arată un scor al produsului, calculat din datele din catalog.')
 +sec('Iaurt grecesc, natur','<div style="display:flex;align-items:center;gap:16px">'+grade('B','#92e82a')+f'<div><div style="font-size:16px;font-weight:600">Nutri-Score B{EX}</div><div style="font-size:14px;line-height:20px;color:{MUT}">Litera din catalog pentru acest produs.</div></div></div>',mt=8)
 +sec('Alte produse',group([li('Cereale integrale','exemplu',grade('A','#1eeaef')),li('Pizza congelată','exemplu',grade('D','#f2b85b'))]).replace('border-top:1px solid','border-top:0px solid',1))
 +banner('Un produs fără literă în catalog nu primește una de la noi.','info'),back='Mâncare')
# UI-150 SCR-074 Compare foods
add('UI-150','SCR-074','Compară alimente',H1('Compară alimente')+P('Două alimente, aceeași cantitate.')
 +sec('Pentru 100 g',tbl(['','Iaurt natur','Brânză proaspătă'],[['Energie','60 kcal','98 kcal'],['Proteine','10 g','11 g'],['Carbohidrați','4 g','3 g'],['Grăsimi','0,4 g','4,3 g']])+f'<div style="font-size:12px;color:{MUT};margin-top:8px">Valori exemplu</div>',mt=8)
 +'<div style="display:flex;gap:8px;margin-top:16px">'+btn2('Schimbă primul')+btn2('Schimbă al doilea')+'</div>',back='Mâncare')
# UI-151 SCR-075 Add a meal
add('UI-151','SCR-075','Adaugă o masă',H1('Adaugă o masă')+chips(['Mic dejun','Prânz','Cină','Gustare'],'Prânz')
 +f'<div style="min-height:48px;display:flex;align-items:center;padding:8px 16px;margin-bottom:12px;border-radius:14px;background:#ffffff1f;border:1px solid {BD};color:{MUT}">Caută un aliment</div>'
 +sec('Masa de ieri',group([li('Orez cu pui','350 g · exemplu',btn3('Adaugă')),li('Salată de roșii','200 g · exemplu',btn3('Adaugă'))]).replace('border-top:1px solid','border-top:0px solid',1),mt=4)
 +sec('Alte moduri',group([row('Scanează un cod de bare','',first=True),row('Introdu manual valorile')])),back='Mâncare')
# UI-152 SCR-076 Entry time and meal group
add('UI-152','SCR-076','Ora și grupul mesei',H1('Ora și grupul mesei')+P('Orz perlat cu legume, 250 g exemplu')
 +sec('Grup',chips(['Mic dejun','Prânz','Cină','Gustare'],'Cină'),mt=8)+sec('Ora intrării',field('Data','7 decembrie 2026')+field('Ora','19:30'))
 +acts('Salvează','Anulează'),back='Jurnal')
# UI-153 SCR-077 Food rating
add('UI-153','SCR-077','Evaluare aliment',H1('Evaluare aliment')+P('Notează alimentele pentru tine. Nota o vezi doar tu.')
 +sec('Iaurt grecesc, natur','<div style="display:flex;align-items:center;justify-content:space-between">'+stars(4)+f'<span style="font-size:14px;color:{MUT}">4 din 5 · exemplu</span></div>'+'<div style="margin-top:12px">'+field('Notă',ph='Opțional')+'</div>',mt=8)
 +sec('Evaluările tale',group([li('Orez cu pui','',stars(5,18)),li('Pizza congelată','',stars(2,18))]).replace('border-top:1px solid','border-top:0px solid',1))
 +acts('Salvează evaluarea'),back='Mâncare')
# UI-154 SCR-078 Verified foods filter
add('UI-154','SCR-078','Alimente verificate',H1('Alimente verificate')+f'<div style="min-height:48px;display:flex;align-items:center;padding:8px 16px;margin:12px 0;border-radius:14px;background:#ffffff1f;border:1px solid {BD}">iaurt</div>'
 +sec('Filtru',f'<div style="display:flex;align-items:center;justify-content:space-between;min-height:48px"><span><div style="font-size:16px">Doar alimente verificate</div><div style="font-size:14px;line-height:20px;color:{MUT}">Ascunde rezultatele neverificate.</div></div>{sw(True)}</div>',mt=0)
 +sec('Rezultate',group([li('Iaurt grecesc, natur','150 g · exemplu',tag('Verificat','ok')),li('Iaurt cu fructe','150 g',tag('Verificat','ok')),li('Iaurt de casă','100 g',tag('Verificat','ok'))]).replace('border-top:1px solid','border-top:0px solid',1)),back='Căutare')
# UI-155 SCR-079 Meal targets
def tgt(n,a,b,p): return f'<div style="margin-bottom:16px">{lbl(n,f"{a} din {b} kcal")}{bar1(p)}</div>'
add('UI-155','SCR-079','Ținte pe mese',H1('Ținte pe mese')+P(f'Ținte pe masă, alese de tine. Valorile sunt exemplu.')
 +sec('Azi',tgt('Mic dejun',420,500,84)+tgt('Prânz',650,700,93)+tgt('Cină',180,600,30)+tgt('Gustări',90,200,45),mt=8)
 +sec('Schimbă ținta',field('Masa','Cină')+field('Energie','600',suffix='kcal')+field('Proteine','40',suffix='g'))
 +'<div>'+btn1('Salvează ținta')+'</div>',back='Mâncare')
# UI-156 SCR-080 Weekly budget
days=[('Lu',1900),('Ma',2100),('Mi',1800),('Jo',2000),('Vi',0),('Sâ',0),('Du',0)]
cols=''.join(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px"><div style="height:80px;width:100%;display:flex;align-items:flex-end"><div style="width:100%;height:{v/2300*100:.0f}%;border-radius:6px;background:{BRAND if v else "#ffffff22"}"></div></div><span style="font-size:12px;color:{MUT}">{d}</span></div>' for d,v in days)
add('UI-156','SCR-080','Buget săptămânal',H1('Buget săptămânal')+P('Un total pe săptămână, împărțit liber între zile.')
 +sec('Săptămâna aceasta',f'<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:12px">{BIGNUM("7.800")}<span style="font-size:14px;color:{MUT}">din 14.000 kcal{EX}</span></div>{bar1(56)}<div style="display:flex;gap:6px;margin-top:16px">{cols}</div>',mt=8)
 +sec('Buget',field('Total pe săptămână','14.000',suffix='kcal exemplu')),back='Mâncare')
# UI-157 SCR-081 Training schedule
dz=[('Luni','Antrenament',1),('Marți','Odihnă',0),('Miercuri','Antrenament',1),('Joi','Odihnă',0),('Vineri','Antrenament',1),('Sâmbătă','Odihnă',0),('Duminică','Odihnă',0)]
add('UI-157','SCR-081','Program de antrenament',H1('Program')+P('Zilele în care antrenezi. Poți schimba o zi doar pentru săptămâna aceasta.')
 +group([li(d,'',tag(s,'ok' if t else 'info')+btn3('Schimbă')) if i else li(d,'',tag(s,'ok')+btn3('Schimbă')).replace('border-top:1px solid','border-top:0px solid',1) for i,(d,s,t) in enumerate(dz)])
 +banner('Joi: antrenament doar în săptămâna aceasta.','info').replace('margin-bottom:16px','margin:16px 0 0'),navk='a',back='Antrenamente')
# UI-158 SCR-082 Weekly meal plan
def day(d,items): return f'<div style="padding:12px 16px;border-top:1px solid {BD}"><div style="font-size:16px;font-weight:600">{d}</div><div style="font-size:14px;line-height:20px;color:{MUT}">{items}</div></div>'
add('UI-158','SCR-082','Plan alimentar săptămânal',H1('Plan săptămânal')+'<div style="margin-bottom:12px">'+tag('Ciornă','warn')+'</div>'
 +group([day('Luni','Ovăz cu fructe · Orez cu pui · Supă de legume').replace('border-top:1px solid','border-top:0px solid',1),day('Marți','Iaurt cu nuci · Paste cu legume · Omletă'),day('Miercuri','Nu e planificat nimic încă')])
 +'<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+btn1('Salvează planul')+btn2('Adaugă o masă în plan')+'</div>',back='Mâncare')
# UI-159 SCR-083 Training-aware plan
add('UI-159','SCR-083','Plan după antrenament',H1('Plan după antrenament')+P('Planul ține cont de zilele tale de antrenament.')
 +sec('Pe baza',group([li('Program de antrenament','3 zile pe săptămână',tag('Preluat','ok')),li('Buget săptămânal','14.000 kcal exemplu',tag('Preluat','ok'))]).replace('border-top:1px solid','border-top:0px solid',1),mt=8)
 +sec('Propunere',group([li('Luni, zi de antrenament','Masă mai bogată după antrenament · exemplu'),li('Marți, zi de odihnă','Mese obișnuite · exemplu')]).replace('border-top:1px solid','border-top:0px solid',1))
 +banner('Propunerea este un punct de plecare. O poți schimba înainte să o salvezi.','info').replace('margin-bottom:16px','margin:16px 0 0')
 +acts('Folosește propunerea','Refă propunerea'),back='Plan')
for k,(t,h) in S.items(): open(os.path.join(out,f'{k}.dc.html'),'w').write(h)
print(len(S))
