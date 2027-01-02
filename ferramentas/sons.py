#!/usr/bin/env python3
"""Monta os sons de cada cenário (jogar/sons/<cenario>.mp3 + jogar/sons/mapa.js).

Uso: python3 ferramentas/sons.py <pasta com os pacotes> [cenário ...]
A pasta precisa ter os dois pacotes do npm, abertos: game-sound-effects e _fastmotion_sfx (de @fastmotion/sfx).
Todas as gravações usadas são CC0 (uso comercial livre, sem crédito obrigatório); a areia e o grave são feitos aqui.
Cada cenário é um arquivo só, com os sons em fila; mapa.js diz onde cada um começa.
Cenário novo: escrever uma função como egito() e pôr em MUNDOS.
"""
import hashlib, json, os, subprocess, sys
import numpy as np
SR = 44100
AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jogar', 'sons')
PAC = sys.argv[1]
GSE, FM = PAC + '/game-sound-effects/package/public/sounds/', PAC + '/_fastmotion_sfx/package/sounds/'
rng = np.random.default_rng(7)
usados, guarda = set(), {}

def le(n):
    if n not in guarda:
        for p in (GSE + n + '.mp3', FM + n + '.flac'):
            if os.path.exists(p): break
        else: raise SystemExit('faltou ' + n)
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(float)
        x /= max(1e-6, abs(x).max()); forte = np.nonzero(abs(x) > .02)[0]
        guarda[n] = x[max(0, forte[0] - 40):forte[-1] + 1]
    usados.add(n); return guarda[n].copy()

def filtra(x, lp=None, hp=None):
    n = len(x) + 2048; X = np.fft.rfft(x, n); f = np.fft.rfftfreq(n, 1 / SR)
    if lp: X /= np.sqrt(1 + (f / lp) ** 6)
    if hp: X *= (f / hp) ** 2 / np.sqrt(1 + (f / hp) ** 4)
    return np.fft.irfft(X, n)[:len(x)]

def som(n, v=1, tom=1, lp=None, hp=None, dur=None, de=0, sobe=0, some=.03, inv=False):
    """gravação n: volume, tom (1 = original), filtros, corte, entrada e saída suaves, invertida"""
    x = le(n)[int(de * SR):]
    if tom != 1: x = np.interp(np.arange(0, len(x) - 1, tom), np.arange(len(x)), x)
    if dur: x = x[:int(dur * SR)]
    x = filtra(x, lp, hp); x /= max(1e-6, abs(x).max())
    if inv: x = x[::-1]
    return env(x, sobe, some) * v

def env(x, sobe=0, some=.03):
    a, b = int(sobe * SR), min(len(x), int(some * SR))
    if a: x[:a] *= np.linspace(0, 1, len(x[:a])) ** 2
    if b: x[-b:] *= np.linspace(1, 0, b) ** 1.5
    return x

def grave(f, dur, v=1, f2=None):
    """batida grave que se sente no peito"""
    t = np.arange(int(dur * SR)) / SR; f2 = f2 or f * .45
    fr = f2 + (f - f2) * np.exp(-t * 14); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 4.5 / dur) * v

def graos(dur, v=1, dens=2600, lp=9000, hp=1800, pico=.12, cai=2.2):
    """areia: milhares de grãozinhos caindo, com o sopro por baixo"""
    n = int(dur * SR); t = np.arange(n) / SR; e = np.minimum(1, t / max(.002, pico)) * np.exp(-np.maximum(0, t - pico) * cai / dur * 1.6)
    x = np.zeros(n); k = rng.integers(0, n, int(dens * dur)); x[k] = rng.normal(0, 1, len(k))
    x = filtra(x, lp, hp); x /= abs(x).max(); s = filtra(rng.normal(0, 1, n), lp * .6, hp * .5); s /= abs(s).max()
    return env((x * .75 + s * .45) * e, 0, .15) * v

def bolhas(dur, v=1, n=26, f0=320, f1=1100, ini=0):
    """bolhas que sobem: notas curtas que escorregam para o agudo"""
    x = np.zeros(int((dur + .2) * SR))
    for k in range(n):
        d = rng.uniform(.03, .1); t = np.arange(int(d * SR)) / SR; f = rng.uniform(f0, f1); i = int((ini + (dur - ini - .1) * rng.random() ** 1.25) * SR)
        x[i:i + len(t)] += np.sin(2 * np.pi * (f * t + f * .9 * t * t / d)) * np.sin(np.pi * t / d) ** 2 * rng.uniform(.25, 1) * (1 - .6 * i / len(x))
    return env(x / abs(x).max(), 0, .2) * v

def junta(*cam, sala=0, cauda=.5, lp=None, pico=.9, dur=None):
    """cam = (segundo, som)...; sala = eco do lugar"""
    n = max(int(t * SR) + len(x) for t, x in cam); m = np.zeros(n + int(cauda * SR if sala else 0))
    for t, x in cam: i = int(t * SR); m[i:i + len(x)] += x
    if sala:
        r = rng.normal(0, 1, int(cauda * SR)) * np.exp(-np.arange(int(cauda * SR)) / SR * 6 / cauda); r = filtra(r, 4200, 200); r /= np.sqrt((r ** 2).sum())
        N = len(m) + len(r); m += np.fft.irfft(np.fft.rfft(m, N) * np.fft.rfft(r, N), N)[:len(m)] * sala
    if lp: m = filtra(m, lp)
    if dur: m = m[:int(dur * SR)]
    m = np.tanh(m / max(1e-6, abs(m).max()) * 1.5); return env(m * pico / abs(m).max(), 0, .04)

