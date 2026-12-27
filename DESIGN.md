# DESIGN: monitor-status

Preset base: `escuro-produto` (skill web-design).

## Tokens (`src/app/globals.css`, `@theme`)
| Token | Valor | Uso |
|---|---|---|
| fundo | #08090c | página |
| superficie / superficie-2 | #111317 / #1a1c22 | cards / hover |
| linha / linha-forte | #ffffff14 / #ffffff24 | bordas finas |
| texto / texto-2 / texto-3 | #eef0f4 / #9aa0ad / #6b7080 | principal / secundário / rótulos |
| acento | #3dd68c | verde terminal: status "no ar", sparkline, rótulos das etapas |
| falha | #f0364b | só para falha (ponto, barra, selo "fora do ar") |
| aviso | #f5c518 | só para dia entre 95% e 99,5% |
| vazio | #22252c | dia sem dados |

Vermelho e amarelo são **cores de estado**, não acentos: só aparecem quando os dados pedem.

## Tipografia
- Geist (títulos e corpo, peso 500–600, tracking -0.02 a -0.03em nos títulos).
- Geist Mono para números, URLs, rótulos e legendas. Números com `tabular-nums` para não "pular" ao atualizar.

## Decisões
- Título do topo é o próprio estado (frase com ícone, ver abaixo): a resposta vem antes de qualquer gráfico.
- Painel de resumo à direita com dados reais (uptime, latência, incidentes): faz o papel do "produto no hero".
- Barras de 90 dias no desktop e 30 no celular (90 barras ficam finas demais em 375 px).
- Sparkline com os últimos 90 testes e tracinho vermelho em cada falha.
- "Como funciona" no fim, para quem chega pelo LinkedIn entender a arquitetura em 10 segundos.

## Ícones e personalidade (atualizado em 26/12/2026)
- Ícones: **Phosphor, peso duotone** (`@phosphor-icons/react/ssr`), escolhidos no phosphoricons.com. O duotone tem uma camada a 20% de opacidade que dá profundidade no fundo escuro sem parecer clip-art. Todos os ícones herdam `currentColor` e ficam no acento, no aviso ou na falha.
- Emojis saíram da interface: cada sistema operacional desenha um emoji diferente, e eles brigavam com o visual técnico. A personalidade continua nas frases e no ícone que muda com a hora.
- Serviços mostram o **favicon real** num quadrado de 36 px, com o ponto de estado no canto (mostra o produto de verdade, não um ícone genérico).
- Título do topo muda com o estado e a hora: SunHorizon de manhã, Coffee à tarde, CloudMoon à noite, MoonStars de madrugada, Siren quando há falha. Frases em `src/data/site.ts`, mapa em `src/components/Icones.tsx`.
- Latência: Lightning até 300 ms, Gauge até 1 s, Hourglass acima, XCircle sem resposta.
- Tom leve e direto ("E o seu site, tá no ar?"), sem cara de anúncio.

## Animações
- Uma vez só: entrada em cascata no topo, barras crescendo, sparkline sendo traçada, números contando até o valor, seções aparecendo ao rolar, ícone do resultado surgindo.
- Contínuas e discretas (pedido do usuário): ponto de status "respirando" (anel que expande), eco no último ponto de cada sparkline, linha do minuto enchendo sob o cabeçalho e contagem "próximo teste em X s".
- Hover: ícones balançam ou giram de leve (`.acenar`).
- Curva `cubic-bezier(0.22, 1, 0.36, 1)`, sem bounce. Tudo desligado com `prefers-reduced-motion`.

## Console ao vivo e prévia (26/12/2026)
- O console no topo é o único movimento em loop além da respiração dos pontos: digita `GET host`, mostra reticências pelo tempo proporcional à latência real e responde com ms + ícone. Com `prefers-reduced-motion`, mostra o último ciclo parado.
- Imagem OG (1200×630): mesma paleta e fontes da página, estado geral à esquerda (uptime e latência grandes) e lista de serviços com mini gráfico à direita. Texto curto o bastante para não quebrar linha.

## Proibições
- Segundo acento além do verde.
- Movimento contínuo chamativo (piscar, tremer, girar): o loop tem que ser lento e sutil.
- Número que não vem do banco (nada de uptime "de exemplo").
