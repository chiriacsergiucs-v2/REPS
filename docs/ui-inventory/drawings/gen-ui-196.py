"""Draws UI-196 to UI-199 (SCR-123 menstrual cycle and its section on SCR-042, Task 365) as built, in dark glass with
kit.py and in the three other themes with themes.py. Run: python3 gen-ui-196.py <outdir>. Text is the built screens'
(packages/i18n/src/ro-health.ts); dates, the trainer and the note are sample facts."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from themes import T,transform
out=sys.argv[1] if len(sys.argv)>1 else '.'

def small(t,mt=0): return f'<p style="margin:{mt}px 0 0;font-size:14px;line-height:20px;color:{MUT}">{t}</p>'
def check(label,on=False):
    box=f'<span style="flex:none;box-sizing:border-box;width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;border:1px solid {BRAND if on else BD};background:{BRAND if on else "#ffffff1f"};color:#000">{ICO["check"] if on else ""}</span>'
    return f'<div role="checkbox" aria-checked="{str(on).lower()}" style="display:flex;align-items:center;gap:8px;min-height:44px;font-size:16px">{box}<span>{label}</span></div>'
def pills(items,on):
    return '<div role="radiogroup" style="display:flex;flex-wrap:wrap;gap:8px">'+''.join(
        f'<span role="radio" aria-checked="{str(t==on).lower()}" style="display:flex;align-items:center;min-height:44px;padding:0 16px;border-radius:999px;font-size:14px;border:1px solid {BRAND if t==on else BD};background:{"#92e82a47" if t==on else "#ffffff14"}">{t}</span>' for t in items)+'</div>'
def day(date,line,note='',first=False):
    n=small(note) if note else ''
    buttons=f'<div style="display:flex;gap:8px;margin-top:4px">{btn3("Modifică")}{btn3("Șterge")}</div>'
    return f'<div style="padding:{0 if first else 8}px 0 0;border-top:{0 if first else 1}px solid {BD}"><div style="font-size:16px;line-height:24px;font-weight:600">{date}</div><div style="font-size:14px;line-height:20px">{line}</div>{n}{buttons}</div>'
def emit(uid,title,body,height,**kw):
    html=page(title,body,**kw).replace('height:844px',f'height:{height}px').replace('"height":844',f'"height":{height}')
    write(out,uid,title,html)
    for th in T: write(out,f'{uid}-{th}',title,transform(html,th))

body=(H1('Ciclu menstrual')
 +sec('Următoarea menstruație',P('Estimare: 4 ianuarie 2027',False)+small('Este o estimare din datele notate, nu un sfat medical.'))
 +sec('Notează o zi',field('Data','30 decembrie 2026')
   +check('Începutul menstruației',True)+check('Sfârșitul menstruației')
   +'<div style="font-size:14px;margin:8px 0 4px">Flux</div>'+pills(['Nespecificat','Pete','Redus','Mediu','Abundent'],'Mediu')
   +'<div style="font-size:14px;margin:12px 0 0">Simptome</div>'
   +''.join(check(s,s in ('Crampe','Oboseală')) for s in ['Crampe','Durere de cap','Balonare','Oboseală','Schimbări de dispoziție','Sensibilitate a sânilor','Durere de spate','Acnee'])
   +'<div style="height:8px"></div>'+field('Notă')+btn1('Salvează ziua')))
emit('UI-196','Ciclu menstrual, notează o zi (SCR-123)',body,1240,back='Cont',acct=False,navbar=False)

body=(sec('Istoric',day('10 decembrie 2026','Sfârșit de menstruație, Flux: Redus',first=True)
   +day('6 decembrie 2026','Început de menstruație, Flux: Mediu, Crampe','Notă de exemplu'),0)
 +sec('Partajare cu antrenorul','<div style="font-size:16px;margin-bottom:4px">Ce vede Antrenor exemplu</div>'
   +check('Datele menstruației (început și sfârșit)',True)+check('Fluxul')+check('Simptomele')+check('Notele')+check('Estimarea următoarei menstruații')
   +small('Dacă partajezi fluxul sau simptomele, se văd și zilele în care le-ai notat.')
   +'<div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">'+btn1('Salvează partajarea')+btnd('Oprește partajarea')+'</div>')
 +'<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+btn2('Retrage acordul')+btnd('Șterge definitiv datele ciclului')+'</div>')
emit('UI-197','Ciclu menstrual, istoric și partajare (SCR-123)',body,1020,back='Cont',acct=False,navbar=False)

body=(H1('Ciclu menstrual')+sec('Acord pentru datele ciclului menstrual',
   P('Datele despre ciclul menstrual sunt date despre sănătate. Reps le păstrează doar dacă îți dai acordul explicit.',False)
   +P('Notezi începutul și sfârșitul menstruației, fluxul, simptomele și, dacă vrei, o notă. Din datele de început calculăm o estimare a următoarei menstruații. Estimarea nu este un sfat medical.',False)
   +P('Le vezi tu. Un antrenor vede doar părțile pe care alegi să i le arăți și le poate doar citi.',False)
   +P('Poți retrage acordul oricând. Atunci datele se ascund, partajarea se oprește, iar tu le poți șterge definitiv. Fără acest acord, restul aplicației funcționează la fel.',False)
   +btn3('Informare despre confidențialitate')+'<div style="height:8px"></div>'+btn1('Sunt de acord')))
emit('UI-198','Ciclu menstrual, acord (SCR-123)',body,844,back='Cont',acct=False,navbar=False)

body=(H1('Client exemplu')+P('client@exemplu.ro')
 +sec('Ciclu menstrual',P('Estimare: 4 ianuarie 2027',False)+small('Este o estimare din datele notate, nu un sfat medical.')
   +f'<div style="margin-top:12px;font-weight:600">10 decembrie 2026</div><div style="font-size:14px">Sfârșit de menstruație</div>'
   +f'<div style="margin-top:12px;padding-top:12px;border-top:1px solid {BD};font-weight:600">6 decembrie 2026</div><div style="font-size:14px">Început de menstruație</div>'))
emit('UI-199','Ciclu menstrual la client (SCR-042)',body,844,back='Conexiuni',acct=False,navk='c')
