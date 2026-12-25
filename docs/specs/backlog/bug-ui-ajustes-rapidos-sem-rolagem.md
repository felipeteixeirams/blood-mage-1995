# UI-03: Ajustes Rápidos sem rolagem em tela baixa

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
O quadro do painel (`src/components/GameplayHUD.tsx:309-311`) é centralizado num overlay `fixed inset-0 flex items-center` e não tem altura máxima nem `overflow`. Medido em 814x414: quadro com 604 px, topo em y=-95; título, X e "FECHAR CONFIGS" ficam fora da tela.

## Objetivo
O painel cabe na tela e rola até o último item.

## Decisões de que depende
Nenhuma ADR.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Com as classes do Escopo, o quadro fica com y=16, altura 382 e conteúdo rolável de 597 px | protótipo em cópia do projeto, Chromium 814x414 | 2026-12-25 |

## Escopo
No quadro interno (`div` com `p-5 max-w-sm w-full`, linha 310), acrescentar `max-h-full overflow-y-auto touch-pan-y [&>*]:shrink-0`.

## Fora de escopo
Reordenar, redimensionar ou remover opções; o overlay externo; outras janelas.

## Arquivos e contratos
`src/components/GameplayHUD.tsx`; `tests/e2e/` (arquivo novo `quick-settings-mobile.spec.ts`).

## Critérios de aceite
- **AR-1** Enquanto os Ajustes Rápidos estão abertos em 814x414, o quadro deve ficar inteiro dentro da janela.
- **AR-2** Quando o jogador rola o quadro até o fim, o GameplayHUD deve exibir o botão "FECHAR CONFIGS" dentro do quadro.
- **AR-3** Quando o jogador toca em "FECHAR CONFIGS", o GameplayHUD deve fechar o painel.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AR-1, AR-2, AR-3 | Playwright, viewport 814x414 com `hasTouch`, URL `?frame=0` |
| AR-2 com o dedo | não validado sem playtest humano no iPhone (PWA) |
