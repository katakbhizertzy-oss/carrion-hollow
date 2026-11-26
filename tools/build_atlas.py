import numpy as np, json, os
from PIL import Image
from extract import run, CFG
OUT='/home/claude/game/assets'
os.makedirs(OUT,exist_ok=True)
# regions: name -> (x0,y0,x1,y1, expected)
R={
'player':{
 'idle':(0,0,1150,250,6),'run':(1150,0,2576,250,6),'run2':(0,240,1560,460,8),
 'jump':(0,460,780,720,4),'land':(800,520,1200,720,2),'djump':(1200,470,1780,720,4),'dash':(1800,520,2576,720,3),
 'atk1':(0,720,1565,900,6),'atk2':(1565,720,2576,900,4),
 'atk3':(0,900,1320,1080,6),'airatk':(1560,890,2400,1075,3),
 'upatk':(0,1080,700,1255,3),'hurt':(850,1090,2300,1255,7),'crouch':(0,1255,700,1438,3)},
'enemies':{
 'crawler_walk':(0,40,1250,145,7),'crawler_atk':(0,170,1250,270,8),
 'guard_s':(1300,0,2576,150,9),'guard_s_walk':(1300,150,2576,290,6),
 'wasp_fly':(0,280,1250,460,7),'wasp_atk':(1300,300,2576,470,7),
 'beetle_walk':(0,480,1300,640,6),'beetle_run':(1300,480,2576,640,7),
 'mush_idle':(0,650,1300,900,6),'mush_atk':(1300,650,2576,900,6),
 'spear_walk':(0,920,1320,1135,7),'spear_atk':(1320,920,2576,1135,5),
 'elite_walk':(0,1150,1300,1438,6),'elite_atk':(1300,1150,2576,1438,6)},
'boss':{
 'idle':(0,20,1300,260,6),'walk':(0,260,1300,480,6),'slash':(0,480,1300,710,6),'slam':(1300,430,2576,710,5),
 'sweep':(0,730,1300,930,4),'dashatk':(1300,730,2576,930,4),'roar':(0,940,1300,1190,5),'hurt':(1300,940,2576,1190,3),
 'pose':(0,1195,850,1438,3),'death':(850,1195,2576,1438,8)},
}
def atlas(name):
    c=CFG[name]; a,bg,d,lab,items=run(name)
    H,W=d.shape
    ramp=np.clip((d-12)/(40.0-12),0,1)
    rgb=a.copy()
    if name in('enemies','boss','player'): # un-premultiply is unnecessary; keep rgb
        pass
    frames=[]; sel={}
    def sel_region(key,box,exp):
        x0,y0,x1,y1=box
        cs=[t for t in items if x0<=t['cx']<x1 and y0<=t['cy']<y1]
        if name in('player','enemies','boss'):
            mh=62 if key in('jump','djump','airatk','land','dash') else 0
            cs=[t for t in cs if (t['x1']-t['x0'])>=60 and (t['y1']-t['y0'])>=mh]
        cs.sort(key=lambda t:t['x0'])
        if len(cs)!=exp: print('WARN',name,key,len(cs),'expected',exp)
        return cs
    used=[]
    for key,(x0,y0,x1,y1,e) in R.get(name,{}).items():
        for t in sel_region(key,(x0,y0,x1,y1),e): t.setdefault('anims',[]).append(key)
    # pack
    cells=[]
    for t in items:
        if name in R and 'anims' not in t: continue
        pad=3
        x0=max(0,t['x0']-pad);y0=max(0,t['y0']-pad);x1=min(W,t['x1']+pad);y1=min(H,t['y1']+pad)
        reg=(lab[y0:y1,x0:x1]==t['i'])
        reg=np.pad(reg,0)
        al=(ramp[y0:y1,x0:x1]*reg)
        # fill interior holes (light face/eyes)
        solid=(d[y0:y1,x0:x1]>30)&reg
        from scipy import ndimage as ndi
        filled=ndi.binary_fill_holes(solid)
        al=np.maximum(al,filled*1.0)
        if name=='tiles': al=np.ones_like(al)
        if name in('player','enemies','boss') and (t['y1']-t['y0'])>=110:
            sub=a[y0:y1,x0:x1]
            sat=sub.max(axis=2)-sub.min(axis=2)
            lum=sub.mean(axis=2)
            core0=(d[y0:y1,x0:x1]>55)&reg
            yy0,xx0=np.nonzero(core0)
            if len(yy0):
                ayy=yy0.max()
                zone=np.zeros_like(reg); zone[max(0,ayy-4):,:]=True
                kill=zone&(sat<9)&(lum<bg[0]-4)&(lum>bg[0]-70)&reg
                al=np.where(kill,0,al)
        # undo bg blend: for soft pixels keep colour
        tile=np.dstack([a[y0:y1,x0:x1].astype(np.uint8),(al*255).astype(np.uint8)])
        core=(d[y0:y1,x0:x1]>55)&reg
        ys,xs=np.nonzero(core)
        if len(ys)==0: ys,xs=np.nonzero(al>0.5)
        by=ys.max(); lo=ys>by-max(6,int((by-ys.min())*0.08))
        ax=float(xs[lo].mean()); ay=float(by)
        cells.append(dict(t=t,img=tile,ax=ax,ay=ay,w=x1-x0,h=y1-y0))
    # shelf pack, width 2048
    AW=2048;x=y=sh=0
    for cdl in cells:
        if x+cdl['w']>AW: x=0;y+=sh+2;sh=0
        cdl['px']=x;cdl['py']=y;x+=cdl['w']+2;sh=max(sh,cdl['h'])
    AH=y+sh+2
    im=Image.new('RGBA',(AW,AH),(0,0,0,0))
    for cdl in cells: im.paste(Image.fromarray(cdl['img'],'RGBA'),(cdl['px'],cdl['py']))
    im.save(f'{OUT}/{name}.webp',quality=88,alpha_quality=96,method=6)
    fr=[];anims={}
    for k,cdl in enumerate(cells):
        fr.append([cdl['px'],cdl['py'],cdl['w'],cdl['h'],round(cdl['ax'],1),round(cdl['ay'],1),cdl['t']['x0'],cdl['t']['y0']])
        for an in cdl['t'].get('anims',[]): anims.setdefault(an,[]).append(k)
    for an in anims: pass
    return dict(file=f'assets/{name}.webp',w=AW,h=AH,frames=fr,anims=anims)
man={}
for n in ['player','enemies','boss','vfx','hud','tiles']:
    man[n]=atlas(n); print(n,len(man[n]['frames']),man[n]['w'],man[n]['h'],os.path.getsize(f'{OUT}/{n}.webp')//1024,'KB')
json.dump(man,open('/home/claude/work/manifest_raw.json','w'))