def lamina(f, dur=.6, v=1, sem=1, n=16, agudo=9500, brilho=.55):
    """metal que soa: muitos modos fora de harmonia, os agudos somem antes; f = modo mais grave, dur = quanto canta"""
    r = np.random.default_rng(sem); t = np.arange(int(dur * SR)) / SR; x = np.zeros(len(t))
    fs = np.concatenate([f * np.array([1, 1.51, 2.76, 4.07, 5.4]) * r.uniform(.98, 1.02, 5), np.exp(r.uniform(np.log(f * 1.3), np.log(agudo), n))])
    for q in fs[fs < 15000]:
        a = (f / q) ** (1 - brilho) * r.uniform(.4, 1); x += a * np.sin(2 * np.pi * q * t + r.uniform(0, 6.3)) * np.exp(-t * (5 / dur) * (q / f) ** .35)
    b = filtra(r.normal(0, 1, len(t)), 12000, 2200) * np.exp(-t * 130); x = x / abs(x).max() + b / abs(b).max() * .7
    return env(x / abs(x).max(), 0, .08) * v

def armas(**k):
    """choques de arma do meio da luta, iguais em todo cenário; k = eco e filtro do lugar"""
    j = lambda *c, **o: junta(*c, **{'sala': .18, 'cauda': .4, **k, **o}); P = I + 'impact'
    return {
      # lâmina contra lâmina: bate, canta e raspa
      'metal': j((0, lamina(1180, .7, 1, 3)), (.004, lamina(1530, .55, .6, 8)), (0, som(P + 'Metal_medium_003', .7)), (.03, som(R + 'drawKnife2', .3, 1.25, de=.06)), (0, grave(150, .12, .35))),
      'metal2': j((0, lamina(1390, .6, 1, 21)), (.006, lamina(1010, .75, .6, 5)), (0, som(P + 'Metal_medium_000', .7, 1.1)), (.05, som(R + 'drawKnife1', .3, 1.1, de=.05)), (0, grave(160, .12, .35))),
      # ponta de lança: toque do cabo e um tinido curto
      'lanca': j((0, som(P + 'Wood_medium_003', .8, 1.1)), (.006, lamina(1750, .38, .8, 11, 10)), (0, som(P + 'Metal_medium_001', .6)), (0, grave(140, .12, .35))),
      'lanca2': j((0, som(P + 'Plank_medium_003', .5, 1.15)), (.006, lamina(2050, .36, 1, 14, 12)), (0, som(P + 'Metal_medium_002', .6, 1.1)), (0, grave(150, .12, .25))),
      # golpe no escudo: chapa larga, mais grave e cheia
      'escudo': j((0, lamina(470, .6, 1, 6, 20, 6000, .55)), (0, som(P + 'Plate_medium_001', .8)), (0, som(P + 'Wood_heavy_000', .6, .9)), (0, grave(115, .25, .7))),
      'escudo2': j((0, lamina(560, .5, 1, 17, 20, 6000, .55)), (0, som(P + 'Plate_medium_002', .8, 1.05)), (0, som(P + 'Wood_heavy_003', .6, .95)), (0, grave(125, .25, .7))),
      # martelo: pancada pesada com metal por cima
      'martelo': j((0, lamina(560, .7, 1, 9, 20, 6000, .6)), (0, som(P + 'Mining_001', .7, .8)), (0, som(P + 'Metal_heavy_001', .8, .8)), (0, som(P + 'Punch_heavy_002', .5, .9)), (0, grave(90, .3, .6))),
      # cajado: madeira seca, com um fio de metal
      'cajado': j((0, som(P + 'Wood_heavy_001', .9, 1.15)), (0, som(O + 'wood_chop-4', .6, 1.05)), (.005, lamina(1500, .3, .3, 12, 8)), (0, grave(130, .18, .5))),
      'corte': junta((0, som('whooshes/whoosh-fast-medium', .8, 1.25, dur=.3, some=.12)), pico=.5),
    }

def volta(x, dur, cruz=1.5):
    """ambiente sem emenda: o fim se mistura com o começo"""
    n, c = int(dur * SR), int(cruz * SR)
    while len(x) < n + c: # repete a gravação cruzando as pontas
        k = np.linspace(0, 1, c); x = np.concatenate([x[:-c], x[-c:] * np.sqrt(1 - k) + x[:c] * np.sqrt(k), x[c:]])
    k = np.linspace(0, 1, c); y = x[:n].copy(); y[:c] = y[:c] * np.sqrt(k) + x[n:n + c] * np.sqrt(1 - k); return y

I, O, R, C, B, F = 'impact-sounds/', 'opengameart/', 'rpg-audio/', 'cinematic-hits/cinematic-', 'booms-and-bass/', 'foley/foley-'

