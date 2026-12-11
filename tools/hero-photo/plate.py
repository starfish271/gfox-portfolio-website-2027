from PIL import Image; import numpy as np, cv2, json
im=np.array(Image.open('src.jpg').convert('RGB')).astype(np.float32)
H,W=im.shape[:2]
p=np.load('person_mask.npy')
lum=im@np.array([.3,.6,.1],np.float32)
# --- hole opening: dark region connected to the centre
dark=(lum<38).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(dark)
k=lab[630,725]; hole=(lab==k).astype(np.uint8)
hole=cv2.morphologyEx(hole,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
ys,xs=np.where(hole>0); hx,hy=xs.mean(),ys.mean(); print('hole',xs.min(),xs.max(),ys.min(),ys.max(),hx,hy, hole.sum())
holeA=cv2.GaussianBlur(cv2.dilate(hole,np.ones((5,5),np.uint8)).astype(np.float32),(7,7),0)
# --- clean plate: fill the person along the dome's rings (polar interpolation around the hole)
cx,cy=731.,666.
R=int(np.hypot(max(cx,W-cx),max(cy,H-cy)))+2
A=2880
fill=(cv2.dilate((p>0.04).astype(np.uint8),np.ones((15,15),np.uint8))>0).astype(np.uint8)
flags=cv2.WARP_POLAR_LINEAR+cv2.INTER_LINEAR
pol=cv2.warpPolar(im,(R,A),(cx,cy),R,flags)
pm=cv2.warpPolar(fill.astype(np.float32),(R,A),(cx,cy),R,flags)>0.01
ang=np.arange(A)
for c in range(R):
    bad=pm[:,c]
    if not bad.any() or bad.all(): continue
    good=~bad; ga=ang[good]
    for ch in range(3):
        v=pol[good,c,ch]
        pol[bad,c,ch]=np.interp(ang[bad],np.concatenate([ga-A,ga,ga+A]),np.concatenate([v,v,v]))
back=cv2.warpPolar(pol,(W,H),(cx,cy),R,flags+cv2.WARP_INVERSE_MAP)
# a touch of grain so the fill doesn't look airbrushed
rng=np.random.default_rng(1); back=back+rng.normal(0,2.2,back.shape)
fa=cv2.GaussianBlur(fill.astype(np.float32),(21,21),0)[...,None]
plate=im*(1-fa)+back*fa
plateA=np.clip(1-holeA,0,1)
out=np.dstack([np.clip(plate,0,255),plateA*255]).astype(np.uint8)
Image.fromarray(out,'RGBA').save('plate.png')
per=np.dstack([im,np.clip(p,0,1)*255]).astype(np.uint8)
Image.fromarray(per,'RGBA').save('person.png')
prev=np.clip(plate,0,255).astype(np.uint8); prev[hole>0]=[0,255,0]
Image.fromarray(prev).resize((600,800)).save('prev_plate.jpg')
json.dump({'w':W,'h':H,'hole':[float(hx)/W,float(hy)/H,float(xs.max()-xs.min())/2/W,float(ys.max()-ys.min())/2/H]},open('meta.json','w'))
print(open('meta.json').read())
