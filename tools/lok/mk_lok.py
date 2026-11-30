# Erzeugt game3/js/lok.js: Bilder der Klassen-Lok (aus Michaels Vorlage, vorlage.png 64×47) und des Haltepunkts.
#   gross: Baustufen 1–5 in Originalgröße (Leitstand)          → Streifen 5 × 64×47
#   klein: Baustufen 1–5 auf ¾ (Werkshof) + 4 Fahrbilder        → Streifen 9 × 48×35 (Fahrbilder: drehende Räder, Stange hebt/senkt sich)
#   halt:  Haltepunkt (halt2.px.js, mit pxl gebaut)             → 40×26
import base64, io
from PIL import Image
import numpy as np
pal=['#0f0f1e','#332f3e','#3a162a','#4b4555','#5d2e24','#665f6c','#8b6033','#95495a','#a67542','#a8b4bc','#be9255','#daac66','#e1e8e9','#e5bf80','#ec7377','#f2dda9']
keys='KgrGbcoPmAvwyWpE'
C={k:tuple(int(h[i:i+2],16) for i in (1,3,5)) for h,k in zip(pal,keys)}; R={v:k for k,v in C.items()}
blank={'P':'G','r':'g','b':'g','p':'c','E':'A','W':'A','w':'c','v':'c','m':'G','o':'G','y':'A'}
# v168: realistischer Aufbau – 1 Kessel mit Rahmen auf Holzböcken, 2 ganzer Korpus (Führerhaus, Schornstein), 3 Räder,
#       4 Verzierungen und Lackierung (Dome, Laterne, Farben), 5 fertig (Dampf). Stufen 1–3 sind blankes Eisen.
SH={1:{'kessel'},2:{'kessel','haus','schlot'},3:{'kessel','haus','schlot','raeder'},4:{'kessel','haus','schlot','raeder','dome','lampe'},5:{'kessel','haus','schlot','raeder','dome','lampe'}}   # Dampf wird animiert (rauch) statt fest gemalt
# v168: Gold kommt schrittweise auf das graue Eisen, Rot und Creme erst in der letzten Stufe
ROT={'P','r','p','E','b'}
GOLD={2:{'kessel'},3:{'kessel','haus','schlot'},4:{'kessel','haus','schlot','raeder','dome','lampe'}}
def bock(o, x, y0, h, w):   # Holzbock unter dem Rahmen, solange die Räder fehlen
    B={'m':(0xa6,0x75,0x42),'W':(0xe5,0xbf,0x80),'b':(0x5d,0x2e,0x24),'o':(0x8b,0x60,0x33)}
    def p(xx,yy,k): o[yy,xx,:3]=B[k]; o[yy,xx,3]=255
    for i in range(w): p(x+i,y0,'m'); p(x+i,y0+h-1,'m')
    p(x,y0,'W'); p(x+1,y0,'W')
    for j in range(1,h-1):
        l=x+1+(j*(w-3))//(2*(h-2)) if False else x+1; r=x+w-2
        p(l,y0+j,'b'); p(r,y0+j,'b'); p(l+1 if (j%2) else r-1, y0+j, 'o')
def stufen(L, reg, boecke):
    H,W=L.shape[:2]; out=[]
    for s in range(1,6):
        o=np.zeros_like(L)
        for y in range(H):
            for x in range(W):
                if not L[y,x,3]: continue
                r=reg(x,y)
                if r not in SH[s]: continue
                col=tuple(L[y,x,:3]); k=R.get(col)
                if s < 5 and k in blank:
                    if k in ROT or r not in GOLD.get(s, set()): col=C[blank[k]]   # Rot/Creme erst ganz am Ende, Gold schrittweise
                o[y,x,:3]=col; o[y,x,3]=255
        if s<3:
            for (bx,by,bh,bw,ab) in boecke:
                if ab<=s: bock(o,bx,by,bh,bw)
        out.append(o)
    return out
