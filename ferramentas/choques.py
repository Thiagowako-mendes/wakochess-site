#!/usr/bin/env python3
"""Gera jogar/sons/choques.js: em que segundo de cada luta as armas se tocam, e com que som.

Uso: python3 ferramentas/choques.py
Os tempos foram lidos quadro a quadro nos clipes (segundos do vídeo). f3.2 = onde cai o golpe final, só quando não é o de TB (index.html).
O som sai das armas de cada peça; para forçar outro, escrever a letra no fim do tempo: 1.25M.
Letras: M lâmina com lâmina, L lança, C escudo, H martelo, W cajado. Cenário novo: mais um bloco em LUTAS.
"""
import json, os
LUTAS = {
'selva': '''
b_bispo_x_bispo .83 1.58 2.12 | b_bispo_x_cavalo .79 | b_bispo_x_dama 1.08 2.08 | b_bispo_x_peao .83 2.29 | b_bispo_x_torre .92 1.21 2.04
b_cavalo_x_bispo .75 2.00 | b_cavalo_x_cavalo .79 1.08 2.12 2.38 3.25 | b_cavalo_x_dama .88 | b_cavalo_x_peao 1.04 1.71 2.08 | b_cavalo_x_torre .88 1.67
b_dama_x_bispo 1.29 | b_dama_x_cavalo .83 1.62 2.67 3.21 3.50 | b_dama_x_dama .71 1.50 2.04 3.04 3.71 | b_dama_x_peao 1.04 1.33 2.21 3.38 4.33 | b_dama_x_torre 1.00 2.21
b_peao_x_bispo 1.25 | b_peao_x_cavalo .96 1.33 | b_peao_x_dama 1.08 1.54 | b_peao_x_peao .88 | b_peao_x_torre .75
b_rei_x_bispo .88 | b_rei_x_cavalo .75 1.67 | b_rei_x_dama 1.00 1.96 2.46 | b_rei_x_peao .96 | b_rei_x_torre .96
b_torre_x_bispo 1.17 1.88 | b_torre_x_cavalo .71 | b_torre_x_dama .71 1.00 | b_torre_x_peao .83 1.21 | b_torre_x_torre 1.08
w_bispo_x_bispo .96 1.96 2.92 | w_bispo_x_cavalo 1.42 | w_bispo_x_dama .88 2.33 | w_bispo_x_peao 1.04 1.54 2.62 | w_bispo_x_torre .83 1.88 2.12
w_cavalo_x_bispo .83 2.25 | w_cavalo_x_cavalo 1.79 | w_cavalo_x_dama 1.50 | w_cavalo_x_peao .88 1.71 | w_cavalo_x_torre .46 1.54
w_dama_x_bispo 1.92 2.54 | w_dama_x_cavalo 1.00 | w_dama_x_dama 1.00 2.17 2.75 | w_dama_x_peao 1.25 1.50 | w_dama_x_torre .88 1.62 2.00 2.58 3.17
w_peao_x_bispo .92 2.00 | w_peao_x_cavalo 1.12 1.71 | w_peao_x_dama 1.00 | w_peao_x_peao 1.00 | w_peao_x_torre 1.12
w_rei_x_bispo .83 2.08 2.83 3.38 | w_rei_x_cavalo .88 | w_rei_x_dama 1.04 | w_rei_x_peao .88 | w_rei_x_torre .71
w_torre_x_bispo .92 1.25 | w_torre_x_cavalo .79 1.67 | w_torre_x_dama 1.46 2.25 | w_torre_x_peao 1.08 1.75 2.25 | w_torre_x_torre .71 2.25 3.29''',
'egito': '''
b_bispo_x_bispo .9 2.05 2.7 f3.25 | b_bispo_x_cavalo .8 1.72 f3.85 | b_bispo_x_dama 1.08 1.6 2.4 f3.2 | b_bispo_x_peao 1.18 2.35 f3.05 | b_bispo_x_torre .9 1.55 1.92 f2.85
b_cavalo_x_bispo 1.1 | b_cavalo_x_cavalo 2.1 f3.45 | b_cavalo_x_dama 1.58 | b_cavalo_x_peao 1.85 2.68 | b_cavalo_x_torre 1.3 2.29 2.78
b_dama_x_bispo 1.0 1.6 2.2 2.75 | b_dama_x_cavalo .95 1.45 1.75 2.48 | b_dama_x_dama .98 1.4 1.75 2.15 2.75 3.1 3.65 | b_dama_x_peao 1.02 2.17 f2.9 | b_dama_x_torre 1.12C 1.37 1.75 2.35
b_peao_x_bispo 1.6 2.05 | b_peao_x_cavalo 1.15 2.06 2.62 f3.2 | b_peao_x_dama 1.55 2.52 | b_peao_x_peao 1.86 | b_peao_x_torre 1.4 2.08 f3.3
b_rei_x_bispo 1.2 1.62 2.5 f3.05 | b_rei_x_cavalo .85 1.25 1.83 f2.7 | b_rei_x_dama .8 1.57 2.36 f3.37 | b_rei_x_peao 1.2 1.75 2.49 | b_rei_x_torre 1.02 1.42 1.75 2.4
b_torre_x_bispo 1.48 2.68 3.1 f3.45 | b_torre_x_cavalo 1.2 2.06 | b_torre_x_dama 1.23 2.08 2.94 f3.4 | b_torre_x_peao .98 2.1 | b_torre_x_torre 1.1 1.7 2.73 f3.15
w_bispo_x_bispo 1.23 1.82 f2.42 | w_bispo_x_cavalo .75 1.0 1.9 2.52 | w_bispo_x_dama 1.7 2.31 | w_bispo_x_peao 1.1 1.45 1.88 | w_bispo_x_torre 1.02 1.46
w_cavalo_x_bispo 1.04 1.7 2.04 2.73 | w_cavalo_x_cavalo 2.52 f3.27 | w_cavalo_x_dama .9 1.45 f2.42 | w_cavalo_x_peao .9 1.6 1.9 f2.65 | w_cavalo_x_torre .73 1.75 f2.82
w_dama_x_bispo 1.15 2.06 f3.11 | w_dama_x_cavalo 1.48 1.9 2.56 3.24 | w_dama_x_dama .98 1.48 2.27 2.75 3.48 | w_dama_x_peao 1.32 2.28 f2.98 | w_dama_x_torre 1.32 1.66 2.24 f2.99
w_peao_x_bispo .82 1.96 2.5 f3.11 | w_peao_x_cavalo .95 1.42 2.11 | w_peao_x_dama 1.03 1.87 2.82 | w_peao_x_peao 1.2 | w_peao_x_torre .88 1.9 f2.99
w_rei_x_bispo 1.16 f2.2 | w_rei_x_cavalo .75 1.12 1.6 1.92 2.49 f3.32 | w_rei_x_dama .82 1.57 2.0 f2.82 | w_rei_x_peao .83 1.45 2.23 | w_rei_x_torre 1.07 2.07
w_torre_x_bispo 1.07 1.6 2.1 f3.44 | w_torre_x_cavalo 1.2 2.41 f3.41 | w_torre_x_dama 1.15 2.2 f3.41 | w_torre_x_peao 1.2 2.37 2.91C f3.85 | w_torre_x_torre 1.37 2.2 f3.7''',
'agua': '''
b_bispo_x_torre 1.28 2.04 2.42 | b_cavalo_x_peao 1.75 | b_cavalo_x_bispo 1.6 f2.72 | b_cavalo_x_cavalo 1.42 | b_cavalo_x_torre 1.79
b_dama_x_cavalo 1.21 1.5 | b_dama_x_dama .58 1.12 1.5 1.92 f2.25 | b_dama_x_bispo 1.75 f2.83
b_peao_x_bispo .95 1.7 2.73 | b_peao_x_dama 1.37 1.88 f2.82 | b_peao_x_peao 1.56 2.11 | b_peao_x_torre 1.0 f2.48
b_rei_x_bispo 1.75 2.28 f3.03 | b_rei_x_dama .94 1.37 1.75 f2.66
b_torre_x_bispo 1.28 f3.37 | b_torre_x_cavalo .73 1.92 | b_torre_x_torre .74 f3.03
w_bispo_x_cavalo 2.67 | w_cavalo_x_cavalo .84 1.92 | w_cavalo_x_torre .62 1.75
w_dama_x_cavalo 1.88 | w_dama_x_dama .75 1.21 1.79 2.21 f2.67
w_peao_x_bispo 1.0 1.5 | w_peao_x_cavalo 1.48 | w_peao_x_torre .58 f2.6
w_torre_x_bispo .92 1.5 f3.24 | w_torre_x_cavalo 1.25 2.38 f3.07 | w_torre_x_torre 1.25 1.75 2.62 f2.99
b_bispo_x_bispo 1.5 f2.42 | b_dama_x_torre 1.75W 2.25W | b_peao_x_cavalo 1.17C f1.97
w_bispo_x_dama 1.04 f2.42 | w_bispo_x_torre 1.96 f3.38 | w_cavalo_x_bispo 1.57 f2.25 | w_dama_x_bispo 2.2 f3.72 | w_dama_x_peao 1.38 f3.72 | w_dama_x_torre 1.12W 3.04
w_peao_x_peao 1.3 f2.68 | w_rei_x_bispo 2.0 f2.68 | w_rei_x_cavalo 1.17W | w_torre_x_peao .86C''',
}
LAMINA = {'egito': ('dama', 'rei'), 'selva': ('dama', 'rei'), 'agua': ('dama', 'rei')}

