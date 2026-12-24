"""Draws UI-192..UI-195 (SCR-072 recipe tab and the recipe builder, F-099, audit S31) in dark glass with kit.py.
Run: python3 gen-ui-192-195.py <outdir>. Names and numbers are sample data marked "exemplu"."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
def seg(items,on):
    return '<div style="display:flex;gap:8px;margin:8px 0 12px">'+''.join(f'<span style="flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:999px;font-size:14px;font-weight:600;{"background:#92e82a47;border:1px solid #92e82a8c;" if k==on else glass()}">{k}</span>' for k in items)+'</div>'
def line(name,grams,sub,first=False):
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 0;border-top:{0 if first else 1}px solid {BD}"><span><div style="font-size:16px;line-height:22px">{name}</div><div style="font-size:14px;color:{MUT}">{sub}</div></span><span style="display:flex;align-items:center;gap:8px;font-size:16px;font-weight:600">{grams}<span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:{MUT}" aria-label="Șterge">{ICO["x"]}</span></span></div>'
def small(label,value,suffix=''):
    return '<div style="flex:1">'+field(label,value,suffix=suffix).replace('margin-bottom:16px','margin-bottom:8px')+'</div>'
def builder(name,lines,weight,portions,err_weight='',err_lines=''):
    e=f'<p role="alert" style="margin:4px 0 0;font-size:14px;color:#ff8a80">{err_lines}</p>' if err_lines else ''
    return (H1('Rețetă nouă')
      +'<div style="margin-top:12px">'+field('Numele rețetei',name,ph='de exemplu, Pui cu orez').replace('margin-bottom:16px','margin-bottom:0')+'</div>'
      +sec('Ingrediente',lines+e+'<div style="margin-top:8px">'+btn2('Adaugă un ingredient')+'</div>',mt=12)
      +'<div style="margin-top:12px">'+field('Greutatea preparatului gătit',weight,err=err_weight,suffix='g').replace('margin-bottom:16px','margin-bottom:8px')
      +field('Număr de porții (opțional)',portions).replace('margin-bottom:16px','margin-bottom:12px')+'</div>'
      +btn1('Salvează rețeta'))
S={}
def add(uid,name,body,overlay=''): S[uid]=(f'{name} (SCR-072)',page(f'{name} (SCR-072)',body,navk=None if uid!='UI-192' else 'm',back='Mâncare' if uid=='UI-192' else 'Rețete',overlay=overlay))
add('UI-192','Rețetele mele',H1('Alimente proprii')+seg(['Alimente','Rețete'],'Rețete')
 +group([row('Pui cu orez','680 kcal pe porție · exemplu',first=True),row('Sos de roșii','45 kcal la 100 g · exemplu'),row('Clătite','210 kcal pe porție · exemplu')])
 +'<div style="margin-top:12px">'+btn1('Rețetă nouă')+'</div>')
three=line('Piept de pui','300 g','330 kcal · exemplu',True)+line('Orez','150 g','540 kcal · exemplu')+line('Ulei','10 g','88 kcal · exemplu')
add('UI-193','Rețetă nouă',builder('Pui cu orez',three,'950','2'))
pick=(field('Aliment','Piept de pui').replace('margin-bottom:16px','margin-bottom:12px')
 +field('Cantitate','300',suffix='g')
 +f'<p style="margin:0 0 12px;font-size:14px;line-height:20px;color:{MUT}">Poți alege doar alimente proprii cu valori la 100 g.</p>'
 +btn1('Adaugă')+'<div style="text-align:center;margin-top:8px">'+btn3('Renunță')+'</div>')
add('UI-194','Adaugă un ingredient',builder('Pui cu orez','',' ',' '),overlay=sheet(pick,'Adaugă un ingredient'))
add('UI-195','Rețetă cu erori',builder('Supă',line('Morcov','200 g','82 kcal · exemplu',True)+line('Ceapă','100 g','167 kJ · exemplu'),'0','',err_weight='Scrie o greutate mai mare decât 0.',err_lines='Toate ingredientele trebuie să aibă aceeași unitate de energie (kcal sau kJ).'))
for u,(t,h) in S.items(): write(out,u,t,h)
