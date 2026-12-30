# black and white pictures of the same thing -> one with an alpha; all of them into one sheet (8 across), 112 px each, webp
import json, sys, numpy as np
from PIL import Image
L=json.load(open('list.json')); S=112; N=8
rows=-(-len(L)//N); sheet=Image.new('RGBA',(S*N,S*rows)); order=[]
for k,e in enumerate(L):
    b=np.asarray(Image.open(f"{e['i']:02d}_b.png").convert('RGB')).astype(float); w=np.asarray(Image.open(f"{e['i']:02d}_w.png").convert('RGB')).astype(float)
    a=np.clip(1-(w-b).mean(2)/255,0,1); a[a<0.02]=0; a[230:,276:]=0  # (the player's own hand)
    c=np.where(a[...,None]>0.01,b/np.maximum(a[...,None],0.01),0).clip(0,255)
    im=Image.fromarray(np.dstack([c,a*255]).round().astype('uint8'),'RGBA')
    im=im.resize((S,S),Image.LANCZOS); sheet.paste(im,((k%N)*S,(k//N)*S)); order.append(e['key'])
sheet.save('faces.png'); sheet.save('faces.webp',quality=82,method=6)
bg=Image.new('RGBA',sheet.size,(230,219,194,255)); bg.alpha_composite(sheet); bg.convert('RGB').save('look.jpg',quality=90)
json.dump(order,open('order.json','w')); import os; print(len(order),sheet.size,os.path.getsize('faces.webp'))