def egito():
    # metal e pedra num templo, com areia
    ar = lambda d=.7, v=.5: graos(d, v)
    g = {
      'peao': junta((0, som(R + 'knifeSlice', .8)), (.01, som(I + 'impactPunch_medium_001', .9, .9)), (0, grave(110, .35, .6)), (.05, ar(.5, .3)), sala=.2),
      'cavalo': junta((0, som(I + 'impactWood_heavy_001', .8, .8)), (.07, som(I + 'impactWood_heavy_003', .9, .7)), (.07, grave(95, .5, .9)), (.1, som(I + 'impactPunch_heavy_002', .8)), (.1, ar(.8, .45)), sala=.25),
      'bispo': junta((0, som(I + 'impactWood_medium_002', .8, .9)), (0, som(O + 'chime-2', .55, .75)), (.01, grave(120, .45, .7)), (.02, som(I + 'impactBell_heavy_002', .35, .8)), (.06, ar(.6, .3)), sala=.4, cauda=.9),
      'torre': junta((0, som(C + 'slam-big', .9, .9, dur=1.4, some=.6)), (0, som(I + 'impactMining_001', .9, .7)), (.03, som(I + 'impactMining_003', .6, .6)), (0, grave(75, .8, 1)), (.08, ar(1, .5)), sala=.3, cauda=.8),
      'dama': junta((0, som(R + 'knifeSlice2', .9)), (.01, som(O + 'clang-4', .5, 1.2)), (.01, som(I + 'impactPunch_medium_003', .8)), (.01, grave(120, .35, .6)), (.09, som(R + 'drawKnife2', .45, 1.15)), (.06, ar(.6, .35)), sala=.3),
      'rei': junta((0, som(C + 'metal-big', .8, .85, dur=1.6, some=.8)), (0, som(I + 'impactBell_heavy_000', .5, .55)), (0, som(I + 'impactPunch_heavy_001', .9)), (0, grave(70, .9, 1)), (.08, ar(.9, .45)), sala=.4, cauda=1),
      'leve': junta((0, som(O + 'clang-4', .8, 1.1)), (0, som(I + 'impactMetal_medium_002', .7)), (0, grave(130, .2, .4)), (.03, ar(.3, .2)), sala=.3),
      'leve2': junta((0, som(I + 'impactMetal_heavy_003', .7, 1.1)), (0, som(R + 'knifeSlice', .5, 1.2)), (0, grave(120, .2, .4)), (.03, ar(.3, .2)), sala=.3),
      'derrota': junta((0, graos(1.9, 1, 3200, pico=.35, cai=2.6)), (0, graos(1.5, .5, 1500, 4000, 700, .5)), (.25, som('shimmers/shimmer-medium-soft', .22, .8, lp=6000)), (0, grave(80, .5, .35)), sala=.25, pico=.75),
      'vira': junta((0, ar(.7, .8)), (.02, som(O + 'chime-3', .4, .7)), (0, som('whooshes/whoosh-fast-soft', .5, .9)), (.05, grave(150, .3, .35, 90)), sala=.4, cauda=.8, pico=.6),
      'passo': junta((0, som('whooshes/whoosh-medium-soft', .8, .95)), (.05, ar(.5, .35)), pico=.5),
      'mover': junta((0, som(I + 'footstep_concrete_001', .9, .8)), (.03, som(I + 'impactMining_000', .35, 1.1, lp=3000)), (.02, graos(.22, .25)), (0, grave(140, .12, .4)), sala=.15, cauda=.3, pico=.55),
      'xeque': junta((0, som(I + 'impactBell_heavy_002', .7, .9)), (.16, som(I + 'impactBell_heavy_002', .9, 1.2)), (0, grave(120, .3, .4)), sala=.4, cauda=.8, pico=.6),
      'pisa': junta((0, som(I + 'footstep_concrete_000', .8, .7)), (0, som(I + 'footstep_snow_002', .5)), (0, grave(110, .12, .5)), sala=.12, cauda=.25, pico=.5),
      'mate': junta((0, som('risers-and-fallers/faller-2s-soft', .35, .8)), (.1, som(I + 'impactBell_heavy_001', .6, .45)), (.1, grave(60, 1.4, .8)), (1.5, som(O + 'drum-5', .6, .7)), (2.3, som(O + 'drum-5', .8, .65)), (3, som(I + 'impactSoft_heavy_001', .8, .8)), (3, grave(65, 1, .8)), (3.1, graos(1.3, .5)), (3.15, som(O + 'chime-1', .3, .6)), sala=.5, cauda=1.2, pico=.8, dur=5),
      # jacaré vence: corre (.5), morde (1.35), gira (2.3), arremessa na coluna (3.1), ruge (4)
      'final-w': junta((.3, graos(1, .5)), (.5, som(I + 'footstep_concrete_002', .4, .6)), (.75, som(I + 'footstep_concrete_003', .4, .6)), (1, som(I + 'footstep_concrete_001', .5, .6)), (1.05, som(O + 'roar-5', .7, .8)), (1.38, som(I + 'impactWood_heavy_002', 1, .8)), (1.38, grave(85, .6, .9)), (1.75, som(O + 'twig_snap-2', .6, .7)), (2.05, som('whooshes/whoosh-slow-medium', .7, .8)), (2.5, som('whooshes/whoosh-medium-hard', .7, .85)), (3.05, som(C + 'slam-massive', 1, .9, dur=1.8, some=.9)), (3.08, som(I + 'impactMining_002', .8, .6)), (3.05, grave(55, 1.2, 1)), (3.15, graos(1.7, .55)), (3.95, som(O + 'roar-1', .95, .9, dur=1.1, some=.3)), sala=.3, cauda=1, dur=5.4),
      # escorpião vence: avança (.5), agarra (1.35), ferroada (1.95 e 2.7), o jacaré cai (3.2), fogo (4.2)
      'final-b': junta((.45, graos(.9, .4)), *[(.5 + .09 * k, som(I + 'impactWood_light_00%d' % (k % 4), .28, 1.3)) for k in range(9)], (.95, som(O + 'roar-4', .6, .85)), (1.35, som(I + 'impactPlate_heavy_001', .8, .8)), (1.35, grave(90, .5, .8)), (1.95, som(R + 'knifeSlice2', .8, .8)), (1.97, som(O + 'squish-2', .5, .8)), (1.97, som(O + 'hiss-2', .45, .9)), (1.97, grave(80, .6, .8)), (2.7, som(C + 'metal-big', .6, 1.1, dur=1.2, some=.6)), (2.72, som(R + 'knifeSlice', .9, .7)), (2.72, grave(65, .9, 1)), (3.2, som(I + 'impactSoft_heavy_002', 1, .6)), (3.22, graos(1.3, .5)), (4.15, som('whooshes/whoosh-slow-hard', .6, .7)), (4.2, som(O + 'hiss-1', .5, .6)), (4.25, grave(70, .9, .5)), sala=.3, cauda=1, dur=5.4),
    }
    v = filtra(le(O + 'wind-4'), 1400, 120); f = filtra(le(O + 'campfire-2'), 7000, 900)
    g.update(armas(sala=.28, cauda=.6))
    return g, junta((0, volta(v / abs(v).max(), 14)), (0, volta(f / abs(f).max(), 14) * .9), pico=.8)

