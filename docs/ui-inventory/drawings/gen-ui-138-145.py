"""Draws UI-138..UI-145 (SCR-062..SCR-068 and the scan fallback sheet of Task 334) in dark glass with kit.py.
Run: python3 gen-ui-138-145.py <outdir>; then themes.py makes the other three themes (new glob UI-[0-9][0-9][0-9])."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
def stepper(label):
    return f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><span aria-label="Ziua anterioară" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["l"]}</span><span style="font-size:16px;font-weight:600">{label}</span><span aria-label="Ziua următoare" style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["r"]}</span></div>'
def li(t,sub,right=''):
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;border-top:1px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div><div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div></span><span style="display:flex;gap:4px">{right}</span></div>'
def empty(t): return f'<div style="text-align:center;padding:24px 16px;font-size:16px;line-height:24px;color:{MUT}">{t}</div>'
def chk(t,on=False,sub=''):
    box=f'<span style="width:24px;height:24px;border-radius:8px;border:2px solid {BRAND if on else BD};background:{BRAND if on else "transparent"};flex:none"></span>'
    s=f'<div style="font-size:14px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px"><span style="display:flex;align-items:center;gap:12px">{box}<span><div style="font-size:16px">{t}</div>{s}</span></span></div>'
def tbl(head,rows):
    th=''.join(f'<th style="text-align:left;font-size:12px;font-weight:600;color:{MUT};padding:8px 6px;border-bottom:1px solid {BD}">{h}</th>' for h in head)
    tr=''.join('<tr>'+''.join(f'<td style="font-size:14px;line-height:20px;padding:10px 6px;border-top:1px solid {BD};font-variant-numeric:tabular-nums">{c}</td>' for c in r)+'</tr>' for r in rows)
    return f'<table style="width:100%;border-collapse:collapse"><thead><tr>{th}</tr></thead><tbody>{tr}</tbody></table>'
def bars(vals,col=BRAND,h=96):
    w=300;n=len(vals);m=max(vals);bw=w/n-6
    b=''.join(f'<rect x="{i*(w/n)+3:.0f}" y="{h-v/m*h:.0f}" width="{bw:.0f}" height="{v/m*h:.0f}" rx="4" fill="{col}"/>' for i,v in enumerate(vals))
    return f'<svg width="100%" viewBox="0 0 {w} {h}" role="img" aria-label="Grafic">{b}</svg>'
def rng(on):
    return '<div style="display:flex;gap:8px;margin-bottom:12px">'+''.join(f'<span style="flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if k==on else glass()}">{k}</span>' for k in ['7 zile','30 de zile','90 de zile'])+'</div>'
def dates(a,b): return field('De la',a)+field('Până la',b)
S={}
# UI-138 Activity SCR-062
S['UI-138']=('Activitate (SCR-062)',page('Activitate (SCR-062)',H1('Activitate')+P('Notează activitățile tale de peste zi. Le vezi doar tu.')+stepper('7 decembrie 2026')+sec('Activitate nouă',field('Tip de activitate','Alergare')+field('Durată, minute','45')+field('Distanță, metri','5.000')+field('Notă',ph='Opțional')+'<div style="display:flex;gap:8px">'+btn1('Salvează')+btn3('Anulează')+'</div>'),navk='a'))
# UI-139 Weekly summary SCR-063
S['UI-139']=('Săptămâna (SCR-063)',page('Săptămâna (SCR-063)',H1('Săptămâna')+P('Ce ai mâncat și ce antrenamente ai făcut în săptămâna aleasă.')+'<div style="display:flex;gap:8px;margin-bottom:8px">'+btn2('Săptămâna anterioară')+'<button aria-disabled="true" style="width:100%;min-height:52px;border-radius:999px;border:1px solid #ffffff2e;background:transparent;color:#ffffff66;font:inherit;font-size:16px;font-weight:700">Săptămâna următoare</button></div>'+P('7–13 decembrie 2026')+sec('Mâncare','<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:16px">Energie</span>'+BIGNUM('12.480 kcal')+'</div>'+CAP('31 de intrări')+'<div style="height:12px"></div>'+tag('kJ: 3 intrări · 1.250 kJ','info'),mt=0)+sec('Antrenamente','<div style="display:flex;gap:16px"><div>'+BIGNUM('4')+CAP('sesiuni')+'</div><div>'+BIGNUM('52')+CAP('serii')+'</div><div>'+BIGNUM('418')+CAP('repetări')+'</div></div>'),navk='j'))
# UI-140 Nutrition report SCR-064
S['UI-140']=('Raport de nutriție (SCR-064)',page('Raport de nutriție (SCR-064)',H1('Raport de nutriție')+P('Alege perioada și tipărește sau salvează raportul ca PDF.')+dates('1 decembrie 2026','7 decembrie 2026')+btn1('Arată raportul')+sec('1–7 decembrie 2026',tbl(['Zi','kcal','G','P','L'],[['1 dec','1.920','212','118','64'],['2 dec','2.040','230','121','70'],['3 dec','1.870','198','109','66'],['4 dec','2.110','245','—','72']])+f'<p style="margin:12px 0 0;font-size:12px;line-height:16px;color:{MUT}">„necunoscut” înseamnă că nicio intrare nu are valoarea; nu este zero.</p>')+'<div style="height:12px"></div>'+btn2('Tipărește sau salvează PDF'),navk='m'))
# UI-141 History SCR-065
S['UI-141']=('Istoric (SCR-065)',page('Istoric (SCR-065)',H1('Istoric')+P('Mâncarea și antrenamentele tale în timp.')+rng('30 de zile')+P('8 noiembrie – 7 decembrie 2026')+sec('Mâncare',CAP('Energie pe zi, kcal')+bars([1800,2100,1950,2200,1700,2050,1900,2300,2000,1850])+f'<details style="margin-top:8px;font-size:14px;color:{LINK}"><summary style="min-height:44px;display:flex;align-items:center">Arată tabelul</summary></details>',mt=0)+sec('Antrenamente',CAP('Serii pe zi')+bars([0,14,0,12,0,16,10,0,15,0],col=FRESH)+f'<details style="margin-top:8px;font-size:14px;color:{LINK}"><summary style="min-height:44px;display:flex;align-items:center">Arată tabelul</summary></details>'),navk='j'))
# UI-142 Saved meals SCR-066
S['UI-142']=('Mese salvate (SCR-066)',page('Mese salvate (SCR-066)',H1('Mese salvate')+field('Ziua','7 decembrie 2026')+group([li('Iaurt cu fulgi de ovăz','420 kcal',btn3('Adaugă')),li('Pui cu orez','680 kcal',btn3('Adaugă'))])+sec('Salvează o masă',chk('Iaurt grecesc, 150 g',True,'90 kcal')+chk('Fulgi de ovăz, 40 g',True,'150 kcal')+field('Numele mesei',ph='De exemplu: Mic dejun')+btn1('Salvează masa')),navk='m'))
# UI-143 Nutrient analysis SCR-067
S['UI-143']=('Analiza nutrienților (SCR-067)',page('Analiza nutrienților (SCR-067)',H1('Analiza nutrienților')+dates('1 decembrie 2026','7 decembrie 2026')+btn1('Arată analiza')+sec('1–7 decembrie 2026',tbl(['Nutrient','Total','Fără valoare'],[['Fibre','142 g','3 intrări'],['Zaharuri','210 g','5 intrări'],['Sare','28 g','2 intrări'],['Grăsimi saturate','61 g','4 intrări'],['Colesterol','necunoscut','12 intrări'],['Sodiu','11.200 mg','2 intrări']])+f'<p style="margin:12px 0 0;font-size:12px;line-height:16px;color:{MUT}">Nu se arată o comparație cu valorile recomandate.</p>'),navk='m'))
# UI-144 Routine items SCR-068
days=''.join(f'<span style="min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if d in "LMV" else glass()}">{d}</span>' for d in 'LMMJVSD')
S['UI-144']=('Rutine de mâncare (SCR-068)',page('Rutine de mâncare (SCR-068)',H1('Rutine de mâncare')+group([li('Cafea de dimineață','Luni–Vineri · 5 kcal',btn3('Editează')),li('Shake după antrenament','Luni, Miercuri, Vineri · 280 kcal '+tag('Inactivă','warn'),btn3('Editează'))])+sec('Rutină nouă',field('Nume','Cafea de dimineață')+field('Energie','5')+f'<div style="font-size:14px;margin-bottom:8px">Zile</div><div style="display:flex;gap:4px;margin-bottom:16px">{days}</div>'+chk('Activă',True)+'<div style="display:flex;gap:8px">'+btn1('Salvează')+btn3('Anulează')+'</div>'),navk='m'))
# UI-145 Scan fallback sheet (Task 334)
body=H1('Mâncare')+stepper('7 decembrie 2026')+group([li('Iaurt grecesc','150 g · 90 kcal'),li('Ovăz','40 g · 150 kcal')])
sh=sheet(f'<p style="margin:0 0 12px;font-size:16px;line-height:24px;color:{MUT}">Codul nu a fost găsit. Alege cum continui; ce ai scris până acum rămâne.</p><div style="display:flex;flex-direction:column;gap:8px">'+btn1('Caută un produs după nume')+btn2('Scrie valorile de pe etichetă')+btn3('Anulează')+'</div>','Scanarea nu a mers')
S['UI-145']=('Scanarea nu a mers: foaie (Task 334)',page('Scanarea nu a mers (Task 334)',body,navk='m',overlay=sh))
for uid,(t,h) in S.items(): write(out,uid,t,h)
print(len(S))
