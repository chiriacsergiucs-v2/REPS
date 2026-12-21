"""Ritm desktop drawings (1280x800), dark glass, built on kit.py; the other three themes come from themes.py.
Usage: python3 desktop.py <outdir>. Screens: UI-004 Journal, UI-005 Food day, UI-009 Workouts, UI-026 Client page,
UI-029 Client food day (trainer). Content is copied from the phone drawings of the same ids; only the layout is new:
a 240 px sidebar replaces the floating pill and the top bar, content sits in a 960 px column, and related cards sit
side by side. Trainer screens are two-pane (list of clients on the left, the client on the right; UI-D22 two-pane)."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import themes

W, H = 1280, 800
NAV = [('j', 'Jurnal'), ('m', 'Mâncare'), ('a', 'Antrenamente'), ('c', 'Conexiuni')]

def sidebar(active):
    items = ''
    for k, l in NAV:
        on = k == active
        items += (f'<a href="#" style="display:flex;align-items:center;gap:12px;min-height:48px;padding:0 16px;border-radius:999px;'
                  f'text-decoration:none;font-size:16px;font-weight:{600 if on else 500};color:{INK if on else MUT};'
                  f'{"background:#92e82a2e;border:1px solid #92e82a8c;" if on else "border:1px solid transparent;"}">{ICO[k]}{l}</a>')
    return (f'<aside style="position:absolute;left:12px;top:12px;bottom:12px;width:240px;box-sizing:border-box;padding:20px 12px;'
            f'border-radius:26px;display:flex;flex-direction:column;gap:4px;{glass()}">'
            f'<div style="font-size:22px;font-weight:800;letter-spacing:-.5px;padding:0 16px 20px">ritm.</div>{items}'
            f'<div style="flex:1"></div>'
            f'<a href="#" style="display:flex;align-items:center;gap:12px;min-height:48px;padding:0 16px;border-radius:999px;text-decoration:none;'
            f'font-size:16px;font-weight:500;color:{MUT}">{ICO["p"]}Cont</a></aside>')

def card(inner, extra=''):
    return f'<section style="border-radius:26px;padding:20px;box-sizing:border-box;{glass(extra)}">{inner}</section>'

def h2(t): return f'<h2 style="margin:0 0 12px;font-size:18px;line-height:26px;font-weight:600">{t}</h2>'

def shell(title, active, content, panes=None):
    """panes: (left_html) draws a 280 px list pane between the sidebar and the content (trainer two-pane)."""
    left = 264
    pane = ''
    if panes:
        pane = (f'<nav style="position:absolute;left:{left}px;top:12px;bottom:12px;width:288px;box-sizing:border-box;padding:20px 12px;'
                f'border-radius:26px;{glass()}">{panes}</nav>')
        left += 288 + 12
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
<div style="width:{W}px;height:{H}px;box-sizing:border-box;background:{BG};color:{INK};overflow:hidden;position:relative">
{sidebar(active)}
{pane}
<main style="position:absolute;left:{left}px;right:0;top:0;bottom:0;overflow:hidden"><div style="max-width:960px;padding:32px 32px 0 {24 if panes else 32}px">
{content}
</div></main>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{H}}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''

TITLE = lambda t, sub='': (f'<h1 style="margin:0 0 4px;font-size:30px;line-height:34px;font-weight:800">{t}</h1>'
                           + (f'<div style="font-size:16px;line-height:24px;color:{MUT};margin-bottom:20px">{sub}</div>' if sub else '<div style="height:20px"></div>'))
grid2 = lambda a, b, cols='1fr 1fr': f'<div style="display:grid;grid-template-columns:{cols};gap:16px;align-items:start">{a}{b}</div>'
entry = lambda name, sub, kcal, tagt='': (f'<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 0;border-top:1px solid {BD}">'
    f'<span><div style="font-size:16px;line-height:22px">{name}</div><div style="font-size:14px;line-height:20px;color:{MUT}">{sub}</div></span>'
    f'<span style="display:flex;align-items:center;gap:8px"><span style="font-size:16px;font-weight:600;font-variant-numeric:tabular-nums">{kcal}</span>{tagt}{ICO["r"]}</span></div>')
sess = lambda d, s, extra='': (f'<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;padding:8px 0;border-top:1px solid {BD}">'
    f'<span><div style="font-size:16px;line-height:22px">{d}</div><div style="font-size:14px;line-height:20px;color:{MUT}">{s}</div></span>'
    f'<span style="display:flex;align-items:center;gap:8px">{extra}{ICO["r"]}</span></div>')

def journal():
    food = card(h2('Mâncare') + f'<div style="margin:8px 0 28px"><div style="font-size:56px;line-height:60px;font-weight:800;font-variant-numeric:tabular-nums">1.240</div>{CAP("kcal azi")}</div>'
        f'<div style="display:flex;gap:12px">{btn1("Adaugă mâncare")}{btn2("Vezi ziua")}</div>')
    work = card(h2('Antrenament') + P('Ultimul: 7 dec. · 3 seturi') + '<div style="height:96px"></div>' + btn1('Începe antrenamentul'))
    note = banner('Notiță nouă de la antrenor', 'info')
    return shell('UI-004 Journal today, desktop', 'j', TITLE('Jurnal', 'marți, 8 dec.') + note + grid2(food, work))

def foodday():
    nav = (f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["l"]}</span>'
           f'<span style="font-size:18px;font-weight:600">marți, 8 dec. 2026</span><span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["r"]}</span></div>')
    left = card(h2('Intrări') + entry('Iaurt natural', '150 g', '90 kcal') + entry('Gustare', 'doar energie', '500 kcal', tag('doar energie', 'info'))
                + '<div style="margin-top:16px;display:flex;justify-content:flex-start">' + btn1('Adaugă mâncare').replace('width:100%', 'padding:0 28px') + '</div>')
    total = card(f'{CAP("Energie înregistrată")}{BIGNUM("150 kcal")}<div style="font-size:14px;line-height:20px;color:{MUT};margin-top:4px">2 intrări · acoperire neconfirmată</div>')
    goals = card(h2('Obiective') + f'<div style="font-size:16px;line-height:24px">Obiectiv: 150 din 2.000 kcal</div><div style="font-size:16px;line-height:24px">Fibre: 4 din 25 g</div>'
                 f'<div style="font-size:14px;line-height:20px;color:{MUT}">1 intrare fără valoare</div><div style="margin-top:8px">{btn3("Obiective și ținte")}</div>')
    water = card(h2('Apă') + f'<div style="font-size:16px;margin-bottom:12px">Apă: 750 ml</div><div style="display:flex;gap:8px">{btn2("Adaugă 250 ml").replace("width:100%","flex:1")}{btn2("Adaugă 500 ml").replace("width:100%","flex:1")}</div>')
    fast = card(h2('Post') + btn2('Începe postul'))
    left = f'<div style="display:flex;flex-direction:column;gap:16px">{left}{fast}</div>'
    right = f'<div style="display:flex;flex-direction:column;gap:16px">{total}{goals}{water}</div>'
    return shell('UI-005 Food day, desktop', 'm', TITLE('Mâncare') + nav + grid2(left, right, '1fr 340px'))

def workouts():
    start = card(h2('Începe antrenamentul') + P('Ultimul: 7 dec. · 3 seturi') + btn1('Începe antrenamentul') + f'<div style="margin-top:8px">{btn3("Calendar")}</div>')
    hist = card(h2('Istoric') + sess('marți, 8 dec.', '2 seturi') + sess('luni, 7 dec.', '1 set', tag('Notiță nouă', 'info'))
                + sess('vineri, 4 dec.', '12 seturi') + sess('miercuri, 2 dec.', '9 seturi') + f'<div style="margin-top:8px">{btn3("Arată mai multe")}</div>')
    return shell('UI-009 Workouts, desktop', 'a', TITLE('Antrenamente') + grid2(hist, start, '1fr 340px'))

CLIENTS = (f'<div style="font-size:18px;font-weight:600;padding:0 8px 12px">Clienții mei</div>'
    f'<a href="#" style="display:block;padding:12px 16px;border-radius:18px;text-decoration:none;color:{INK};background:#92e82a2e;border:1px solid #92e82a8c"><div style="font-size:16px;font-weight:600">Ana – luni/joi</div><div style="font-size:14px;color:{MUT}">ana@exemplu.ro</div></a>'
    f'<div style="margin-top:12px">{btn3("Invită un client")}</div>')

def clientpage():
    note = card(h2('Notă de pregătire') + P('Corectează poziția genunchilor la genuflexiune.', False) + f'<div style="font-size:14px;color:{MUT};margin-bottom:12px">Doar tu vezi asta.</div>'
                f'<div style="display:flex;gap:8px">{btn3("Editează")}{btn3("Șterge nota")}</div>')
    work = card(h2('Antrenamente') + sess('8 dec. 2026', 'Ramat cu haltera, Genuflexiuni') + sess('7 dec. 2026', 'Presă picioare, Îndreptări'))
    food = card(h2('Jurnal de mâncare') + f'<div style="display:flex;align-items:center;gap:8px;color:{MUT}">{ICO["lock"]}Jurnalul de mâncare nu este partajat.</div>')
    c = (f'<h1 style="margin:0 0 4px;font-size:30px;line-height:34px;font-weight:800">Ana – luni/joi</h1><div style="font-size:16px;color:{MUT};margin-bottom:8px">ana@exemplu.ro</div>'
         f'<div style="margin-bottom:16px">{tag("Partajează cu tine: antrenamente")}</div>'
         + grid2(f'<div style="display:flex;flex-direction:column;gap:16px">{note}{food}</div>', work))
    return shell('UI-026 Client page (trainer), desktop', 'c', c, panes=CLIENTS)

def clientfood():
    day = (f'<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px"><span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["l"]}</span>'
           f'<span style="font-size:18px;font-weight:600">marți, 8 dec. 2026</span><span style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;{glass()}">{ICO["r"]}</span></div>')
    ent = card(h2('Intrări') + entry('Iaurt natural', '150 g', '90 kcal') + entry('Gustare', 'doar energie', '500 kcal'))
    goal = card(h2('Obiectiv pentru client') + field('Energie pe zi', '2.200 kcal') + field('Proteine (g)', '140') + field('Carbohidrați (g)', '250') + field('Grăsimi (g)', '70')
                + field('Valabil din', '8 dec. 2026') + btn1('Salvează obiectivul clientului'))
    c = (f'<h1 style="margin:0 0 4px;font-size:30px;line-height:34px;font-weight:800">Ana – luni/joi · mâncare</h1><div style="margin-bottom:16px">{tag("Partajează cu tine: mâncare")}</div>'
         + day + grid2(ent, goal))
    return shell('UI-029 Client food day (trainer), desktop', 'c', c, panes=CLIENTS)

SCREENS = [('UI-004', 'Journal', journal), ('UI-005', 'Food day', foodday), ('UI-009', 'Workouts', workouts),
           ('UI-026', 'Client page (trainer)', clientpage), ('UI-029', 'Client food day (trainer)', clientfood)]
THEMES = ['dark-glass'] + list(themes.T)

def build(outdir):
    names = []
    for uid, label, fn in SCREENS:
        base = fn()
        for th in THEMES:
            html = base if th == 'dark-glass' else themes.transform(base, th)
            name = f'{uid}-desktop-{th}.dc.html'
            open(os.path.join(outdir, name), 'w').write(html.replace('desktop</title>', f'desktop · {th}</title>') if th == 'dark-glass' else html)
            names.append((name, uid, label, th))
    return names

if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    print(len(build(out)), 'files in', out)