def agua():
    # tudo abafado, como se ouve debaixo d'água, com bolhas
    bl = lambda d=.8, v=.5, n=18: bolhas(d, v, n)
    agua_ = lambda *c, **k: junta(*c, **{'sala': .35, 'cauda': .7, 'lp': 2600, **k})
    g = {
      'peao': agua_((0, som(R + 'knifeSlice', .5, .7)), (0, som(I + 'impactPunch_medium_002', 1, .75)), (0, grave(105, .45, .8)), (.06, bl(.6, .45, 12))),
      'cavalo': agua_((0, som(I + 'impactWood_heavy_000', .8, .65)), (.08, som(I + 'impactPunch_heavy_003', 1, .7)), (.08, grave(85, .6, 1)), (.1, bl(.9, .5, 20))),
      'bispo': agua_((0, som(I + 'impactBell_heavy_003', .5, .7)), (0, som(I + 'impactSoft_heavy_000', .9, .8)), (0, grave(110, .6, .8)), (.02, som(O + 'chime-4', .4, .6)), (.08, bl(1, .45, 20)), sala=.6, cauda=1.2),
      'torre': agua_((0, som(C + 'slam-big', 1, .7, dur=1.6, some=.8)), (0, som(I + 'impactMining_001', .7, .5)), (0, grave(62, 1.1, 1.1)), (.1, bl(1.3, .5, 34)), sala=.5, cauda=1.1),
      'dama': agua_((0, som(R + 'knifeSlice2', .8, .75)), (.01, som(I + 'impactPunch_medium_004', .9, .8)), (.01, grave(115, .45, .7)), (.1, som(O + 'swim-1', .4, 1.2, dur=.4, some=.2)), (.06, bl(.8, .5, 22)), lp=3400),
      'rei': agua_((0, som(C + 'metal-big', .8, .65, dur=1.8, some=.9)), (0, som(I + 'impactPunch_heavy_000', .9, .7)), (0, grave(58, 1.2, 1.1)), (.1, bl(1.2, .5, 30)), sala=.6, cauda=1.3),
      'leve': agua_((0, som(I + 'impactMetal_medium_001', .8, .7)), (0, grave(120, .25, .5)), (.03, bl(.4, .35, 8)), lp=3200),
      'leve2': agua_((0, som(I + 'impactPlate_medium_002', .8, .75)), (0, grave(110, .25, .5)), (.03, bl(.4, .35, 8)), lp=3200),
      'derrota': junta((0, bolhas(1.9, .8, 75, 280, 1300)), (0, som(O + 'bubbles-1', .6, .9, dur=2, some=.8)), (0, som(O + 'water_flow-2', .3, .8, lp=1800, dur=1.6, sobe=.3, some=1)), (0, grave(75, .6, .4)), sala=.3, lp=5000, pico=.75),
      'vira': agua_((0, som(O + 'swim-1', .6, .8)), (0, bl(.6, .7, 20)), (.05, grave(150, .35, .4, 90)), (.05, som(O + 'chime-4', .25, .55)), lp=3600, pico=.6),
      'passo': agua_((0, som('whooshes/whoosh-medium-soft', .9, .7)), (.05, bl(.5, .35, 9)), lp=1800, sala=.2, cauda=.5, pico=.5),
      'mover': agua_((0, som(I + 'impactSoft_medium_001', .9, .8)), (0, grave(170, .14, .6, 110)), (.05, bolhas(.25, .4, 5)), sala=.2, cauda=.4, pico=.55),
      'xeque': agua_((0, som(I + 'impactBell_heavy_003', .7, .7)), (.18, som(I + 'impactBell_heavy_003', .9, .93)), (.1, bl(.6, .25, 10)), sala=.6, cauda=1, pico=.6),
      'pisa': agua_((0, som(I + 'footstep_snow_003', .7, .7)), (0, grave(95, .16, .7)), (.03, bolhas(.2, .3, 3)), sala=.2, cauda=.35, pico=.5),
      'mate': agua_((0, som('risers-and-fallers/faller-2s-soft', .35, .6)), (.1, som(I + 'impactBell_heavy_001', .6, .4)), (.1, grave(52, 1.6, .9)), (1.5, som(O + 'drum-5', .6, .6)), (2.3, som(O + 'drum-5', .8, .55)), (3, som(I + 'impactSoft_heavy_001', .8, .65)), (3, grave(58, 1.1, .9)), (3.1, bl(1.5, .45, 34)), sala=.7, cauda=1.5, pico=.8, dur=5),
      # tubarão vence: arranca (.9), ataca (2.2), nuvem de tinta (2.5)
      'final-w': junta((.1, grave(48, 1.5, .5, 44)), (.8, som('whooshes/whoosh-slow-hard', .8, .6, lp=1500)), (.9, bl(1.3, .4, 30)), (1.5, som(O + 'roar-2', .5, .6, lp=900, dur=1, some=.4)), (2.2, som(I + 'impactWood_heavy_002', .9, .6, lp=2200)), (2.2, som(C + 'slam-massive', .9, .7, lp=1800, dur=2, some=1)), (2.2, grave(52, 1.3, 1.1)), (2.45, som(O + 'squish-2', .5, .5, lp=2500)), (2.5, som('whooshes/whoosh-slow-soft', .7, .55, lp=1200)), (2.5, bl(2.2, .5, 75)), (4, som(O + 'roar-4', .5, .5, lp=900)), sala=.5, cauda=1.2, dur=5.4),
      # polvo vence: carrega a luz (.5), dispara (1), agarra (1.65), esmaga (2.5 a 3), areia do fundo (3.5)
      'final-b': junta((.35, som('risers-and-fallers/riser-1s-soft', .5, .7, lp=2500)), (1, som('whooshes/whoosh-medium-hard', .9, .6, lp=1600)), (1, bl(.9, .4, 24)), (1.65, som(I + 'impactPunch_heavy_004', 1, .6, lp=2200)), (1.65, grave(62, .9, 1)), (1.7, som(O + 'squish-4', .6, .5, lp=3000)), (2.1, som(O + 'squish-2', .6, .45, lp=3000)), (2.2, som(O + 'roar-2', .5, .65, lp=900, dur=1.1, some=.5)), (2.5, som(O + 'squish-5', .6, .45, lp=3000)), (3.05, som(C + 'slam-big', .9, .65, lp=1600, dur=1.8, some=.9)), (3.05, grave(50, 1.3, 1.1)), (3.1, bl(1.9, .5, 60)), (3.3, graos(1.6, .25, lp=2500, hp=500)), sala=.5, cauda=1.2, dur=5.4),
    }
    a = filtra(le(O + 'water_flow-2'), 700, 60); b = filtra(le(O + 'bubbles-1'), 1800, 150); z = np.zeros(int(16 * SR))
    for t in (1, 7.5): i = int(t * SR); z[i:i + len(b)] += env(b.copy(), .3, .6) / abs(b).max()
    # debaixo d'água: o agudo diminui, mas o tinido continua claro
    g.update({n: junta((0, x), (.05, bl(.35, .22, 6)), lp=4200, pico=.55) for n, x in armas(sala=.4, cauda=.7).items()}); g['corte'] = agua_((0, som('whooshes/whoosh-fast-medium', .9, .9, dur=.35, some=.15)), lp=2000, sala=.2, pico=.5)
    return g, junta((0, volta(a / abs(a).max(), 14)), (0, z[:14 * SR] * .22), pico=.8)