def reg_gross(x,y):
    if y<=6 or (y==7 and x<42): return 'dampf'
    if 42<=x<=49 and y<=22: return 'schlot'
    if 51<=x<=57 and 14<=y<=22: return 'lampe'
    if 25<=x<=41 and 11<=y<=22: return 'dome'
    if y>=37 or (y==36 and x>=43): return 'raeder'
    if x<=21 or (x<=23 and y<=18): return 'haus'
    return 'kessel'
def reg_klein(x,y):
    if y<=5 and x>=16: return 'dampf'
    if x>=39 and 10<=y<=17: return 'lampe'
    if 31<=x<=38 and y<=17: return 'schlot'
    if 19<=x<=31 and 6<=y<=13: return 'dome'
    if y>=28 or (y==27 and x>=32): return 'raeder'
    if x<=17: return 'haus'
    return 'kessel'
OBEN_G, OBEN_K = 10, 5   # v168: Luft über dem Schornstein für die animierte Rauchfahne
G=np.array(Image.open('vorlage.png').convert('RGBA')); K=np.array(Image.open('lok_klein.png').convert('RGBA'))
G=np.vstack([np.zeros((OBEN_G,G.shape[1],4),np.uint8),G]); K=np.vstack([np.zeros((OBEN_K,K.shape[1],4),np.uint8),K])
_rg,_rk=reg_gross,reg_klein; reg_gross=lambda x,y:_rg(x,y-OBEN_G); reg_klein=lambda x,y:_rk(x,y-OBEN_K)
gs=stufen(G,reg_gross,[(25,37+OBEN_G,9,6,1),(35,37+OBEN_G,9,6,1),(9,37+OBEN_G,9,6,2)]); ks=stufen(K,reg_klein,[(18,28+OBEN_K,7,5,1),(26,28+OBEN_K,7,5,1),(7,28+OBEN_K,7,5,2)])
# Fahrbilder der kleinen Lok: Räder (Nabe) und Kuppelstange in vier Lagen
WA=['.rpppr.','rPgggPr','pgKoKgp','pgwywgp','pgKoKgp','rPgggPr','.rpppr.']
WB=['.rpppr.','rPgggPr','pgoKogp','pgKyKgp','pgoKogp','rPgggPr','.rpppr.']
fahr=[]
for f in range(4):
    a=ks[4].copy()
    for x0 in (8,16,24):
        W_=WA if f%2==0 else WB
        for j,row in enumerate(W_):
            for i,k in enumerate(row):
                if k!='.': a[28+OBEN_K+j,x0+i,:3]=C[k]; a[28+OBEN_K+j,x0+i,3]=255
    ry=31+OBEN_K+[0,-1,0,1][f]
    for x in range(11,31):
        if (x-8)%8==3: continue
        a[ry,x,:3]=C['o']; a[ry,x,3]=255
        if (x-8)%8 in (2,4): a[ry-1,x,:3]=C['v']; a[ry-1,x,3]=255
    for x0 in (8,16,24): a[ry,x0+3,:3]=C['y']
    fahr.append(a)
