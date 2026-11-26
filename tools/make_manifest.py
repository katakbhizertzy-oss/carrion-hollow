import json, numpy as np
from PIL import Image
raw=json.load(open('manifest_raw.json')); ex=json.load(open('manifest_extra.json'))
def srt(sheet,names):
    fr=raw[sheet]['frames']; ids=[]
    for n in names: ids+=sorted(raw[sheet]['anims'][n],key=lambda i:fr[i][6])
    return ids
def sheet(name,anims):
    r=raw[name]; fr=[f[:6] for f in r['frames']]
    return dict(file=r['file'],frames=fr,anims=anims)
def A(frames,fps,loop=True,**k): d=dict(f=frames,fps=fps,loop=loop); d.update(k); return d
P=lambda n:srt('player',[n])
run=srt('player',['run','run2']); h=P('hurt'); jp=P('jump'); dj=P('djump')
player=sheet('player',{
 'idle':A(P('idle'),7),'run':A(run,18),'rise':A(jp[:2],10,False),'fall':A(jp[2:],8),'wallslide':A(jp[3:],1),
 'djump':A(dj[:3],18,False),'djdust':A(dj[3:],1),'land':A(P('land'),20,False),'dash':A(P('dash'),22,False),
 'atk1':A(P('atk1'),28,False),'atk2':A(P('atk3'),26,False),'atk3':A(P('atk2'),22,False),
 'airatk':A(P('airatk'),24,False),'upatk':A(P('upatk'),24,False),'downatk':A(P('crouch'),20,False),
 'hurt':A(h[:3],12,False),'death':A(h,8,False)})
E=lambda n:srt('enemies',[n])
gs=E('guard_s'); ma=E('mush_atk'); ea=E('elite_atk'); wa=E('wasp_atk')
enemies=sheet('enemies',{
 'crawler_walk':A(E('crawler_walk'),10),'crawler_atk':A(E('crawler_atk'),14,False),'crawler_death':A(gs[6:],8,False),
 'wasp_fly':A(E('wasp_fly'),16),'wasp_atk':A(wa[4:],12,False),'wasp_death':A(wa[5:],6,False),
 'beetle_walk':A(E('beetle_walk'),8),'beetle_run':A(E('beetle_run'),14),
 'mush_idle':A(E('mush_idle'),7),'mush_atk':A(ma[:3],6,False),'mush_death':A(ma[3:],7,False),
 'spear_walk':A(E('spear_walk'),9),'spear_atk':A(E('spear_atk'),12,False),
 'elite_walk':A(E('elite_walk'),8),'elite_atk':A(ea[:3],9,False),'elite_death':A(ea[3:],6,False)})
B=lambda n:srt('boss',[n])
bd=B('death')
boss=sheet('boss',{'idle':A(B('idle'),7),'walk':A(B('walk'),9),'slash':A(B('slash'),10,False),'slam':A(B('slam'),9,False),
 'sweep':A(B('sweep'),9,False),'dashatk':A(B('dashatk'),10,False),'roar':A(B('roar'),8),'hurt':A(B('hurt'),9,False),'death':A(bd[1:],5,False)})
def named(n):
    r=ex[n]; return dict(file=r['file'],names=r['frames'])
tiles=named('tiles'); hud=named('hud')
vf=ex['vfx']['frames']; groups={}
for k,v in vf.items():
    g=k.rstrip('0123456789'); groups.setdefault(g,[]).append((int(k[len(g):]),v))
vfx_frames=[];vanims={}
for g,l in groups.items():
    l.sort(); ids=[]
    for _,v in l: vfx_frames.append([v[0],v[1],v[2],v[3],v[2]/2,v[3]/2]); ids.append(len(vfx_frames)-1)
    vanims[g]=A(ids,16,False)
vfx=dict(file=ex['vfx']['file'],frames=vfx_frames,anims=vanims)
# boss bar interior
bx,by,bw,bh=hud['names']['bar']
at=np.array(Image.open('/home/claude/game/assets/hud.webp').convert('RGBA'))[by:by+bh,bx:bx+bw]
lum=at[...,:3].astype(int).mean(axis=2); ok=(at[...,3]>200)&(lum<62)
best=(0,0,0,0)
for yy in range(60,bh-60,4):
    row=ok[yy]; run_=0;s=0
    for xx in range(bw):
        if row[xx]:
            if run_==0:s=xx
            run_+=1
            if run_>best[2]: best=(s,yy,run_,0)
        else: run_=0
bs=best; # find vertical extent at mid x
mx=bs[0]+bs[2]//2; col=ok[:,mx]; ys=[y for y in range(bh) if col[y]]
# longest vertical run
r0=r1=0;cur=None
runs=[];st=None
for y in range(bh):
    if col[y] and st is None: st=y
    if (not col[y]) and st is not None: runs.append((y-st,st)); st=None
if st is not None: runs.append((bh-st,st))
vh,vy=max(runs)
hud['names']['barFill']=[bs[0],vy,bs[2],vh]; print('barFill',hud['names']['barFill'])
man=dict(player=player,enemies=enemies,boss=boss,vfx=vfx,tiles=tiles,hud=hud)
json.dump(man,open('/home/claude/game/assets/manifest.json','w'),separators=(',',':'))
for n in ['player','enemies','boss','vfx']: print(n,{k:len(v['f']) for k,v in man[n]['anims'].items()})
