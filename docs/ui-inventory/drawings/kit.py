"""Reps drawing kit: Reps design-system artifact, theme dark-glass. Import: sys.path.insert(0, KITDIR); from kit import *"""
import json,os
INK='#ffffff';MUT='#ffffffa0';CARD='#ffffff14';BD='#ffffff2e';BRAND='#92e82a';ACC='#fa114f';FRESH='#1eeaef';LINK='#a6ee4b'
EDGE='inset 0 1px 0 rgba(255,255,255,.35),0 10px 30px rgba(0,0,0,.35)';BL='backdrop-filter:blur(22px) saturate(180%);'
BG='radial-gradient(60% 40% at 10% 8%,rgba(250,17,79,.45),transparent),radial-gradient(55% 40% at 92% 45%,rgba(146,232,42,.32),transparent),radial-gradient(60% 45% at 25% 100%,rgba(30,234,239,.30),transparent),#050507'
def ic(d,s=22): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
ICO={'j':ic('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 8h6"/>'),'m':ic('<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M12 3v4"/>'),'a':ic('<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>'),'c':ic('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 5"/>'),'p':ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),'r':ic('<path d="M9 6l6 6-6 6"/>'),'l':ic('<path d="M15 6l-6 6 6 6"/>'),'plus':ic('<path d="M12 5v14M5 12h14"/>'),'dots':ic('<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>'),'x':ic('<path d="M6 6l12 12M18 6L6 18"/>'),'check':ic('<path d="M5 12l5 5 9-10"/>'),'clock':ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),'lock':ic('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),'alert':ic('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'),'info':ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>')}
def glass(extra=''): return f'background:{CARD};{BL}border:1px solid {BD};box-shadow:{EDGE};{extra}'
def bar(acct=True,back=None):
    left=f'<span style="display:flex;align-items:center;gap:4px;min-height:44px;font-size:16px;font-weight:600;color:{LINK}">{ICO["l"]}{back}</span>' if back else '<span style="font-size:22px;font-weight:800;letter-spacing:-.5px">reps.</span>'
    a=f'<span style="display:flex;align-items:center;gap:8px;min-height:44px;font-size:14px;font-weight:600">{ICO["p"]}Cont</span>' if acct else ''
    return f'<div style="height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 16px;{glass("border-width:0 0 1px 0;")}">{left}{a}</div>'
def nav(active):
    h=''
    for k,l in [('j','Jurnal'),('m','Mâncare'),('a','Antrenamente'),('c','Conexiuni')]:
        on=k==active
        h+=f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:58px;font-size:11px;line-height:14px;font-weight:500;color:{INK if on else MUT};{"background:#92e82a2e;border-radius:29px;" if on else ""}">{ICO[k]}<span>{l}</span></div>'
    return f'<div style="position:absolute;left:12px;right:12px;bottom:12px;height:58px;border-radius:29px;overflow:hidden;display:flex;{glass()}">{h}</div>'
def sheet(inner,title='',h=None):
    """Bottom sheet over a dimmed page (dialogs). Pass as overlay= to page()."""
    t=f'<h2 style="margin:0 0 12px;font-size:18px;line-height:26px;font-weight:600">{title}</h2>' if title else ''
    return f'<div style="position:absolute;inset:0;background:#00000099"></div><div style="position:absolute;left:0;right:0;bottom:0;border-radius:26px 26px 0 0;padding:20px 16px 28px;{glass("background:#1c1c1ecc;")}">{t}{inner}</div>'
