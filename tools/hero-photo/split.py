from PIL import Image; import numpy as np, cv2
m=np.array(Image.open('mask.png').convert('L')).astype(np.float32)/255; im=np.array(Image.open('src.jpg').convert('RGB')).astype(np.int32)
r,g,b=im[...,0],im[...,1],im[...,2]
H,W=m.shape; Y,X=np.mgrid[0:H,0:W]
# outer rim of the tube (ellipse)
cx,cy,ax,ay=731,666,164,143
inE=((X-cx)/ax)**2+((Y-cy)/ay)**2<1
hand=((g<64)&(r-g>32))|((b-r>60)&(g<70))
hand=cv2.morphologyEx(hand.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
hand=cv2.morphologyEx(hand,cv2.MORPH_CLOSE,np.ones((7,7),np.uint8)).astype(bool)
keep=np.where(inE,hand,True)&(Y>680)
p=m*keep
op=cv2.morphologyEx((p>0.5).astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
band=(Y>740)&(Y<835)
p=np.where(band,p*op,p)
bw=(p>0.5).astype(np.uint8); n,lab,st,_=cv2.connectedComponentsWithStats(bw)
big=[i for i in range(1,n) if st[i,4]>800]
cm=np.isin(lab,big).astype(np.uint8); cm=cv2.dilate(cm,np.ones((5,5),np.uint8))
p=p*cm
pb=cv2.GaussianBlur(p,(5,5),0); p=np.where(inE,pb,p)
np.save('person_mask.npy',p)
a=p[...,None]; prev=(im*a+np.array([0,255,0])*(1-a)).astype(np.uint8)
Image.fromarray(prev).crop((560,500,920,880)).resize((720,760)).save('prev_hands.jpg')
Image.fromarray(prev).resize((450,600)).save('prev_full.jpg')
