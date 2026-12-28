#!/usr/bin/env python3
"""Gera jogar/puzzles/*.json a partir da base aberta do Lichess (CC0).
Uso: pip install zstandard; baixe https://database.lichess.org/lichess_db_puzzle.csv.zst
     (basta o começo do arquivo) e rode: python3 ferramentas/gerar-puzzles.py arquivo.zst"""
import csv,io,json,pathlib,random,sys
import zstandard
POR_NIVEL,POR_BLOCO=4000,250
NIVEIS={'facil':(600,1200),'medio':(1200,1700),'dificil':(1700,2300)}
D=pathlib.Path(__file__).resolve().parent.parent/'jogar/puzzles';D.mkdir(exist_ok=True)
achados={n:[] for n in NIVEIS}
def linhas(f):
    r=zstandard.ZstdDecompressor().stream_reader(f)
    resto=b''
    while True:
        try: b=r.read(1<<20)
        except zstandard.ZstdError: return
        if not b: return
        *ls,resto=(resto+b).split(b'\n')
        for l in ls: yield l.decode()
with open(sys.argv[1],'rb') as f:
    for r in csv.DictReader(linhas(f)):
        nota=int(r['Rating'])
        if int(r['Popularity'])<90 or int(r['NbPlays'])<500 or int(r['RatingDeviation'])>90: continue
        for n,(a,b) in NIVEIS.items():
            if a<=nota<b: achados[n].append([r['PuzzleId'],r['FEN'],r['Moves'],nota,r['Themes']])
random.seed(1);indice={}
for velho in D.glob('*-*.json'): velho.unlink() # dia.json (Puzzle do dia) fica
for n,l in achados.items():
    print(n,len(l),'candidatos')
    l=random.sample(l,min(POR_NIVEL,len(l)));indice[n]=0
    for i in range(0,len(l),POR_BLOCO):
        (D/f'{n}-{i//POR_BLOCO}.json').write_text(json.dumps(l[i:i+POR_BLOCO],separators=(',',':')));indice[n]+=1
(D/'index.json').write_text(json.dumps(indice))