def selva():
    # madeira, couro e folhas, com tambor
    fo = lambda v=.5, k=2, t=1: som(O + 'leaves-%d' % k, v, t, hp=300)
    g = {
      'peao': junta((0, som(R + 'knifeSlice2', .7, .9)), (0, som(I + 'impactPunch_medium_000', .9, .9)), (0, som(O + 'drum-2', .6, .9)), (.05, fo(.35, 1)), sala=.15),
      'cavalo': junta((0, som(I + 'impactWood_heavy_002', .8, .85)), (.08, som(I + 'impactWood_heavy_004', .8, .7)), (.08, som(O + 'drum-4', .8, .8)), (.08, grave(90, .5, .9)), (.12, fo(.5, 3)), sala=.2),
      'bispo': junta((0, som(O + 'wood_chop-3', .9, .9)), (.01, som(I + 'impactPlank_medium_002', .8, .8)), (0, grave(115, .4, .7)), (.03, som(O + 'chime-2', .3, .6)), (.06, fo(.45, 2)), sala=.25, cauda=.7),
      'torre': junta((0, som(O + 'ground_slam-1', 1, .8)), (0, som(C + 'drum-big', .8, .85, dur=1.5, some=.7)), (.02, som(O + 'wood_chop-4', .7, .6)), (0, grave(70, .9, 1)), (.1, fo(.6, 5)), sala=.25, cauda=.8),
      'dama': junta((0, som(R + 'knifeSlice', .9, 1.05)), (.01, som(R + 'chop', .8, .9)), (.01, som(O + 'drum-1', .6)), (.01, grave(115, .35, .6)), (.1, som('swishes-and-zips/swish-soft', .4)), (.06, fo(.5, 1, 1.1)), sala=.2),
      'rei': junta((0, som(C + 'drum-massive', .9, .9, dur=1.9, some=.9)), (0, som(I + 'impactPunch_heavy_001', .9, .85)), (.02, som(O + 'roar-5', .4, .9)), (0, grave(65, 1, 1)), (.1, fo(.55, 4)), sala=.3, cauda=.9),
      'leve': junta((0, som(I + 'impactWood_medium_001', .9)), (0, som(R + 'knifeSlice', .4, 1.2)), (0, grave(130, .2, .4)), (.03, fo(.25, 3)), sala=.15),
      'leve2': junta((0, som(I + 'impactPlank_medium_000', .9)), (0, som(O + 'twig_snap-1', .5)), (0, grave(120, .2, .4)), (.03, fo(.25, 1)), sala=.15),
      'derrota': junta((0, fo(.8, 4, .95)), (.15, fo(.7, 5, 1.1)), (.5, fo(.5, 2, 1.2)), (0, som('whooshes/whoosh-slow-soft', .45, 1, hp=200)), (.02, som(O + 'twig_snap-2', .35)), (0, grave(80, .5, .35)), sala=.15, pico=.75),
      'vira': junta((0, fo(.8, 1)), (0, som(O + 'drum-3', .5, 1.1)), (0, som('whooshes/whoosh-fast-soft', .5)), (.12, som(O + 'drum-2', .4, 1.3)), sala=.2, pico=.6),
      'passo': junta((0, som('whooshes/whoosh-medium-soft', .8)), (.06, fo(.4, 3, 1.1)), pico=.5),
      'mover': junta((0, som(I + 'footstep_wood_002', .9, .9)), (.02, som(I + 'footstep_grass_001', .5)), (0, grave(150, .12, .4)), sala=.1, cauda=.25, pico=.55),
      'xeque': junta((0, som(O + 'drum-3', .8, 1)), (.17, som(O + 'drum-3', 1, 1.25)), (.17, som(O + 'wood_chop-2', .4)), sala=.3, cauda=.6, pico=.6),
      'pisa': junta((0, som(I + 'footstep_grass_000', .9, .85)), (0, som(I + 'footstep_wood_001', .4, .7)), (0, grave(105, .12, .5)), sala=.08, cauda=.2, pico=.5),
      'mate': junta((0, som('risers-and-fallers/faller-2s-soft', .3, .8)), (.1, som(C + 'drum-big', .8, .75, dur=1.5, some=.7)), (1.1, som(O + 'drum-4', .5, .8)), (1.5, som(O + 'drum-4', .6, .75)), (1.9, som(O + 'drum-4', .7, .7)), (2.3, som(O + 'drum-4', .8, .65)), (3, som(I + 'impactSoft_heavy_001', .8, .8)), (3, som(C + 'drum-massive', .7, .8, dur=1.9, some=1)), (3.1, fo(.5, 4)), sala=.35, cauda=1, pico=.8, dur=5),
      # gorila vence: salta (.9), cai (1.45), ergue os braços (2.2), esmaga (2.55), ruge (3.9)
      'final-w': junta((.1, som(O + 'roar-3', .45, 1.1, dur=1, some=.4)), (.8, som('whooshes/whoosh-medium-medium', .6, .8)), (1.42, som(O + 'ground_slam-2', .8, .8)), (1.42, grave(75, .6, .9)), (1.85, som(O + 'roar-4', .6)), (2.15, som('whooshes/whoosh-medium-hard', .7, .8)), (2.55, som(C + 'slam-massive', 1, .9, dur=1.9, some=1)), (2.55, som(I + 'impactMining_002', .8, .6)), (2.55, grave(50, 1.3, 1.1)), (2.7, som(I + 'impactMining_004', .5, .7)), (2.9, som(I + 'impactMining_000', .4, .8)), (2.65, graos(1.3, .35, lp=5000, hp=700)), (3.85, som('freesound/monkey-1', 1, .9, dur=1.5, some=.35)), sala=.25, cauda=.8, dur=5.4),
      # tigre vence: aproxima (1), salta (2.4), derruba (2.95), ruge (4)
      'final-b': junta((.5, fo(.3, 4)), (.9, som(O + 'roar-5', .45, 1.15)), (1.35, som(O + 'ground_slam-3', .5, .8)), (1.7, som('freesound/monkey-1', .5, 1.05, dur=.7, some=.3)), (2.4, som('whooshes/whoosh-medium-hard', .8, .9)), (2.5, som(O + 'roar-4', .7, 1.1)), (2.95, som(C + 'slam-big', 1, .9, dur=1.8, some=.9)), (2.95, som(R + 'knifeSlice2', .6, .8)), (2.95, grave(55, 1.2, 1.1)), (3.05, som(I + 'impactMining_003', .6, .7)), (3.05, graos(1.3, .35, lp=5000, hp=700)), (3.9, som(O + 'roar-3', 1, 1.05, dur=1.5, some=.35)), sala=.25, cauda=.8, dur=5.4),
    }
    a = filtra(le(O + 'forest-3'), 7000, 300); b = filtra(le(O + 'forest-5'), 8000, 300)
    g.update(armas())
    return g, junta((0, volta(a / abs(a).max(), 14)), (0, volta(b / abs(b).max(), 14) * .7), pico=.8)