def page(title,body,navk=None,acct=True,navbar=True,overlay='',back=None):
    return f'''<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>body{{margin:0;font-family:-apple-system,system-ui,"Segoe UI",sans-serif}}</style>
</helmet>
<div style="width:390px;height:844px;box-sizing:border-box;background:{BG};color:{INK};overflow:hidden;position:relative">
{bar(acct=acct,back=back)}
<div style="padding:24px 16px">
{body}
</div>
{nav(navk) if navbar and navk else ''}
{overlay}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":390,"height":844}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
H1=lambda t:f'<h1 style="margin:0 0 4px;font-size:30px;line-height:34px;font-weight:800">{t}</h1>'
P=lambda t,m=True:f'<p style="margin:0 0 12px;font-size:16px;line-height:24px;color:{MUT if m else INK}">{t}</p>'
def row(t,sub='',first=False,chev=True,right=''):
    s=f'<div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div>' if sub else ''
    return f'<a href="#" style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;padding:8px 16px;color:{INK};text-decoration:none;border-top:{0 if first else 1}px solid {BD}"><span><div style="font-size:16px;line-height:22px">{t}</div>{s}</span><span style="display:flex;align-items:center;gap:8px;color:{MUT}">{right}{ICO["r"] if chev else ""}</span></a>'
def group(rows): return f'<div style="border-radius:26px;overflow:hidden;{glass()}">'+''.join(rows)+'</div>'
btn1=lambda t:f'<button style="width:100%;min-height:52px;border:0;border-radius:999px;background:{BRAND};color:#000;font:inherit;font-size:16px;font-weight:700">{t}</button>'
btn2=lambda t:f'<button style="width:100%;min-height:52px;border-radius:999px;border:1px solid #92e82a8c;background:#92e82a47;color:{INK};font:inherit;font-size:16px;font-weight:700">{t}</button>'
btn3=lambda t:f'<button style="min-height:44px;border:0;background:none;color:{LINK};font:inherit;font-weight:600;padding:0 12px">{t}</button>'
btnd=lambda t:f'<button style="width:100%;min-height:52px;border-radius:999px;border:1px solid #fa114f99;background:#fa114f2e;color:#ffb3c2;font:inherit;font-size:16px;font-weight:700">{t}</button>'
def field(label,value='',ph='',err='',suffix=''):
    e=f'<p role="alert" style="margin:4px 0 0;font-size:14px;line-height:20px;color:#ff8a80">{err}</p>' if err else ''
    v=value or f'<span style="color:{MUT}">{ph}</span>'
    return f'<div style="display:flex;flex-direction:column;margin-bottom:16px"><label style="font-size:14px;line-height:20px;margin-bottom:4px">{label}</label><div style="min-height:48px;box-sizing:border-box;padding:8px 16px;display:flex;align-items:center;justify-content:space-between;font-size:16px;background:#ffffff1f;border:{"2px solid #ff8a80" if err else "1px solid "+BD};border-radius:14px">{v}<span style="color:{MUT}">{suffix}</span></div>{e}</div>'
def sec(h,inner,mt=16): return f'<section style="border-radius:26px;padding:16px;margin-top:{mt}px;{glass()}"><h2 style="margin:0 0 12px;font-size:18px;line-height:26px;font-weight:600">{h}</h2>{inner}</section>'
def tag(t,kind='ok'):
    c={'ok':'#92e82a','warn':'#f2b85b','err':'#ff8a80','info':FRESH}[kind]
    return f'<span style="display:inline-flex;align-items:center;min-height:24px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:600;color:{c};border:1px solid {c}66;background:{c}1f">{t}</span>'
def banner(t,kind='info'):
    c={'ok':'#92e82a','warn':'#f2b85b','err':'#ff8a80','info':FRESH}[kind]
    return f'<div role="status" style="display:flex;gap:8px;align-items:flex-start;padding:12px 16px;margin-bottom:16px;border-radius:14px;font-size:14px;line-height:20px;color:{INK};border:1px solid {c}66;background:{c}1f"><span style="color:{c}">{ICO["info"] if kind=="info" else ICO["alert"]}</span><span>{t}</span></div>'
def ring(pct,label,size=104,col=ACC):
    r=(size-12)/2;c=3.1416*2*r;d=c*pct/100
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" role="img" aria-label="{label}"><circle cx="{size/2}" cy="{size/2}" r="{r}" fill="none" stroke="{col}33" stroke-width="12"/><circle cx="{size/2}" cy="{size/2}" r="{r}" fill="none" stroke="{col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="{d:.0f} {c:.0f}" transform="rotate(-90 {size/2} {size/2})"/></svg>'
BIGNUM=lambda t:f'<div style="font-size:34px;line-height:36px;font-weight:800;font-variant-numeric:tabular-nums">{t}</div>'
CAP=lambda t:f'<div style="font-size:11px;line-height:14px;font-weight:500;color:{MUT}">{t}</div>'
def write(outdir,uid,title,html): open(os.path.join(outdir,f'{uid}.dc.html'),'w').write(html)
