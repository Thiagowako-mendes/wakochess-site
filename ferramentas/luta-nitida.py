"""Guerreiros mais nítidos: refaz o desenho de uma luta do tabuleiro a partir do vídeo ORIGINAL do Kling, com uma rede que recupera detalhe
(Real-ESRGAN general-x4v3, licença BSD). O recorte (transparência), o tempo e os efeitos de luz do clipe aprovado continuam os mesmos.
Uso: python3 ferramentas/luta-nitida.py <rede.onnx> <clipe do jogo.mp4> <saida.mp4> <original.mp4> [outro original.mp4...]
Com mais de um original, usa o que bate melhor com o clipe; se nenhum bater, melhora o próprio clipe. Sai em 1600x1800 (cor em cima, transparência embaixo). Precisa de openvino, opencv-python, numpy e ffmpeg.
A rede vem do pacote npm webgpu-video-upscaler (models/general-x4v3.fp32.onnx)."""
import sys, subprocess, os, cv2, numpy as np, openvino as ov
rede, clipe, sai, *origs = sys.argv[1:]; CRF = os.environ.get('CRF', '23'); W, H, LW, LH = 1600, 900, 1280, 720
co = ov.Core(); m = co.read_model(rede); net = co.compile_model(m, 'CPU', {'INFERENCE_NUM_THREADS': int(os.environ.get('FIOS', 4))})
G = lambda x, s: cv2.GaussianBlur(x, (0, 0), s)
st = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def le(p):
    c = cv2.VideoCapture(p); L = []
    while True:
        r, x = c.read()
        if not r: return L
        L.append(x)
cinza = lambda x: cv2.cvtColor(x, cv2.COLOR_BGR2GRAY).astype(np.float32)
alfa = lambda x: np.clip((x[LH:].mean(2) / 255 - .03) / .94, 0, 1)
clip = le(clipe); n = len(clip); q0 = min(8, n - 1); C0 = cinza(clip[q0][:LH]); m0 = (cv2.erode((alfa(clip[q0]) > .97).astype(np.uint8), np.ones((5, 5), np.uint8))).astype(np.uint8)
melhor = None
for p in origs: # encaixe: posição e tamanho (o recorte foi feito com o original um pouco esticado) e o quadro de partida
    L = le(p); e0 = None
    for d in (0, -1, 1, -2, 2):
        if not 0 <= q0 + d < len(L): continue
        g = cinza(cv2.resize(L[q0 + d], (LW, LH), interpolation=cv2.INTER_AREA)); M = np.float32([[1, 0, 0], [0, 1, 0]])
        try: _, M = cv2.findTransformECC(C0, g, M, cv2.MOTION_AFFINE, (3, 60, 1e-5), m0, 5)
        except cv2.error: continue
        e = float((np.abs(cv2.warpAffine(g, M, (LW, LH), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) - C0) * m0).sum() / m0.sum())
        if e0 is None or e < e0[0]: e0 = (e, M, d)
        if d == 0 and e < 3: break
    if e0 and (melhor is None or e0[0] < melhor[0]): melhor = (*e0, L, p)
if melhor is None or melhor[0] > 9: # clipe muito retocado depois do original (Selva): recupera o detalhe do próprio clipe
    print('SEM ENCAIXE', clipe, melhor and melhor[0]); L = []
    for x in clip:
        w = (alfa(x) > .5).astype(np.float32); c = x[:LH].astype(np.float32); g = G(w, 6)[..., None]; L.append(np.where(w[..., None] > 0, c, G(c * w[..., None], 6) / np.maximum(g, 1e-3)).clip(0, 255).astype(np.uint8))
    melhor = (0, np.float32([[1, 0, 0], [0, 1, 0]]), 0, L, clipe)
