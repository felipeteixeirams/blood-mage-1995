# Cada partida deixa um jogo Phaser vivo

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
`PhaserGame.tsx` para o loop antes de `destroy(true)`, que então nunca executa. Evidência completa: [TEC-01](discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
Sair da partida libera a memória.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Chamar só `destroy(true)`; se o loop estiver parado, forçar um passo para concluir a destruição; um `teardown()` idempotente na `GameScene`.

## Fora de escopo
Menu, ajustes e recordes que criam seus próprios `Phaser.Game`.

## Arquivos e contratos
`src/game/PhaserGame.tsx`, `src/game/scenes/GameScene.ts`.

## Critérios de aceite
- **PD-1** Quando o jogador sai da partida, o PhaserGame deve destruir o jogo e executar o `shutdown` da cena.
- **PD-2** Quando 20 ciclos menu e partida ocorrem, o navegador não deve emitir aviso de contexto WebGL.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PD-1 | smoke |
| PD-2 | smoke |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
