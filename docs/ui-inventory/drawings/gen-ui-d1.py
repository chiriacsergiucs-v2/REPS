"""Draws the NEW boards UI-127 (SCR-069), UI-187 to UI-191 (SCR-111 to SCR-115) in dark glass with kit.py.
Run: python3 gen-ui-d1.py <outdir>. Text comes from the built screens' Romanian keys where one exists; the rest is
proposed copy, and sample facts are marked "exemplu"."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'

def small(t,mt=0,m=True): return f'<p style="margin:{mt}px 0 0;font-size:14px;line-height:20px;color:{MUT if m else INK}">{t}</p>'
def card(h,inner,mt=8):
    return f'<section style="border-radius:22px;overflow:hidden;margin-top:{mt}px;{glass()}"><h2 style="margin:0;padding:10px 16px 4px;font-size:16px;line-height:22px;font-weight:600">{h}</h2>{inner}</section>'
def switch(label,on,first=False,sub=''):
    s=f'<div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div>' if sub else ''
    track=f'<span style="flex:none;width:44px;height:26px;border-radius:999px;background:{BRAND if on else "#ffffff33"};position:relative"><span style="position:absolute;top:3px;{"right" if on else "left"}:3px;width:20px;height:20px;border-radius:50%;background:{"#000" if on else INK}"></span></span>'
    return f'<button role="switch" aria-checked="{str(on).lower()}" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;padding:4px 16px;border:0;border-top:{0 if first else 1}px solid {BD};background:none;color:{INK};font:inherit;text-align:left"><span><div style="font-size:16px;line-height:22px">{label}</div>{s}</span>{track}</button>'
def seg(items,on):
    return '<div style="display:flex;gap:4px;padding:4px;border-radius:999px;background:#ffffff1f">'+''.join(
        f'<button aria-pressed="{str(i==on).lower()}" style="flex:1;min-height:44px;border:0;border-radius:999px;font:inherit;font-size:14px;font-weight:700;background:{BRAND if i==on else "none"};color:{"#000" if i==on else INK}">{t}</button>' for i,t in enumerate(items))+'</div>'
def emit(uid,title,body,**kw): write(out,uid,title,page(title,body,**kw))

# UI-127 SCR-069 Trainer home: the widgets of screens.md in a 2-column grid.
def widget(h,inner,span=2):
    return f'<section style="grid-column:span {span};border-radius:22px;overflow:hidden;{glass()}"><h2 style="margin:0;padding:10px 12px 4px;font-size:14px;line-height:20px;font-weight:600;color:{MUT}">{h}</h2>{inner}</section>'
def pad(t): return f'<div style="padding:0 12px 12px;font-size:14px;line-height:20px">{t}</div>'
def link(t,sub,first=False): return row(t,sub,first=first).replace('padding:8px 16px','padding:6px 12px').replace('min-height:56px','min-height:48px')
body=(f'<div style="display:flex;align-items:center;justify-content:space-between;margin-top:-8px">{H1("Panou antrenor")}</div>'
 +f'<div style="margin:0 0 8px -12px">{btn3("Personalizează")}</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'
 +widget('Clienții mei',link('Client exemplu 1','exemplu',True)+link('Client exemplu 2','exemplu'))
 +widget('Invitații în așteptare',pad(f'1 invitație (exemplu)<br><a href="#" style="display:inline-flex;align-items:center;min-height:44px;color:{LINK};font-weight:600">Vezi invitația</a>'),1)
 +widget('Client fixat',link('Client exemplu 1','exemplu',True),1)
 +widget('Ultima sesiune a clientului',link('Ieri (exemplu)','Client exemplu 1 · Genuflexiuni, Împins la piept (exemplu)',True))
 +widget('Mâncarea clientului azi',pad(f'Client exemplu 1<br><span style="color:{MUT}">Iaurt cu ovăz · Supă de legume (exemplu)</span><br><a href="#" style="display:inline-flex;align-items:center;min-height:44px;color:{LINK};font-weight:600">Deschide ziua</a>'))
 +'</div>')
emit('UI-127','Panou antrenor (SCR-069)',body,navk='c')

# UI-187 SCR-111 Notification delivery settings, as built.
body=(H1('Notificări')
 +'<div style="height:12px"></div>'
 +P('Mementourile și rezumatele ajung prin e-mail, pe adresa cu care te-ai autentificat, sau ca mesaj în aplicație când o deschizi. Nu trimitem notificări push.')
 +P('Aplicația funcționează la fel și fără notificări. Poți porni sau opri fiecare memento oricând.')
 +'<div style="margin-top:16px">'+group([row('Memento pentru mese',first=True)])+'</div>')
emit('UI-187','Notificări (SCR-111)',body,back='Cont',acct=False,navk='-')

# UI-188 SCR-112 Meal reminders, as built; weekdays drawn as chips.
def chip(short,full,on):
    return f'<button aria-pressed="{str(on).lower()}" aria-label="{full}" style="width:44px;height:44px;padding:0;border-radius:50%;font:inherit;font-size:14px;font-weight:700;border:1px solid {BRAND if on else BD};background:{"#92e82a47" if on else "#ffffff14"};color:{INK}">{short}</button>'
days=''.join(chip(s,f,i<5) for i,(s,f) in enumerate([('Lu','luni'),('Ma','marți'),('Mi','miercuri'),('Jo','joi'),('Vi','vineri'),('Sâ','sâmbătă'),('Du','duminică')]))
body=(H1('Memento pentru mese')
 +P('Alege când vrei să fii amintit să notezi o masă. Mementoul nu conține nimic din jurnalul tău.')
 +'<div style="margin-bottom:12px">'+tag('Mementoul este pornit.')+'</div>'
 +field('Ora','13:30',suffix='exemplu')
 +f'<div style="margin:-8px 0 12px">{small("Format 24 de ore, de exemplu 13:30.")}</div>'
 +f'<div style="font-size:14px;line-height:20px;margin-bottom:4px">Zilele</div><div role="group" aria-label="Zilele" style="display:flex;justify-content:space-between;margin-bottom:12px">{days}</div>'
 +'<div style="font-size:14px;line-height:20px;margin-bottom:4px">Canal</div>'+seg(['E-mail','În aplicație'],0)
 +f'<div style="margin:8px 0 12px">{small("Fus orar: Europe/Bucharest (exemplu)")}</div>'
 +'<div style="display:flex;flex-direction:column;gap:8px">'+btn1('Salvează mementoul')+btn2('Oprește mementoul')+'</div>')
emit('UI-188','Memento pentru mese (SCR-112)',body,back='Notificări',acct=False,navbar=False)

# UI-189 SCR-113 Daily coaching activity digest: opt-in and the linked list (Task 302).
body=(H1('Rezumat zilnic')
 +P('Clienții care au adăugat ceva de când le-ai deschis pagina ultima oară.')
 +f'<div style="border-radius:22px;overflow:hidden;{glass()}">{switch("Trimite-mi rezumatul pe e-mail",True,True,"Cel mult un e-mail pe zi")}</div>'
 +small('E-mailul nu conține nimic din jurnalele clienților.',8)
 +'<h2 style="margin:20px 0 8px;font-size:18px;line-height:26px;font-weight:600">Noutăți</h2>'
 +group([row('Client exemplu 1','Mâncare: 3 intrări noi · Antrenamente: 1 sesiune nouă (exemplu)',first=True),
         row('Client exemplu 2','Mâncare: 2 intrări noi (exemplu)')]))
emit('UI-189','Rezumat zilnic (SCR-113)',body,back='Notificări',acct=False,navk='-')

# UI-190 SCR-114 Share a day or meal as an image: preview, fields, share with download fallback.
preview=(f'<figure aria-label="Previzualizarea imaginii" style="margin:0;flex:none;width:126px;height:224px;box-sizing:border-box;padding:12px;border-radius:14px;background:#101012;border:1px solid {BD};font-size:11px;line-height:16px">'
 f'<div style="font-size:14px;line-height:18px;font-weight:800;margin-bottom:8px">Ziua mea în jurnal</div>23 decembrie 2026<br>Energie: 1.850 kcal<br>3 intrări<br>Iaurt cu ovăz<br>Supă de legume<br>Orez cu pui<div style="margin-top:12px;color:{MUT}">exemplu</div></figure>')
fields=[('Data',True),('Energie',True),('Număr de intrări',True),('Alimente',True),('Porție',False),('Carbohidrați',False),('Proteine',False),('Grăsimi',False)]
def check(t,on):
    return f'<button role="checkbox" aria-checked="{str(on).lower()}" style="display:flex;align-items:center;gap:8px;min-height:44px;padding:0 10px;border-radius:14px;border:1px solid {BD};background:#ffffff14;color:{INK};font:inherit;font-size:14px;text-align:left"><span style="flex:none;width:20px;height:20px;border-radius:6px;box-sizing:border-box;border:1px solid {BRAND if on else MUT};background:{BRAND if on else "none"};color:#000;display:flex;align-items:center;justify-content:center">{ic("<path d=\"M5 12l5 5 9-10\"/>",16) if on else ""}</span>{t}</button>'
body=('<div style="margin-top:-12px">'+H1('Distribuie ca imagine')+'</div>'
 +'<div style="margin:8px 0">'+seg(['Ziua','O masă'],0)+'</div>'
 +f'<div style="display:flex;justify-content:center">{preview}</div>'
 +'<div style="font-size:14px;line-height:20px;margin:8px 0 4px">Ce apare în imagine</div>'
 +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">'+''.join(check(t,o) for t,o in fields)+'</div>'
 +'<div style="margin-top:8px">'+btn1('Distribuie')+'</div>'
 +'<div style="text-align:center">'+btn3('Descarcă imaginea')+'</div>')
emit('UI-190','Distribuie ca imagine (SCR-114)',body,back='Jurnal mâncare',acct=False,navbar=False)

# UI-191 SCR-115 Membership: the state without an entitlement, with a trial offer and billing date.
def kv(k,v,first=False):
    return f'<div style="display:flex;justify-content:space-between;gap:12px;min-height:44px;align-items:center;border-top:{0 if first else 1}px solid {BD};font-size:16px;line-height:22px"><span style="color:{MUT}">{k}</span><span style="text-align:right">{v}</span></div>'
body=(H1('Abonament')+'<div style="height:12px"></div>'
 +banner('Nu ai un abonament activ.')
 +sec('Ritm','<p style="margin:0 0 8px;font-size:16px;line-height:24px">Nivel plătit. Ce include urmează să fie stabilit.</p>'
   +kv('Perioadă de probă','14 zile (exemplu)',True)+kv('Prima plată','6 ianuarie 2027 (exemplu)')+kv('Preț','nestabilit'),mt=0)
 +'<div style="margin-top:16px">'+btn1('Începe perioada de probă')+'</div>'
 +small('Oferta, datele și butonul sunt exemplu.',12))
emit('UI-191','Abonament (SCR-115)',body,back='Cont',acct=False,navk='-')
print(6)
