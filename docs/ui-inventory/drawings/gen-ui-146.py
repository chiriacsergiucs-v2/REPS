"""Draws UI-146 (SCR-070 Reassign sets, Task 245, F-054: the preview stage) in dark glass with kit.py.
Run: python3 gen-ui-146.py <outdir>; then themes.py makes the other three themes (glob UI-[0-9][0-9][0-9]), and
canvas.json gets the four boards."""
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
out=sys.argv[1] if len(sys.argv)>1 else '.'
def li(t,sub,right=''):
    return f'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;border-top:1px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div><div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div></span><span style="display:flex;gap:4px">{right}</span></div>'
body=(H1('Mută seturile')
 +sec('Ce se schimbă','<p style="margin:0 0 8px;font-size:16px;line-height:24px">Se mută 2 seturi din „Împins la piept” în „Împins cu gantere”.</p>'
   +f'<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:{MUT}">Datele, greutățile, unitățile și repetările rămân neschimbate.</p>'
   +group([li('3 decembrie','80 kg × 8'),li('3 decembrie','80 kg × 7')]),mt=8)
 +sec('Sesiuni cu note de la antrenor',banner('Notele rămân neschimbate. Sesiunile de mai jos vor fi marcate ca modificate după notă.','warn')+'<div style="font-size:16px;line-height:24px">3 decembrie: o notă</div>',mt=12)
 +'<div style="display:flex;flex-direction:column;gap:8px;margin-top:16px">'+btn1('Confirmă mutarea')+btn3('Schimbă alegerea')+'</div>')
write(out,'UI-146','Mută seturile (SCR-070)',page('Mută seturile (SCR-070)',body,navk='a',back='Istoric exercițiu'))
print(1)
