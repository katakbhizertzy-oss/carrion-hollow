import numpy as np, cv2, json, os
from PIL import Image
from scipy import ndimage as ndi
U='/mnt/user-data/uploads/'
OUT='/home/claude/game/assets'
SRC={'tiles':'1466461','vfx':'1466471','hud':'1466467'}
P={
'tiles':dict(dil=9,thr=14,mode='contain',opaque=['g1','g2','g3','g4','stoneA1','stoneA2','stoneA3','stoneB1','stoneB2','stoneB3','strip','ceil1','ceil2','ledge1','ledge2','ledge3','wall1','wall2','wall3','wall4','wall5'],
 pts={'g1':(1050,115),'g2':(1209,115),'g3':(1367,115),'g4':(1523,115),'strip':(269,108),
 'stoneA1':(584,110),'stoneA2':(740,110),'stoneA3':(895,110),'stoneB1':(584,283),'stoneB2':(740,285),'stoneB3':(895,285),
 'ceil1':(1366,284),'ceil2':(1209,284),'ledge1':(2148,283),'ledge2':(2308,283),'ledge3':(2465,283),
 'wall1':(1835,545),'wall2':(1993,545),'wall3':(2148,545),'wall4':(2305,545),'wall5':(2464,545),
 'pillar':(111,895),'pillarB':(271,950),'colTop':(270,750),'colBroken':(430,816),'stump1':(430,1000),'stump2':(588,1000),'stump3':(748,1000),
 'arch':(1077,900),'archL':(1363,895),'archR':(1524,895),'panelCol':(1680,895),
 'cornice1':(1835,826),'cornice2':(1992,826),'cornice3':(2147,826),'block1':(1833,983),'block2':(1989,983),'block3':(2145,995),'rubble':(2386,980),
 'spikeA':(115,1190),'spikeB':(271,1160),'spikeC':(111,1330),'spikeD':(273,1330),'thorn1':(437,1160),'thorn2':(436,1332),'vineT':(604,1245),'vineH1':(762,1245),'vineH2':(902,1215),
 'root1':(1130,1157),'root2':(1132,1329),'mushBig':(1449,1236),'mushSmall':(1684,1155),'bush':(1840,1300),
 'crys1':(2146,1157),'crys2':(2308,1155),'crys3':(2465,1158),'crys4':(2148,1330),'crys5':(2306,1330),'crys6':(2465,1331)}),
'hud':dict(dil=7,thr=26,mode='contain',opaque=[],pts={'joyBase':(320,320),'joyKnob':(770,330),'skSword':(1180,200),'skWing':(1545,200),'skDash':(1180,550),'skSlime':(1545,555),
 'heartFull':(1930,180),'heartHalf':(2160,180),'heartEmpty':(2400,180),'hand':(1170,900),'map':(1980,900),'bag':(2350,900)},
 raws={'bar':(1035,1172,2515,1415)}),
'vfx':dict(dil=7,thr=24,mode='nearest',opaque=[],pts={},
 groups={'slash':[(130,140),(350,150),(620,130),(930,120),(1260,130),(1620,130)],'hit':[(140,370),(370,350),(600,330),(850,320),(1130,330),(1450,330)],
 'dashfx':[(170,500),(350,500),(570,510),(950,520)],'smoke':[(1500,570),(1750,540),(1950,540),(2220,540)],
 'burst1':[(150,810),(400,780),(620,790),(870,800),(1130,830)],'burst2':[(1450,790),(1700,790),(1930,790),(2170,800)],
 'flame':[(130,1040),(340,1040),(550,1040),(740,1040),(920,1040),(1110,1040)],'swirl':[(1450,1030),(1650,1030),(1900,1030),(2200,1030)],
 'expl':[(120,1310),(310,1310),(520,1310),(750,1310),(940,1310),(1140,1310)],'crystal':[(1440,1310),(1650,1310),(1850,1310),(2050,1310),(2250,1310)]})}
