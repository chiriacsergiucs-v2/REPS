"""Theme transform: dark-glass drawings (kit.py) -> dark-solid, light-glass, light-solid, per the Reps design-system artifact (tokens.json v3)."""
import re
BG_DG='radial-gradient(60% 40% at 10% 8%,rgba(250,17,79,.45),transparent),radial-gradient(55% 40% at 92% 45%,rgba(146,232,42,.32),transparent),radial-gradient(60% 45% at 25% 100%,rgba(30,234,239,.30),transparent),#050507'
EDGE_DG='inset 0 1px 0 rgba(255,255,255,.35),0 10px 30px rgba(0,0,0,.35)'
BL='backdrop-filter:blur(22px) saturate(180%);'
LIGHT_BLOBS='radial-gradient(60% 40% at 10% 8%,rgba(250,17,79,.22),transparent),radial-gradient(55% 40% at 92% 45%,rgba(146,232,42,.28),transparent),radial-gradient(60% 45% at 25% 100%,rgba(18,197,207,.25),transparent),#eef0f5'
T={
 'dark-solid':dict(bg='#000000',card='#1c1c1e',bd='#2c2c2e',muted='#9c9ca1',field='#2c2c2e',sheet='#1c1c1e',edge='none',blur=False,light=False),
 'light-glass':dict(bg=LIGHT_BLOBS,card='#ffffff9e',bd='#ffffffd9',muted='#5f5f68',field='#ffffffcc',sheet='#ffffffe6',edge='inset 0 1px 0 #ffffff,0 8px 24px rgba(60,60,90,.14)',blur=True,light=True),
 'light-solid':dict(bg='#f2f2f7',card='#ffffff',bd='#e5e5ea',muted='#6b6b73',field='#ffffff',sheet='#ffffff',edge='none',blur=False,light=True),
}
def hexre(h): return re.compile(re.escape(h)+r'(?![0-9a-fA-F])')
def transform(html,theme):
    t=T[theme]
    html=html.replace(BG_DG,t['bg'])
    html=html.replace(EDGE_DG,'@@EDGE@@')
    if not t['blur']: html=html.replace(BL,'')
    if t['light']:
        # Ink first: white text becomes near-black BEFORE the surface colours are written; after them, a light-solid card
        # (#ffffff) was turned into ink as well and drew near-black with dark text.
        for old,new in [('color:#a6ee4b','color:#33700a'),('color:#92e82a','color:#3a7a0a'),('#ffb3c2','#8f1a14'),('#f2b85b','#7a4a00'),('#ff8a80','#8f1a14'),('#1eeaef','#0a5f65')]:
            html=html.replace(old,new)
        html=hexre('#ffffff').sub('#0b0b0f',html); html=hexre('#fff').sub('#0b0b0f',html)
        # the image preview card (UI-190) follows the light theme, or its ink text would sit on a near-black fill;
        # after the ink swap, so this white stays white
        html=html.replace('#101012','#ffffff')
    for old,new in [('#1c1c1ecc',t['sheet']),('#ffffffa0',t['muted']),('#ffffff2e',t['bd']),('#ffffff14',t['card']),('#ffffff1f',t['field']),('#ffffff0d',t['card'])]:
        html=html.replace(old,new)
    html=html.replace('@@EDGE@@',t['edge'])
    html=re.sub(r'<title>(.*?)</title>',lambda m:f'<title>{m.group(1)} · {theme}</title>',html,1)
    return html
if __name__=='__main__':
    import sys,os,glob
    src,dst=sys.argv[1],sys.argv[2]
    themes=sys.argv[3].split(',') if len(sys.argv)>3 else list(T)  # optional: only these themes, e.g. dark-solid
    names=['Main.dc.html']+[os.path.basename(f) for f in sorted(glob.glob(os.path.join(src,'UI-[0-9][0-9][0-9].dc.html')))]
    for n in names:
        uid='UI-001' if n=='Main.dc.html' else n[:6]
        h=open(os.path.join(src,n)).read()
        for th in themes: open(os.path.join(dst,f'{uid}-{th}.dc.html'),'w').write(transform(h,th))
    print(len(names)*len(themes))