def especiais_agua():
    # ATAQUES ESPECIAIS DA ÁGUA (prontos, ainda fora do jogo): a peça vira bicho gigante. Partes soltas, para casar com os vídeos quando saírem.
    D = {'sala': .4, 'cauda': .9}
    def nado(batidas, passo, forte): # cada batida de cauda empurra a água
        c = []
        for k in range(batidas):
            t, v = k * passo, forte * (.55 + .45 * (k + 1) / batidas)
            c += [(t, som('whooshes/whoosh-slow-medium', v, .5, lp=1500, sobe=.05)), (t + .12, grave(58, .6, v * .9, 40)), (t + .1, bolhas(.5, v * .3, 9, 240, 700))]
        return c
    def quebra(v=1): # o mármore racha
        return [(0, som(I + 'impactMining_001', .7 * v, .8)), (.16, som(I + 'impactMining_003', .6 * v, .9)), (.34, som(O + 'ice-1', .6 * v, .7)), (.48, som(I + 'impactMining_002', .8 * v, .7)), (.62, som(I + 'impactMining_004', .9 * v, .6)), (.64, graos(.7, .35 * v, 1500, 4500, 600))]
    return {
      'tubarao-1-transforma': junta(*quebra(), (0, som('risers-and-fallers/riser-1s-strong', .5, .8, lp=3000, dur=.95)), (.95, som('booms-and-bass/boom-drop-strong', .9, .8, dur=1.3, some=.6)), (.95, grave(46, 1.3, 1)), (.95, bolhas(1.1, .5, 40, 220, 900)), (1.0, som(O + 'roar-2', .8, .55, lp=1800, dur=1.3, some=.6)), lp=5000, **D),
      'tubarao-2-aproxima': junta(*nado(4, .42, 1), (0, grave(40, 1.9, .5, 46)), lp=2600, **D),
      'tubarao-3-desvia': junta((0, lamina(620, .6, .9, 9, 20, 6000, .55)), (0, som(I + 'impactWood_heavy_003', .8, .7)), (0, som(I + 'impactPunch_heavy_002', .9, .7)), (0, grave(80, .4, .9)), (.03, som('whooshes/whoosh-fast-hard', .5, .7)), (.05, bolhas(.5, .3, 10)), lp=4500, **D),
      # bote, boca fechando (.42) e a engolida
      'tubarao-4-engole': junta((0, som('whooshes/whoosh-medium-hard', .9, .6, lp=2600)), (.05, som(O + 'roar-4', .9, .6, lp=2600, dur=.6, some=.2)), (.42, som(C + 'slam-massive', 1, .8, dur=1.7, some=.9)), (.42, som(I + 'impactWood_heavy_002', 1, .6)), (.42, som(O + 'wood_chop-4', .7, .6)), (.42, som(R + 'chop', 1, .7)), (.43, som(O + 'twig_snap-1', .9, .6)), (.5, som(O + 'twig_snap-2', .8, .65)), (.43, som(I + 'impactPlate_medium_001', .8, .7)), (.43, som(I + 'impactMetal_heavy_001', .6, .7)), (.42, bolhas(.9, .5, 40, 260, 1300)), (.42, grave(52, 1.1, .9)), (.62, som(O + 'squish-2', .6, .5)), (.8, som(O + 'drink-2', .7, .5, dur=.5, some=.15)), (.84, grave(120, .35, .7, 55)), lp=4200, **D),
      'tubarao-5-bolhas': junta((0, som(O + 'splash-2', .5, .6, lp=3000, dur=1, some=.5)), (0, bolhas(2, 1, 120, 260, 1500)), (0, som(O + 'bubbles-1', .7, .85, dur=2, some=.8)), (.9, som('whooshes/whoosh-slow-soft', .5, .5, lp=1200)), (1.0, som(O + 'roar-2', .5, .5, lp=900, dur=1.2, some=.6)), lp=5200, **D),
      'polvo-1-transforma': junta(*quebra(.9), (0, som('risers-and-fallers/riser-1s-strong', .5, .65, lp=2600, dur=.95)), (.5, som(O + 'squish-4', .6, .45)), (.95, som('booms-and-bass/boom-drop-strong', .9, .7, dur=1.4, some=.6)), (.95, grave(42, 1.4, 1)), (.95, som(O + 'squish-5', .7, .4)), (1.05, som(O + 'zombie-2', .5, .45, lp=1200, dur=1.3, some=.6)), (.95, bolhas(1.1, .45, 34, 200, 800)), lp=4800, **D),
      # ventosas grudando e soltando, cada tentáculo no seu tempo
      'polvo-2-aproxima': junta((0, grave(44, 2, .5, 38)), *[(t, som(O + f'squish-{n}', v, q, lp=3200)) for t, n, v, q in [(0, 1, .7, .5), (.27, 3, .6, .6), (.45, 2, .8, .42), (.78, 4, .7, .55), (1.02, 5, .7, .45), (1.3, 1, .9, .42), (1.55, 3, .7, .5)]], *[(t, som(O + f'pop-{n}', .35, .6, lp=3000)) for t, n in [(.2, 1), (.38, 3), (.7, 2), (.95, 4), (1.22, 1), (1.48, 2)]], (.2, som('whooshes/whoosh-slow-soft', .5, .5, lp=1100)), lp=3600, **D),
      'polvo-3-desvia': junta((0, som(O + 'whip-1', .8, .7)), (.1, lamina(1500, .45, .8, 11, 12)), (.1, som(I + 'impactWood_medium_003', .8, .85)), (.1, som(O + 'squish-3', .7, .6)), (.1, grave(100, .3, .8)), (.14, bolhas(.5, .3, 10)), lp=4500, **D),
      'polvo-4-agarra': junta((0, som('whooshes/whoosh-fast-hard', .9, .6)), (.12, som(O + 'whip-1', .6, .5)), (.22, som(I + 'impactPunch_heavy_004', 1, .65)), (.22, som(O + 'slap-1', .8, .55)), (.22, grave(66, .8, 1.1)), (.3, som(O + 'squish-2', .9, .5)), (.5, som(O + 'squish-4', .7, .45)), lp=4000, **D),
      # aperta cada vez mais: rangido e coração, até estourar em bolhas (1.0)
      'polvo-5-aperta': junta((0, som(O + 'squish-5', .7, .38)), (.3, som(O + 'squish-2', .8, .42)), (.1, som(I + 'impactPlate_medium_003', .5, .5)), (.45, som(I + 'impactPlate_medium_004', .6, .45)), (.7, som(I + 'impactMetal_heavy_001', .7, .6)), (0, som('risers-and-fallers/riser-1s-strong', .55, .9, lp=3000, dur=1, some=.02)), *[(t, grave(60, .3, .9)) for t in (0, .35, .62, .82)], (1, som(C + 'slam-big', 1, .75, dur=1.6, some=.8)), (1, som(O + 'splash-2', .6, .6, lp=3500, dur=1, some=.5)), (1, grave(50, 1.3, 1.3)), (1, bolhas(2, .9, 120, 260, 1500)), (1.02, som(O + 'bubbles-1', .6, .85, dur=1.9, some=.8)), lp=5200, **D),
      'polvo-6-fim': junta((0, som(O + 'zombie-2', .8, .4, lp=1000, dur=1.5, some=.7)), (0, grave(44, 1.4, .8)), (.2, som(O + 'squish-1', .4, .4)), (.1, bolhas(1.2, .3, 20, 220, 800)), lp=2600, pico=.7, **D),
    }

