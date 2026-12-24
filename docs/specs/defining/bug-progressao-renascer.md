# Renascer não faz nada

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
A morte muda `gameState` para `menu`, desmonta o Phaser e o pedido de renascer nunca é consumido. Evidência completa: [PRG-03, TEC-02](discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
Morrer leva a uma continuação que funciona.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Na morte o Phaser continua montado (`gameState: 'dead'`). Campanha: "Renascer na Vila" chama `respawnPlayer()` e retoma física, música e pausa. Arcade: o botão vira "Nova partida". Menu e início zeram `gameOverStats` e `respawnRequested`.

## Fora de escopo
Salvar a partida, animação de morte e mudar a penalidade atual.

## Arquivos e contratos
`src/App.tsx`, `src/store/gameStore.ts`, `src/game/PhaserGame.tsx`, `src/components/GameOverModal.tsx`, `GameScene.ts`. O critério UI-2 da spec `bug-ui-fora-do-react-e-codigo-morto` deve ser ajustado.

## Critérios de aceite
- **RN-1** Quando o jogador toca "Renascer na Vila" na Campanha, o GameScene deve colocá-lo na Safe House com HP cheio.
- **RN-2** Onde o modo é Arcade, a tela de morte deve oferecer "Nova partida" no lugar de renascer.
- **RN-3** Quando uma partida nova começa, a tela de morte anterior deve estar fechada.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RN-1 | teste de integração e smoke |
| RN-2 | teste do componente |
| RN-3 | smoke |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