erro, M, d, L, p = melhor; hs, ws = L[0].shape[:2]; fx, fy = LW / ws, LH / hs
if ws > 1600: L = [cv2.resize(x, (1600, round(1600 * hs / ws)), interpolation=cv2.INTER_AREA) for x in L]; hs, ws = L[0].shape[:2]; fx, fy = LW / ws, LH / hs
# clipe (1280) -> original: A leva um ponto da saída ao ponto do original
S = np.diag([LW / W, LH / H, 1.]); A = np.diag([1 / fx, 1 / fy, 1.]) @ np.vstack([M, [0, 0, 1]]) @ S
tmp = sai + '.tmp.mp4'
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', '%dx%d' % (W, 2 * H), '-r', '24', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', CRF, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', tmp], stdin=subprocess.PIPE)
usa = []
for j, x in enumerate(clip):
    a0 = alfa(x); c0 = x[:LH].astype(np.float32); ch0 = cv2.erode((a0 > .97).astype(np.uint8), np.ones((3, 3), np.uint8)); B = None
    C = cv2.resize(c0, (W, H), interpolation=cv2.INTER_CUBIC); a = cv2.resize(a0, (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1); Y = C
    if ch0.sum() > 400:
        cz = cinza(x[:LH])
        for dd in (d, d - 1, d + 1): # clipe que teve passo ou pausa refeitos: segue o original quadro a quadro
            i = min(len(L) - 1, max(0, j + dd)); b = cv2.warpAffine(L[i], (A @ np.linalg.inv(S))[:2], (LW, LH), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); e = float((np.abs(cinza(b) - cz) * ch0).sum() / ch0.sum())
            if B is None or e < B[0] * .8: B = (e, b, i, dd)
            if dd == d and e < 5: break
        e, b, i, d = B
        igual = 1 - st(G(np.abs(b.astype(np.float32) - c0).mean(2), 2), 9, 20); k0 = G(ch0.astype(np.float32), 1) * igual; usa.append(float((k0 * ch0).sum() / ch0.sum()))
        ys, xs = np.where(k0 > .05)
        if len(xs):
            P = (A @ np.linalg.inv(S)) @ np.array([[xs.min(), xs.max()], [ys.min(), ys.max()], [1, 1]]); x0, x1 = int(max(0, P[0, 0] - 16)), int(min(ws, P[0, 1] + 17)); y0, y1 = int(max(0, P[1, 0] - 16)), int(min(hs, P[1, 1] + 17))
            x1 = min(ws, x0 + -(-(x1 - x0) // 64) * 64); y1 = min(hs, y0 + -(-(y1 - y0) // 64) * 64); f = L[i][y0:y1, x0:x1]
            N = net(f[None, ..., ::-1].transpose(0, 3, 1, 2).astype(np.float32) / 255)[0][0].transpose(1, 2, 0)[..., ::-1].clip(0, 1) * 255
            r = W / ws; N = cv2.resize(N, (round((x1 - x0) * r), round((y1 - y0) * r)), interpolation=cv2.INTER_AREA); rx, ry = N.shape[1] / (x1 - x0), N.shape[0] / (y1 - y0)
            T = np.array([[rx, 0, (.5 - x0) * rx - .5], [0, ry, (.5 - y0) * ry - .5], [0, 0, 1]]) @ A
            N = cv2.warpAffine(N.astype(np.float32), T[:2], (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
            k = cv2.resize(k0, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]; Y = C * (1 - k) + N * k
    # a cor de dentro escorre um pouco para fora: sem franja clara ou azulada na borda do guerreiro
    w = (a * (a > .5)).astype(np.float32); g = G(w, 4); q = np.clip(g * 4, 0, 1)[..., None]; fora = (G(Y * w[..., None], 4) / np.maximum(g, 1e-3)[..., None]).clip(0, 255) * q + Y * (1 - q); b = st(a, .01, .05)[..., None] # brilho solto, longe do corpo, fica com a cor dele
    Y = Y * b + fora * (1 - b); ab = cv2.resize(x[LH:], (W, H), interpolation=cv2.INTER_CUBIC)
    enc.stdin.write(np.vstack([Y.clip(0, 255).astype(np.uint8), ab]).tobytes())
enc.stdin.close(); enc.wait(); os.replace(tmp, sai)
print(os.path.basename(clipe), os.path.basename(p), 'quadros', len(L), n, 'encaixe %.1f' % erro, 'aproveitado %.0f%%' % (100 * np.mean(usa)), os.path.getsize(sai) // 1000, 'KB', flush=True)
