# Corta a folha de peças de um cenário (2688x1512, brancas em cima, ordem rei dama bispo cavalo torre peão) nas 12 peças do jogo.
# Uso:  python3 ferramentas/pecas-da-folha.py f/Coliseu.png [f/Japao.png ...]
# Folha com fundo pintado: pôr a máscara do recorte ao lado, com o nome Japao_m.png. Depois rodar pecas-coroadas.py.
import sys,numpy as np
from PIL import Image
from scipy import ndimage as nd
K='KQBNRP'
import os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','jogar','boards')+'/'
for arq in sys.argv[1:]:
    d=os.path.splitext(os.path.basename(arq))[0];im=Image.open(arq).convert('RGBA');a=np.asarray(im).copy()
    mp=arq[:-4]+'_m.png'
    if os.path.exists(mp):
        m=np.asarray(Image.open(mp)).astype(float)/255;a[...,3]=(np.clip((m-.08)/.84,0,1)*255).astype('uint8')
    l,n=nd.label(a[...,3]>30);o=nd.find_objects(l);s=nd.sum(np.ones(l.shape),l,range(1,n+1))
    big=[(i+1,o[i]) for i in range(n) if s[i]>6000 and o[i][0].stop-o[i][0].start>100]
    big.sort(key=lambda b:(b[1][0].start>740,b[1][1].start));assert len(big)==12,(d,len(big),[(b[1][1].start,b[1][0].start) for b in big])
    esc=440/max(big[0][1][0].stop-big[0][1][0].start,big[6][1][0].stop-big[6][1][0].start)
    out=B+d.lower();os.makedirs(out,exist_ok=True)
    for i,(k,b) in enumerate(big):
        n=('w' if i<6 else 'b')+K[i%6]
        # a peça e os pedacinhos soltos encostados nela (fumaça), sem os vizinhos
        y0,y1,x0,x1=max(b[0].start-6,0),b[0].stop+6,max(b[1].start-6,0),b[1].stop+6
        c=a[y0:y1,x0:x1].copy();q=nd.binary_dilation(l[y0:y1,x0:x1]==k,iterations=4)
        c[...,3]=np.where(q,c[...,3],0)
        p=Image.fromarray(c);
        # cor premultiplicada na redução, para não puxar o fundo nas bordas
        f=c.astype(np.float32);A=f[...,3:]/255;f[...,:3]*=A
        W,H=max(1,round(p.width*esc)),max(1,round(p.height*esc))
        ch=[np.asarray(Image.fromarray(f[...,j]).resize((W,H),Image.LANCZOS)) for j in range(4)]
        al=np.clip(ch[3],0,255);rgb=np.stack([np.clip(ch[j]/np.maximum(al/255,1e-3),0,255) for j in range(3)],-1)
        r=Image.fromarray(np.dstack([rgb,al]).astype('uint8'),'RGBA');bb=r.getchannel('A').point(lambda v:255*(v>12)).getbbox();r=r.crop(bb)
        r.save(f'{out}/{n}.webp',quality=90,method=6)
    print(d,round(esc,3))
