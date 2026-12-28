#!/usr/bin/env python3
"""Gera jogar/puzzles/dia.json: a fila do Puzzle do dia, tirada dos puzzles que já estão em jogar/puzzles/.
O item 0 é o puzzle nº 1 (23/12/2026, uma quarta) e cada dia usa o seguinte; no fim, a fila recomeça.
Segunda é o dia mais fácil e domingo o mais difícil. NÃO rode de novo depois de publicado: mudaria o puzzle
de hoje no meio do dia. Para aumentar a fila, acrescente itens no fim do arquivo."""
import json,pathlib,random,sys
D=pathlib.Path(__file__).resolve().parent.parent/'jogar/puzzles'
if (D/'dia.json').exists() and '--refazer' not in sys.argv: sys.exit('dia.json já existe; veja o aviso no começo deste arquivo.')
SEMANAS=104
FAIXAS=[(700,900),(850,1050),(950,1150),(1050,1250),(1150,1350),(1300,1500),(1400,1650)] # segunda a domingo
todos=[p for a in sorted(D.glob('*-*.json')) for p in json.loads(a.read_text())]
# 2 ou 3 lances de quem joga: dá para errar e acertar, e cabe numa linha de quadradinhos
todos=[p for p in todos if len(p[2].split()) in (4,6)]
random.seed(2026);random.shuffle(todos)
usados=set();fila=[]
for i in range(SEMANAS*7):
    a,b=FAIXAS[(i+2)%7]
    p=next(p for p in todos if a<=p[3]<b and p[0] not in usados)
    usados.add(p[0]);fila.append(p)
(D/'dia.json').write_text('[\n'+',\n'.join(json.dumps(p,separators=(',',':')) for p in fila)+'\n]\n')
print(len(fila),'dias')