# v168: fertige Lok fährt (Leitstand, Panel am Haltepunkt): 12 Bilder je Radumdrehung – drehende Speichenräder, Kuppelstange an den
#       Kurbelzapfen, Treibstange zum gleitenden Kreuzkopf, Dampfstöße im Takt, die als Fahne nach hinten wegziehen. Schwellen laufen per CSS mit.
import math
def fahrt(base, WX, CY, R, kr, kx, xa, xb, sp, smoke, n=12):
    H,W=base.shape[:2]; out=[]
    def put(a,x,y,k):
        if 0<=x<W and 0<=y<H: a[y,x,:3]=C[k]; a[y,x,3]=255
    for f in range(n):
        a=base.copy(); th=2*math.pi*f/n
        for y in range(CY-int(R),CY+int(R)+1):
            for x in range(xa,xb):
                if a[y,x,3]: a[y,x,:3]=C['K']
        pins=[]
        for cx in WX:
            for y in range(CY-int(R)-1,CY+int(R)+2):
                for x in range(int(cx-R-1),int(cx+R+2)):
                    dx=x-cx+.5; dy=y-CY; d=math.hypot(dx,dy)
                    if d>R: continue
                    if d>R-1.1: put(a,x,y,'p' if dy<0 and dx<1 else 'P')
                    elif d>R-1.9: put(a,x,y,'r')
                    else:
                        ang=math.atan2(dy,dx); q=min(abs(((ang-th-k*2*math.pi/sp)+math.pi)%(2*math.pi)-math.pi) for k in range(sp))
                        put(a,x,y,'m' if q<.34*6/sp else 'K')
            put(a,int(cx),CY,'W'); pins.append((cx-.5+kr*math.cos(th),CY+kr*math.sin(th)))
        y0=round(pins[0][1]); x0=round(pins[0][0]); x1=round(pins[-1][0])
        for x in range(x0,x1+1): put(a,x,y0,'w'); put(a,x,y0+1,'o')
        for px,py in pins: put(a,round(px),round(py),'y')
        kxx=kx+round(kr*math.cos(th)); ky=CY-1; tx,ty=pins[-1]; st=int(abs(kxx-tx))+1
        for i2 in range(st+1):
            q=i2/st; put(a,round(tx+(kxx-tx)*q),round(ty+(ky-ty)*q),'v')
        put(a,kxx,ky,'W'); put(a,kxx+1,ky,'W')
        sx,sy,dxm,up,r0,r1=smoke
        for k in range(6):
            p=(f/n + k/6)%1
            cx=sx-dxm*p**1.15; cy=sy-up*min(1,p*2.5)**.6+1.5*p; r=r0+(r1-r0)*p**.7
            if p>.75: r*=1-(p-.75)/.32
            for y in range(max(0,int(cy-r-1)),min(H,int(cy+r+2))):
                for x in range(max(0,int(cx-r-1)),min(W,int(cx+r+2))):
                    d=math.hypot(x+.5-cx,y+.5-cy)
                    if d>r or base[y,x,3]: continue
                    hl=math.hypot(x+.5-cx+.35*r,y+.5-cy+.45*r)<.75*r
                    a[y,x,:3]=C['y'] if hl else (C['A'] if d<r-.6 or p<.3 else C['c']); a[y,x,3]=255
        out.append(a)
    return out
def strip(frames):
    h=frames[0].shape[0]; w=frames[0].shape[1]; s=np.zeros((h,w*len(frames),4),np.uint8)
    for i,f in enumerate(frames): s[:,i*w:(i+1)*w]=f
    return Image.fromarray(s)
def url(im): b=io.BytesIO(); im.save(b,'PNG',optimize=True); return 'data:image/png;base64,'+base64.b64encode(b.getvalue()).decode()
rg=fahrt(gs[4],[15.5,25.5,35.5],41+OBEN_G,4.4,2.3,46,10,41,6,(45.5,OBEN_G+11,38,8,1.5,4.8))
rk=fahrt(ks[4],[11,19,27],31+OBEN_K,3.5,1.7,34,7,31,4,(34.5,OBEN_K+4.5,28,4.5,1.1,3.5))
gross=strip(gs+rg); klein=strip(ks+fahr+rk); halt=Image.open('outb/sprites/halt2.png').convert('RGBA')
gross.save('lok_gross_streifen.png'); klein.save('lok_klein_streifen.png')
js=("// v168: Klassen-Lok (Vorlage: Michael) und Haltepunkt – erzeugt mit tools/lok/mk_lok.py, nicht von Hand ändern\n"
    "window.LOKBILD = { gross: { url: '%s', w: 64, h: 53, n: 5, fahrt: 12 }, klein: { url: '%s', w: 48, h: 40, n: 5, fahr: 4, fahrt: 12 }, halt: { url: '%s', w: 40, h: 26 } };\n") % (url(gross), url(klein), url(halt))
open('/home/claude/af/game3/js/lok.js','w').write(js); print(len(js))
