Bibliotecas usadas para montar o vídeo da partida no navegador. São baixadas só quando a pessoa pede o vídeo.

- `mediabunny.js`: pacote npm `mediabunny` 1.66.8 (`dist/bundles/mediabunny.min.mjs`), licença MPL-2.0, sem alterações. https://github.com/Vanilagy/mediabunny
- `aac-encoder.js`: pacote npm `@mediabunny/aac-encoder` 1.66.8 (`dist/bundles/mediabunny-aac-encoder.min.mjs`), licença MPL-2.0. Contém o codificador AAC do FFmpeg (LGPL 2.1 ou posterior, https://ffmpeg.org). Única alteração: `from"mediabunny"` virou `from"./mediabunny.js"`. Só é baixado em navegadores que não gravam AAC sozinhos.
