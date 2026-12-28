#!/usr/bin/env python3
"""Gera aprender/trilhas/*.json (exercícios por tema) a partir da base aberta do Lichess (CC0).
Uso: pip install zstandard chess; baixe https://database.lichess.org/lichess_db_puzzle.csv.zst
     (os primeiros 100 MB bastam) e rode: python3 ferramentas/gerar-trilhas.py arquivo.zst
Os nomes e textos das trilhas ficam em aprender/trilhas.js. NÃO regerar depois de publicado: o progresso
das pessoas é guardado pela posição do exercício na lista. Para crescer, acrescente etapas no fim."""
import csv,json,pathlib,random,sys
import chess,zstandard
ETAPAS,POR_ETAPA=12,10
# trilha: (temas que servem, nota mínima, nota máxima, máximo de lances da solução, temas que não podem aparecer)
SEM_MATE=['mate']
TRILHAS={
 'mate1':(['mateIn1'],500,1300,1,[]),'solta':(['hangingPiece'],550,1400,2,SEM_MATE),'ultima':(['backRankMate'],600,1500,3,[]),
 'garfo':(['fork'],650,1550,2,SEM_MATE),'cravada':(['pin'],750,1650,2,SEM_MATE),'espeto':(['skewer'],700,1600,3,SEM_MATE),
 'promocao':(['promotion'],700,1600,3,SEM_MATE),'mate2':(['mateIn2'],700,1600,2,[]),
 'descoberto':(['discoveredAttack'],900,1800,3,SEM_MATE),'xequedesc':(['discoveredCheck'],900,1800,3,[]),'duplo':(['doubleCheck'],900,1900,4,[]),
 'sufocado':(['smotheredMate'],650,1600,4,[]),'padroes':(['anastasiaMate','arabianMate','operaMate','hookMate','bodenMate','epauletteMate','swallowstailMate','morphysMate'],800,1700,3,[]),
 'presa':(['trappedPiece'],1000,1900,3,SEM_MATE),'defensor':(['capturingDefender'],1000,1900,3,SEM_MATE),'desvio':(['deflection'],1000,1900,3,SEM_MATE),
 'atracao':(['attraction'],1050,1950,3,SEM_MATE),'f7':(['attackingF2F7'],850,1800,3,[]),'roque':(['kingsideAttack'],1000,1900,3,[]),
 'peoes':(['pawnEndgame'],900,1900,4,[]),'torres':(['rookEndgame'],950,1950,4,SEM_MATE),
 'mate3':(['mateIn3'],1100,2000,3,[]),'sacrificio':(['sacrifice'],1200,2100,4,SEM_MATE),'intermezzo':(['intermezzo'],1200,2100,3,SEM_MATE),
 'raiox':(['xRayAttack'],1000,2000,4,[]),'defesa':(['defensiveMove'],1200,2100,3,[]),'linhas':(['clearance','interference'],1200,2100,3,SEM_MATE),
 'silencioso':(['quietMove'],1300,2200,3,SEM_MATE),'zugzwang':(['zugzwang'],1200,2200,4,[]),'mate4':(['mateIn4'],1400,2300,4,[]),
}
R=pathlib.Path(__file__).resolve().parent.parent;D=R/'aprender/trilhas';D.mkdir(exist_ok=True)
def linhas(f):
    r=zstandard.ZstdDecompressor().stream_reader(f);resto=b''
    while True:
        try: b=r.read(1<<22)
        except zstandard.ZstdError: return
        if not b: return
        *ls,resto=(resto+b).split(b'\n')
        for l in ls: yield l.decode()
usados={p[0] for p in json.loads((R/'jogar/puzzles/dia.json').read_text())} # o Puzzle do dia não pode aparecer antes da hora
base=[]
with open(sys.argv[1],'rb') as f:
    for r in csv.DictReader(linhas(f)):
        if int(r['Popularity'])>=92 and int(r['NbPlays'])>=1000 and int(r['RatingDeviation'])<=90 and r['PuzzleId'] not in usados:
            base.append((r['PuzzleId'],r['FEN'],r['Moves'],int(r['Rating']),set(r['Themes'].split())))
def confere(p):
    b=chess.Board(p[1])
    for u in p[2].split():
        m=chess.Move.from_uci(u);assert m in b.legal_moves,p;b.push(m)
    if 'mate' in p[4]: assert b.is_checkmate(),p
random.seed(7);cand={}
for n,(temas,a,z,mx,nao) in TRILHAS.items():
    cand[n]=[p for p in base if p[4]&set(temas) and a<=p[3]<z and len(p[2].split())<=mx*2 and not p[4]&set(nao)]
for n in sorted(cand,key=lambda n:len(cand[n])): # os temas mais raros escolhem primeiro
    _,a,z,_,_=TRILHAS[n];sai=[];sobra=[p for p in cand[n] if p[0] not in usados];passo=(z-a)/ETAPAS
    for k in range(ETAPAS):
        meio=a+passo*(k+.5);faixa=[p for p in sobra if abs(p[3]-meio)<=passo/2]
        # faixa com poucos exercícios: completa com os de nota mais próxima
        if len(faixa)<POR_ETAPA: faixa=sorted(sobra,key=lambda p:abs(p[3]-meio))[:POR_ETAPA]
        e=random.sample(faixa,POR_ETAPA);ids={p[0] for p in e};usados|=ids;sobra=[p for p in sobra if p[0] not in ids];sai+=e
    sai.sort(key=lambda p:p[3])
    for p in sai: confere(p)
    (D/f'{n}.json').write_text('[\n'+',\n'.join(json.dumps(list(p[:4]),separators=(',',':')) for p in sai)+'\n]\n')
    print(f'{n:11}{len(cand[n]):6} candidatos  {len(sai)} exercícios  nota {sai[0][3]} a {sai[-1][3]}')