MUNDOS = {'egito': egito, 'agua': agua, 'selva': selva}
def rms(x): return np.sqrt((x ** 2).mean())
def main():
    os.makedirs(AQUI, exist_ok=True); arq = AQUI + '/mapa.js'
    mapa = json.loads(open(arq).read().split('=', 1)[1].rstrip(';\n')) if os.path.exists(arq) else {}
    for m in sys.argv[2:] or MUNDOS:
        g, amb = MUNDOS[m](); amb *= .08 / rms(amb)
        # estalo de referência em .05 s: cada navegador põe um atraso diferente no começo do mp3, e sons.js desconta
        fila, t, pos = [np.zeros(int(.25 * SR))], .25, {}; fila[0][int(.05 * SR):int(.052 * SR)] = .9
        for n, x in [*g.items(), ('ambiente', amb)]:
            pos[n] = [round(t, 4), round(len(x) / SR, 4)]; fila += [x, np.zeros(int(.12 * SR))]; t += (len(x) + int(.12 * SR)) / SR
        y = np.clip(np.concatenate(fila), -1, 1).astype(np.float32)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '80k', f'{AQUI}/{m}.mp3'], input=y.tobytes(), check=True)
        pos['v'] = hashlib.md5(open(f'{AQUI}/{m}.mp3', 'rb').read()).hexdigest()[:8]; mapa[m] = pos; print(m, round(t, 1), 's', os.path.getsize(f'{AQUI}/{m}.mp3') // 1024, 'KB')
    open(arq, 'w').write('window.WAKO_SONS=' + json.dumps(mapa, separators=(',', ':')) + ';\n')
    open(AQUI + '/FONTES.txt', 'w').write('Gravações usadas nos sons do Wako Chess. Todas CC0 1.0 (domínio público: uso comercial livre, sem crédito obrigatório), conforme os pacotes de origem.\n'
      'impact-sounds, rpg-audio: Kenney (kenney.nl). opengameart: autores do OpenGameArt; freesound: autores do Freesound (FSD50K, só os CC0). Esses quatro vêm do pacote npm game-sound-effects.\n'
      'As outras pastas: SFX Kit by Wyzowl (github.com/wyzowl/sfx-kit), do pacote npm @fastmotion/sfx.\nAreia, bolhas em notas e graves: feitos em código por ferramentas/sons.py.\n\n' + '\n'.join(sorted(usados)) + '\n')
def solta(f, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '160k', f], input=x.astype(np.float32).tobytes(), check=True)
# python3 ferramentas/sons.py <pacotes> especiais <pasta de saída>: um mp3 por parte do ataque especial
if sys.argv[2:3] == ['especiais']:
    os.makedirs(sys.argv[3], exist_ok=True)
    nivel = {'2-aproxima': .5, '6-fim': .5, '3-desvia': .75, '1-transforma': .85, '5-bolhas': .6, '4-agarra': .85}
    for n, x in especiais_agua().items():
        # menos grave e mais médio, para o alto-falante do celular também mostrar o peso
        x = filtra(x, hp=260) * 2.2 + x * .55; x = np.tanh(x / abs(x).max() * 1.8); x *= .92 / abs(x).max() * nivel.get(n.split('-', 1)[1], 1)
        solta(f'{sys.argv[3]}/{n}.mp3', x); print(n, round(len(x) / SR, 2), 's')
else: main()
