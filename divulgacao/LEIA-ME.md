# Vídeo de divulgação (15 s)

`plantao-15s.mp4`: 1920×1080, 30 fps, H.264 + AAC, −14 LUFS (volume padrão das redes). Não vai para o Git (está no `.gitignore`).

A trilha e os efeitos são sintetizados do zero em `trilha.mjs` (sem amostras de terceiros, então não há problema de direitos autorais).

## Como regravar
1. `npm run build` e `npx next start -p 3004` (o build de produção não mostra o botão "N" do modo de desenvolvimento).
2. Numa pasta temporária: `npm i puppeteer-core`, depois copie os dois scripts para lá.
3. `node gravar.mjs http://localhost:3004 <pasta> <caminho>/assets/fontes`: grava com o Edge e salva `quadros/`, `final.png` e `linha-do-tempo.json` (horário de cada linha do console, tecla, clique e resultado).
4. `node trilha.mjs <corte-inicial> <início-do-cartão-final>`: gera `trilha.wav` com os efeitos no tempo certo.
5. Monte com o ffmpeg: concat dos quadros pelas durações reais, `xfade` de 0,35 s para o `final.png` e `loudnorm=I=-14`.
