import numpy as np, cv2, json, sys, os
from PIL import Image
from scipy import ndimage as ndi
U='/mnt/user-data/uploads/'
S={'player':'1466460','tiles':'1466461','enemies':'1466462','boss':'1466466','hud':'1466467','vfx':'1466471'}
CFG={'player':dict(thr=30,dil=9,split=None,gap=40,drop_shadow=True),
     'enemies':dict(thr=30,dil=9,split=1300,gap=40,drop_shadow=True),
     'boss':dict(thr=30,dil=9,split=1300,gap=40,drop_shadow=True),
     'vfx':dict(thr=26,dil=7,split=1300,gap=40,drop_shadow=False),
     'hud':dict(thr=26,dil=5,split=None,gap=40,drop_shadow=False),
     'tiles':dict(thr=14,dil=3,split=None,gap=40,drop_shadow=False)}
def run(name):
    c=CFG[name]
    a=np.array(Image.open(U+S[name]+'.jpg').convert('RGB')).astype(np.int32)
    bg=np.median(np.concatenate([a[:8].reshape(-1,3),a[-8:].reshape(-1,3)]),axis=0)
    d=np.abs(a-bg).max(axis=2)
    m=(d>c['thr']).astype(np.uint8)
    md=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(c['dil'],c['dil'])))
    lab,n=ndi.label(md)
    items=[]
    for i,sl in enumerate(ndi.find_objects(lab),1):
        ys,xs=sl
        reg=(lab[sl]==i)
        dd=d[sl]*reg
        area=int(((dd>c['thr'])).sum())
        if area<250: continue
        p95=np.percentile(dd[reg&(dd>c['thr'])],95)
        h=ys.stop-ys.start
        if c['drop_shadow'] and p95<62 and h<52: continue
        items.append(dict(i=i,x0=xs.start,y0=ys.start,x1=xs.stop,y1=ys.stop))
    # rows
    for it in items: it['cy']=(it['y0']+it['y1'])/2; it['cx']=(it['x0']+it['x1'])/2
    return a,bg,d,lab,items
def group(items,c):
    # cluster rows by bottom y
    its=sorted(items,key=lambda t:t['y1'])
    rows=[];
    for it in its:
        if rows and abs(it['y1']-np.mean([r['y1'] for r in rows[-1]]))<c['gap']: rows[-1].append(it)
        else: rows.append([it])
    out=[]
    for r in rows:
        if c['split']:
            L=sorted([t for t in r if t['cx']<c['split']],key=lambda t:t['x0'])
            R=sorted([t for t in r if t['cx']>=c['split']],key=lambda t:t['x0'])
            out.append(('L',L)); out.append(('R',R))
        else: out.append(('A',sorted(r,key=lambda t:t['x0'])))
    return [o for o in out if o[1]]
if __name__=='__main__':
    for name in sys.argv[1:]:
        a,bg,d,lab,items=run(name)
        g=group(items,CFG[name])
        print(name,len(items))
        for k,(s,r) in enumerate(g): print(' row',k,s,len(r),'y',int(np.mean([t['y1'] for t in r])))