man={}
for name,c in P.items():
    a=np.array(Image.open(U+SRC[name]+'.jpg').convert('RGB')).astype(np.int32)
    H,W=a.shape[:2]
    bg=np.median(np.concatenate([a[:8].reshape(-1,3),a[-8:].reshape(-1,3)]),axis=0)
    d=np.abs(a-bg).max(axis=2)
    m=(d>c['thr']).astype(np.uint8)
    md=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(c['dil'],c['dil'])))
    lab,n=ndi.label(md); objs=ndi.find_objects(lab)
    md3=cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)))
    lab3,n3=ndi.label(md3); objs3=ndi.find_objects(lab3)
    cen={}
    for i,sl in enumerate(objs,1):
        cen[i]=((sl[1].start+sl[1].stop)/2,(sl[0].start+sl[0].stop)/2,sl)
    items=[] # (name, [labels], kind)
    if c['mode']=='contain':
        for k,(px,py) in c['pts'].items():
            if k in c['opaque']:
                l3=lab3[py,px]
                if True:
                    cands=[(i+1,(o[0].stop-o[0].start)*(o[1].stop-o[1].start)) for i,o in enumerate(objs3) if o[1].start<=px<o[1].stop and o[0].start<=py<o[0].stop]
                    l3=max(cands,key=lambda t:t[1])[0]
                sl=objs3[l3-1]
                items.append((k,[('o',l3)],'o')); cen[('o',l3)]=(0,0,sl); continue
            l=lab[py,px]
            if l==0:
                best=min(cen,key=lambda i:(cen[i][0]-px)**2+(cen[i][1]-py)**2); l=best
            items.append((k,[l],'a'))
    else:
        al=[(g,j,p) for g,ps in c['groups'].items() for j,p in enumerate(ps)]
        asg={}
        for i,(cx,cy,sl) in cen.items():
            area=(m[sl]>0).sum()
            if area<60: continue
            g,j,p=min(al,key=lambda t:(t[2][0]-cx)**2+(3*(t[2][1]-cy))**2)
            if abs(p[0]-cx)>300 or abs(p[1]-cy)>220: continue
            asg.setdefault((g,j),[]).append(i)
        for (g,j),ls in sorted(asg.items()): items.append((f'{g}{j}',ls,'a'))
    cells=[]
    for k,ls,_ in items:
        x0=min(cen[l][2][1].start for l in ls);x1=max(cen[l][2][1].stop for l in ls)
        y0=min(cen[l][2][0].start for l in ls);y1=max(cen[l][2][0].stop for l in ls)
        pad=2 if k not in c['opaque'] else 0
        x0=max(0,x0-pad);y0=max(0,y0-pad);x1=min(W,x1+pad);y1=min(H,y1+pad)
        reg=np.isin(lab3[y0:y1,x0:x1],[l[1] for l in ls]) if k in c['opaque'] else np.isin(lab[y0:y1,x0:x1],ls)
        if name=='vfx': ramp=np.clip((d[y0:y1,x0:x1]-20)/45.0,0,1)
        else: ramp=np.clip((d[y0:y1,x0:x1]-10)/30.0,0,1)
        alpha=ramp*reg
        solid=((d[y0:y1,x0:x1]>26)&reg)
        if name!='vfx': alpha=np.maximum(alpha,ndi.binary_fill_holes(solid)*1.0)
        if k in c['opaque']: alpha=np.ones_like(alpha)
        img=np.dstack([a[y0:y1,x0:x1].astype(np.uint8),(alpha*255).astype(np.uint8)])
        cells.append((k,img))
    for k,(x0,y0,x1,y1) in c.get('raws',{}).items():
        dd=d[y0:y1,x0:x1]; alpha=np.clip((dd-10)/30.0,0,1); alpha=np.maximum(alpha,ndi.binary_fill_holes(dd>26)*1.0)
        cells.append((k,np.dstack([a[y0:y1,x0:x1].astype(np.uint8),(alpha*255).astype(np.uint8)])))
    AW=2048;x=y=sh=0;pos=[]
    for k,img in cells:
        h,w=img.shape[:2]
        if x+w>AW: x=0;y+=sh+2;sh=0
        pos.append((x,y));x+=w+2;sh=max(sh,h)
    AH=y+sh+2
    atl=Image.new('RGBA',(AW,AH),(0,0,0,0))
    fr={}
    for (k,img),(px,py) in zip(cells,pos):
        atl.paste(Image.fromarray(img,'RGBA'),(px,py)); fr[k]=[px,py,img.shape[1],img.shape[0]]
    atl.save(f'{OUT}/{name}.webp',quality=88,alpha_quality=96,method=6)
    man[name]=dict(file=f'assets/{name}.webp',w=AW,h=AH,frames=fr)
    print(name,len(fr),AW,AH,os.path.getsize(f'{OUT}/{name}.webp')//1024,'KB')
json.dump(man,open('manifest_extra.json','w'))
