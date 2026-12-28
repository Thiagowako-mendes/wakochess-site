# Stockfish 18 (motor da análise de partida)

Programa livre e independente, distribuído **sem alterações** sob a licença GNU GPL versão 3 (texto completo em `LICENSE-GPL-3.0.txt`). Sem nenhuma garantia.

- Arquivos: `stockfish-18-lite-single.js` e `stockfish-18-lite-single.wasm`, do pacote npm `stockfish` 18.0.8.
- Autores: equipe do Stockfish (https://github.com/official-stockfish/Stockfish). Versão para navegador: Nathan Rugg e Chess.com, LLC (https://github.com/nmrugg/stockfish.js). Rede neural de Linmiao Xu.
- **Código-fonte desta versão**: https://github.com/nmrugg/stockfish.js/archive/refs/tags/v18.0.8.tar.gz

O jogo abre o Stockfish num processo separado (Web Worker) e conversa com ele só por mensagens de texto do protocolo UCI. Ele é baixado apenas quando a pessoa pede a primeira análise.

Ao trocar de versão: atualizar os links acima, o nome dos arquivos em `../analise.js` e o nome do cache `MOTOR` em `../../sw.js`.
