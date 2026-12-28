# Faz a versão "coroada" das peças (peão que foi promovido): só os detalhes ficam dourados.
# Pretas: o que tem cor diferente do corpo (o roxo, por exemplo). Brancas: as partes mais amareladas.
# Em peça de uma cor só, o ouro entra nos entalhes (brancas) ou nas quinas que brilham (pretas).
# Rodar na raiz do site ao criar ou trocar peças de um cenário:  python3 ferramentas/pecas-coroadas.py [cenario ...]
# Saída: jogar/boards/<cenario>/coroadas/<peça>.webp   (precisa de Pillow e numpy)
import os, sys
import numpy as np
from PIL import Image, ImageFilter

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jogar', 'boards')


def rampa(s, lo, hi):
    m = np.clip((s - lo) / (hi - lo), 0, 1)
    return m * m * (3 - 2 * m)


def coroada(im, preta):
    a = np.asarray(im).astype(float)
    A = a[..., 3] > 40
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    L = .3 * R + .59 * G + .11 * B

    def borra(x, r):
        return np.asarray(Image.fromarray(np.clip(x, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(im.height * r))).astype(float)

    # distância da cor de base da peça
    u, v = R - B, (R + B) / 2 - G
    mu, mv = np.median(u[A]), np.median(v[A])
    cor = np.hypot(u - mu, 1.6 * (v - mv)) if preta else np.maximum(0, u - mu)
    cor = borra(np.where(A, cor, 0), 1 / 400)
    p80, p92, p93 = np.percentile(cor[A], [80, 92, 93])
    lo = max(p80, 29 if not preta and mu < 0 else 12)  # brancas azuladas (Água, Gelo): só o que é bem amarelo, senão mancha
    m = rampa(cor, lo, max(p93, lo + 14))
    # peça de uma cor só: entalhes ou quinas
    fraco = np.clip((34 - p92) / 16, 0, 1)
    LA = np.where(A, L, L[A].mean())
    rel = borra(np.maximum(0, (LA - borra(LA, 1 / 60)) * (1 if preta else -1)) * 2, 1 / 500)
    q80, q93 = np.percentile(rel[A], [80, 93])
    lo = max(q80, 8)
    m = np.maximum(m, rampa(rel, lo, max(q93, lo + 10)) * fraco) * .95 * A
    l = np.clip(L * 1.55 + 18 if preta else np.maximum(L * .92, 125), 0, 255)
    x = [0, 70, 150, 215, 255]
    ouro = np.stack([np.interp(l, x, c) for c in ([30, 140, 232, 255, 255], [14, 80, 160, 214, 246], [0, 8, 25, 88, 190])], -1)
    a[..., :3] = a[..., :3] * (1 - m[..., None]) + ouro * m[..., None]
    return Image.fromarray(a.astype('uint8'))


for c in sys.argv[1:] or sorted(d for d in os.listdir(BASE) if os.path.isdir(os.path.join(BASE, d))):
    os.makedirs(os.path.join(BASE, c, 'coroadas'), exist_ok=True)
    for k in ('wQ', 'wR', 'wB', 'wN', 'bQ', 'bR', 'bB', 'bN'):
        coroada(Image.open(os.path.join(BASE, c, k + '.webp')).convert('RGBA'), k[0] == 'b').save(os.path.join(BASE, c, 'coroadas', k + '.webp'), quality=88, method=6)
    print(c)