def arma(m, a, v):
    """a peça que ataca e a que se defende dizem o som"""
    L = LAMINA[m]
    if 'bispo' in (a, v): return 'W'
    if a == 'torre': return 'H'
    if v in ('torre', 'peao'): return 'C'
    if a in L and v in L + ('cavalo',) or a == 'cavalo' and v in L: return 'M'
    return 'L' if a in ('peao', 'cavalo') else 'M'

def main():
    fora = {}
    for m, txt in LUTAS.items():
        d = fora[m] = {}
        for bloco in txt.replace('\n', '|').split('|'):
            if not bloco.strip(): continue
            n, *ts = bloco.split(); _, a, _, v = n.split('_'); l = []; fim = 0
            for t in ts:
                if t[0] == 'f': fim = float(t[1:]); continue
                k = t[-1] if t[-1].isalpha() else arma(m, a, v); l.append([float(t.rstrip('MLCHW')), k])
            assert l == sorted(l) and (not fim or fim > l[-1][0]), n
            d[n] = [l, fim] if fim else [l]
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'jogar', 'sons', 'choques.js')
    open(p, 'w').write('// Gerado por ferramentas/choques.py: quando as armas se tocam em cada luta.\nwindow.WAKO_CHOQUES=' + json.dumps(fora, separators=(',', ':')) + ';\n')
    print({m: (len(d), sum(len(x[0]) for x in d.values())) for m, d in fora.items()}, os.path.getsize(p))
main()
