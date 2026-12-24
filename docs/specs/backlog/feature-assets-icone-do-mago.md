# Novo ícone: busto do mago

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
O ícone atual é uma composição de formas simples que não representa o jogo.

## Objetivo
Ícone do app, da aba e do atalho com o busto do mago (proposta A, escolhida em 2026-12-24).

## Decisões de que depende
Nenhuma ADR.

## Fatos técnicos verificados
O recorte x=14, y=14, 40x36 de `public/assets/sprites/player/bloodmage.png` contém o busto do mago (renderizado em 2026-12-24). `pngjs` já é dependência de desenvolvimento.

## Escopo
`scripts/generate-icons.cjs` gera os PNGs a partir do sprite, com escala sem suavização. Composição em base 512: fundo `#0d0508` com gradiente radial centrado em (256,240), `#8b1018` no raio 30, `#3a070d` em 55%, `#0d0508` no raio 300; recorte desenhado em 400x360 na posição (56,96); moldura `#c8912e` de 14 px em (22,22,468,468) e `#5a3a0c` de 6 px em (36,36,440,440). Variante maskable: sem moldura, busto a 70% e centralizado.

Saídas em `public/`: `icon-96.png`, `icon-192.png`, `icon-512.png`, `icon-192-maskable.png`, `icon-512-maskable.png`, `apple-touch-icon.png` (180), `favicon.png` (48). `index.html` passa a usar as duas últimas; `favicon.svg` é removido.

## Fora de escopo
Logo da tela de título, capturas e demais correções do manifest (spec de PWA).

## Arquivos e contratos
`scripts/generate-icons.cjs` (novo), `public/`, `index.html`, `vite.config.ts` (`includeAssets`), `public/manifest.webmanifest` só se algum ícone listado mudar de nome.

## Critérios de aceite
- **IC-1** Quando o script roda, o gerador deve criar os sete PNGs nos tamanhos listados.
- **IC-2** O `index.html` deve apontar para `favicon.png` e `apple-touch-icon.png`.
- **IC-3** Onde o ícone é maskable, o busto deve ficar dentro do círculo central de 80% do lado.
- **IC-4** Se um PNG gerado está corrompido, então `verify-assets` deve falhar.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| IC-1 | executar o script e conferir os cabeçalhos |
| IC-2 | leitura do `index.html` e build |
| IC-3 | inspeção visual das imagens |
| IC-4 | checagem de binários já existente |

Instalação no celular: playtest humano.
