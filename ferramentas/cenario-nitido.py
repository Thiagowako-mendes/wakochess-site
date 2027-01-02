"""Camada nítida do cenário: a pintura original, em alta resolução, alinhada ao vídeo de fundo (loop.mp4).
Fica opaca onde o vídeo está parado (casas, moldura, colunas, piso) e transparente onde ele se mexe (fogo, bichos).
Uso: python3 ferramentas/cenario-nitido.py <pintura original> jogar/boards/<cenario> [loop=<video>] [cor=10] [furo=0] [bichos=<mascara>]     (precisa de opencv-python e numpy)
loop: vídeo guardado fora da pasta (Selva, que é protegida). cor: quanto a cor da pintura pode mudar para igualar a do vídeo.
bichos: máscara (branco = bicho) de tudo o que os bichos ocupam durante o vídeo, quando a pintura original não os tem nesse lugar."""
import sys, cv2, numpy as np
orig, pasta = sys.argv[1:3]; S = 1.5; op = dict(x.split('=', 1) for x in sys.argv[3:]); LIM = float(op.get('cor', 10))
o = cv2.imread(orig); b = cv2.imread(pasta + '/bg.jpg'); H, W = b.shape[:2]; k = o.shape[1] / W
ga = cv2.cvtColor(b, 6); go = cv2.resize(cv2.cvtColor(o, 6), None, fx=1 / k, fy=1 / k, interpolation=3)
s = cv2.ORB_create(8000); ka, da = s.detectAndCompute(ga, None); ko, do = s.detectAndCompute(go, None)
m = sorted(cv2.BFMatcher(cv2.NORM_HAMMING, True).match(da, do), key=lambda x: x.distance)[:1500]
M, ok = cv2.findHomography(np.float32([ko[x.trainIdx].pt for x in m]), np.float32([ka[x.queryIdx].pt for x in m]), cv2.RANSAC, 1.5)
print('pontos que batem: %.0f%%' % (100 * ok.mean()))
w, h = int(W * S), int(H * S); T = np.diag([S, S, 1.]) @ M @ np.diag([1 / k, 1 / k, 1.])
hi = cv2.warpPerspective(o, T, (w, h), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
dentro = cv2.warpPerspective(np.full(o.shape[:2], 255, np.uint8), T, (w, h))
# quanto cada ponto muda ao longo do vídeo, e a média dele (para igualar a cor)
v = cv2.VideoCapture(op.get('loop', pasta + '/loop.mp4')); mi = ma = None; soma = 0; n = 0
while True:
    r, f = v.read()
    if not r: break
    f = cv2.resize(f, (W, H)); g = cv2.GaussianBlur(f, (0, 0), 2.5).astype(np.float32)
    mi = g if mi is None else np.minimum(mi, g); ma = g if ma is None else np.maximum(ma, g); soma = soma + f.astype(np.float32); n += 1
muda = (ma - mi).max(2); med = soma / n
mov = (muda > 26).astype(np.uint8); mov = cv2.morphologyEx(mov, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); mov = cv2.morphologyEx(mov, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)); mov = cv2.dilate(mov, cv2.getStructuringElement(2, (19, 19)))
n_, r_, st, _ = cv2.connectedComponentsWithStats(mov)
for i in range(1, n_): # furo: ilhas menores que isso (reflexo passando nas casas) ficam com a pintura
    if st[i, 4] < float(op.get('furo', 0)): mov[r_ == i] = 0
if 'bichos' in op: mov |= (cv2.resize(cv2.imread(op['bichos'], 0), (W, H)) > 40).astype(np.uint8)
a = cv2.GaussianBlur(255 - mov * 255, (0, 0), 5); a = np.clip((a.astype(np.float32) - 128) * 2, 0, 255) # a borda macia fica toda do lado parado
a = np.minimum(cv2.resize(a, (w, h)), cv2.GaussianBlur(cv2.erode(dentro, np.ones((25, 25), np.uint8)), (0, 0), 6))
med = cv2.resize(med, (w, h), interpolation=cv2.INTER_CUBIC); dif = cv2.GaussianBlur(med, (0, 0), 22) - cv2.GaussianBlur(hi, (0, 0), 22)
hi += np.clip(dif, -LIM, LIM) # limite: onde o vídeo errou a pintura (casa a8 do Egito, metade azul), vale a original
out = np.dstack([np.clip(hi, 0, 255), a]).astype(np.uint8); out[a < 2] = 0
cv2.imwrite(pasta + '/nitido.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 82])
