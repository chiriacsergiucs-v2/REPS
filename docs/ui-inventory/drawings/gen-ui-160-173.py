"""Draws UI-160..UI-173 (SCR-084..SCR-097, F-111..F-124) in dark glass with kit.py.
Run: python3 gen-ui-160-173.py <outdir>. Sample values are neutral and marked "exemplu"; none is a rule or a fact."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
def stepper(label):
    b=lambda a,i:f'<span aria-label="{a}" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO[i]}</span>'
    return f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">{b("Anterior","l")}<span style="font-size:16px;font-weight:600">{label}</span>{b("Următor","r")}</div>'
def li(t,sub='',right=''):
    s=f'<div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;border-top:1px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div>{s}</span><span style="display:flex;gap:4px;align-items:center">{right}</span></div>'
def chk(t,on=False,sub=''):
    box=f'<span style="width:24px;height:24px;border-radius:8px;border:2px solid {BRAND if on else BD};background:{BRAND if on else "transparent"};flex:none"></span>'
    s=f'<div style="font-size:14px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px">{box}<span><div style="font-size:16px">{t}</div>{s}</span></div>'
def chip(t,on=False):
    return f'<span style="min-height:44px;padding:0 16px;display:inline-flex;align-items:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if on else "border:1px solid "+BD+";"}">{t}</span>'
def chips(*items): return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">'+''.join(chip(t,o) for t,o in items)+'</div>'
def stack(*b): return '<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+''.join(b)+'</div>'
def sw(on): 
    return f'<span style="width:48px;height:28px;border-radius:14px;background:{BRAND if on else "#ffffff33"};position:relative;display:inline-block"><span style="position:absolute;top:3px;{"right" if on else "left"}:3px;width:22px;height:22px;border-radius:11px;background:#fff"></span></span>'
S={}
def add(uid,name,scr,body,navk='m',back=None):
    S[uid]=(f'{name} ({scr})',page(f'{name} ({scr})',body,navk=navk,back=back))
# UI-160 F-111
add('UI-160','Completări de energie','SCR-084',H1('Completări de energie')+P('Idei de mâncare cu carbohidrați pentru zilele de antrenament. Sunt sugestii, nu reguli.')
 +stepper('7 decembrie 2026')+sec('Sugestii pentru azi',group([li('Banană și iaurt','Înainte de antrenament · exemplu',tag('exemplu','info')),li('Orez cu pui','După antrenament · exemplu',tag('exemplu','info'))]).replace('border-radius:26px','border-radius:18px'),mt=8)
 +sec('Antrenamentul de azi',li('Antrenament de forță','17:30 din program').replace(f'border-top:1px solid {BD}','border-top:0'),mt=12)
 +stack(btn1('Adaugă în jurnal'),btn3('Ascunde sugestiile')))
# UI-161 F-112
add('UI-161','Alegerea meselor din plan','SCR-085',H1('Mesele din plan')+P('Alege mesele pe care vrei să le planifici. Restul rămân libere.')
 +sec('Luni, 7 decembrie',chk('Mic dejun',True)+chk('Prânz',True)+chk('Cină',False,'Rămâne liberă')+chk('Gustare',True),mt=8)
 +sec('Marți, 8 decembrie',chk('Mic dejun',True)+chk('Prânz',False,'Rămâne liberă')+chk('Cină',True),mt=12)
 +stack(btn1('Generează planul'),btn3('Alege toate mesele')))
# UI-162 F-113
add('UI-162','Revizuirea planului','SCR-086',H1('Revizuiește planul')+P('Schimbă o masă sau blochează-o ca să rămână la fel.')+stepper('Luni, 7 decembrie')
 +group([li('Mic dejun · Iaurt cu fulgi de ovăz','1 porție · 420 kcal exemplu',tag('Blocat','ok')+btn3('Schimbă')),li('Prânz · Pui cu orez','2 porții · 680 kcal exemplu',btn3('Blochează')+btn3('Schimbă')),li('Cină · Supă de legume','1 porție · 350 kcal exemplu',btn3('Blochează')+btn3('Schimbă'))])
 +sec('Porții',f'<div style="display:flex;align-items:center;justify-content:space-between"><span style="font-size:16px">Pui cu orez</span><span style="display:flex;align-items:center;gap:12px"><span style="width:44px;height:44px;border-radius:22px;display:flex;align-items:center;justify-content:center;{glass()}">−</span><b>2</b><span style="width:44px;height:44px;border-radius:22px;display:flex;align-items:center;justify-content:center;{glass()}">{ICO["plus"]}</span></span></div>',mt=12)
 +stack(btn1('Salvează planul')))
# UI-163 F-114
add('UI-163','Sesiune de pregătire','SCR-087',H1('Sesiune de pregătire')+P('Pașii pentru gătitul în avans. Poți schimba ordinea.')
 +banner('Ordinea de mai jos este un exemplu.','info')
 +group([li('1. Fierbe orezul','30 min · exemplu',ICO['dots']),li('2. Coace puiul','45 min · exemplu',ICO['dots']),li('3. Taie legumele','15 min · exemplu',ICO['dots']),li('4. Împarte în porții','10 min · exemplu',ICO['dots'])])
 +sec('Rezultat',P('6 porții de „Pui cu orez” · exemplu',False).replace('margin:0 0 12px','margin:0'),mt=12)
 +stack(btn1('Începe pregătirea'),btn2('Adaugă un pas')))
# UI-164 F-115
add('UI-164','Rețetă','SCR-088',H1('Pui cu orez')+P('Valori pentru o porție. Rețeta are 2 porții.')
 +sec('Pe porție',f'<div style="display:flex;justify-content:space-between;text-align:center"><span>{BIGNUM("680")}{CAP("kcal")}</span><span>{BIGNUM("42")}{CAP("proteine, g")}</span><span>{BIGNUM("70")}{CAP("carbohidrați, g")}</span><span>{BIGNUM("20")}{CAP("grăsimi, g")}</span></div>'+P('Valorile sunt exemplu.').replace('margin:0 0 12px','margin:12px 0 0'),mt=8)
 +sec('Ingrediente',group([li('Piept de pui','300 g'),li('Orez','150 g'),li('Ulei','10 g')]).replace('border-radius:26px','border-radius:18px'),mt=12)
 +stack(btn1('Adaugă o porție în jurnal'),btn2('Deschide linkul rețetei')),back='Mâncare')
# UI-165 F-116
add('UI-165','Opțiuni de buget și timp','SCR-089',H1('Buget și timp')+P('Filtrează mesele din bibliotecă și din plan.')
 +sec('Timp de gătit',chips(('Sub 15 min',False),('Sub 30 min',True),('Orice timp',False))+P('Pragurile sunt exemplu.').replace('margin:0 0 12px','margin:0'),mt=8)
 +sec('Cost',chips(('Redus',True),('Mediu',False),('Orice cost',False))+P('Nivelurile de cost sunt exemplu.').replace('margin:0 0 12px','margin:0'),mt=12)
 +sec('Rezultate',group([li('Omletă cu legume','20 min · cost redus',tag('exemplu','info')),li('Paste cu ton','25 min · cost redus',tag('exemplu','info'))]).replace('border-radius:26px','border-radius:18px'),mt=12)
 +stack(btn1('Aplică filtrele')))
# UI-166 F-117
add('UI-166','Idei de mese','SCR-090',H1('Idei de mese')+P('Mese care se potrivesc în limita de calorii rămasă azi.')
 +sec('Rămas azi',f'<div style="display:flex;align-items:center;gap:16px">{ring(62,"62% din limită folosit",88,BRAND)}<span>{BIGNUM("760")}{CAP("kcal rămase · exemplu")}</span></div>',mt=8)
 +group([li('Omletă cu legume','420 kcal · 20 min',btn3('Adaugă')),li('Salată cu năut','510 kcal · 15 min',btn3('Adaugă')),li('Iaurt cu fructe','280 kcal · 5 min',btn3('Adaugă'))]).replace('<div style="border-radius','<div style="margin-top:12px;border-radius',1)
 +stack(btn2('Filtrează după buget și timp')))
# UI-167 F-118
add('UI-167','Listă de cumpărături','SCR-091',H1('Cumpărături')+P('Lista se face din planul săptămânii sau din jurnal.')
 +chips(('Din plan',True),('Din jurnal',False))
 +sec('De cumpărat',chk('Piept de pui','', '600 g').replace('on','on') if False else chk('Piept de pui',False,'600 g · exemplu')+chk('Orez',False,'300 g · exemplu')+chk('Iaurt grecesc',True,'4 bucăți · exemplu')+chk('Banane',False,'6 bucăți · exemplu'),mt=4)
 +sec('Deja cumpărate',chk('Ovăz',True,'500 g · exemplu'),mt=12)
 +stack(btn1('Adaugă un articol'),btn3('Golește lista')))
# UI-168 F-119
add('UI-168','Linkul rețetei','SCR-092',H1('Linkul rețetei')+P('Păstrează adresa paginii de unde ai luat rețeta.')
 +field('Adresa paginii','exemplu: adresa rețetei')
 +field('Nume afișat','Pui cu orez')
 +banner('Linkul se deschide în browser, în afara aplicației. Verifică-l înainte să îl salvezi.','info')
 +sec('Rețeta salvată',li('Pui cu orez','Link salvat',btn3('Deschide')).replace(f'border-top:1px solid {BD}','border-top:0'),mt=0)
 +stack(btn1('Salvează linkul'),btn3('Șterge linkul')),back='Rețetă')
# UI-169 F-120
add('UI-169','Verificare pe tabletă','SCR-093',H1('Verificare pe tabletă')+P('Vezi cum arată aplicația pe un ecran mai lat.')
 +sec('Lățimi verificate',group([li('Telefon','390 px',tag('Verificat','ok')),li('Tabletă mică','exemplu: 600 px',tag('Verificat','ok')),li('Tabletă mare','exemplu: 820 px',tag('De verificat','warn'))]).replace('border-radius:26px','border-radius:18px'),mt=8)
 +sec('Previzualizare',f'<div style="height:120px;border-radius:14px;border:1px dashed {BD};display:flex;align-items:center;justify-content:center;color:{MUT};font-size:14px">Ecran lat · exemplu</div>',mt=12)
 +stack(btn1('Verifică din nou')),navk='j',back='Setări')
# UI-170 F-121 (see UI-139, RecallSheet)
add('UI-170','Rezumat săptămânal','SCR-094',H1('Privire înapoi')+P('Săptămâna trecută, 30 noiembrie – 6 decembrie 2026. Doar datele tale; le vezi doar tu.')
 +sec('Mâncare',f'<div style="display:flex;justify-content:space-between"><span>{BIGNUM("2 050")}{CAP("kcal pe zi, în medie · exemplu")}</span><span>{BIGNUM("6")}{CAP("zile completate")}</span></div>',mt=8)
 +sec('Antrenamente',f'<div style="display:flex;justify-content:space-between"><span>{BIGNUM("3")}{CAP("sesiuni")}</span><span>{BIGNUM("24")}{CAP("seturi")}</span></div>',mt=12)
 +P('Nu îți mai arătăm această privire timp de o lună.').replace('margin:0 0 12px','margin:12px 0 0')
 +stack(btn1('Vezi săptămâna'),btn2('Salvează ca imagine'),btn3('Închide')),navk='j')
# UI-171 F-122
add('UI-171','Widget pe ecranul principal','SCR-095',H1('Widget')+P('Un rezumat scurt pe ecranul principal al telefonului.')
 +sec('Previzualizare',f'<div style="margin:0 auto;width:200px;min-height:100px;border-radius:22px;padding:14px;box-sizing:border-box;{glass()}"><div style="font-size:12px;color:{MUT}">Azi · exemplu</div><div style="font-size:26px;font-weight:800">1 240 kcal</div><div style="font-size:14px;color:{MUT}">Următorul antrenament: 17:30</div></div>',mt=8)
 +sec('Ce arată',chk('Energia de azi',True)+chk('Următorul antrenament',True)+chk('Ultimul antrenament',False),mt=12)
 +banner('Widgetul arată date salvate pe telefon. Se poate să nu fie la zi.','warn').replace('margin-bottom:16px','margin:12px 0 0')
 +stack(btn1('Adaugă widgetul')),navk='j',back='Setări')
# UI-172 F-123
add('UI-172','Aplicația pe calculator','SCR-096',H1('Pe calculator')+P('Poți folosi aplicația și într-un browser, pe un ecran mare.')
 +sec('Instalare',group([li('Deschide aplicația în browser','Același cont, aceleași date'),li('Instalează aplicația','Din meniul browserului')]).replace('border-radius:26px','border-radius:18px'),mt=8)
 +sec('Ce funcționează pe ecran mare',chk('Jurnal de mâncare',True)+chk('Antrenamente',True)+chk('Conexiuni',True)+chk('Scanare cod de bare',False,'Necesită cameră'),mt=12)
 +stack(btn2('Copiază adresa aplicației')),navk='j',back='Setări')
# UI-173 F-124
sw_row=lambda t,on:f'<div style="display:flex;align-items:center;justify-content:space-between;min-height:56px"><span style="font-size:16px">{t}</span>{sw(on)}</div>'
dots=''.join(f'<span aria-label="{n}" style="width:44px;height:44px;border-radius:22px;background:{c};{"outline:3px solid #fff;outline-offset:2px;" if on else ""}display:inline-block"></span>' for n,c,on in [('Verde',BRAND,True),('Roșu',ACC,False),('Turcoaz',FRESH,False)])
add('UI-173','Personalizare','SCR-097',H1('Personalizare')+P('Alege culoarea aplicației și numele meselor tale.')
 +sec('Culoare de accent',f'<div style="display:flex;gap:12px">{dots}</div>',mt=8)
 +sec('Numele meselor',group([li('Mic dejun','',btn3('Redenumește')),li('Prânz','',btn3('Redenumește')),li('Cină','',btn3('Redenumește')),li('Gustare','',btn3('Redenumește'))]).replace('border-radius:26px','border-radius:18px'),mt=12)
 +stack(btn1('Salvează'),btn3('Revino la valorile inițiale')),navk='j',back='Setări')
for uid,(t,h) in S.items(): write(out,uid,t,h)
print(len(S))
