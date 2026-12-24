# Ataque básico não dispara e drena vida

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
`castBloodBolt` cobra HP e `GameScene.update` só cria o projétil se a mana cair; o pool de projéteis não recicla. Evidência completa: [CMB-01, CMB-07, PRG-02](discovery-docs-auditoria-experiencia/02-combate.md).

## Objetivo
O jogador ataca sem perder vida.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Disparo sinalizado por `player.pendingBoltShot`, consumido em `GameScene.update`; custo zero; `Projectile` volta ao pool em toda saída (flag `released`, sem anular `onExpired`).

## Fora de escopo
Dano, cadência, custo das outras magias e destino da mana.

## Arquivos e contratos
`src/game/objects/Player.ts`, `src/game/scenes/GameScene.ts`, `src/game/objects/Projectile.ts`, `src/data/spells.json` (custo do `blood_bolt` = 0), `DungeonFlowController.ts` (liberar em vez de destruir).

## Critérios de aceite
- **AB-1** Quando há inimigo ao alcance e sem parede, o ataque básico deve criar um projétil por conjuração.
- **AB-2** O ataque básico deve manter o HP e a mana do jogador inalterados.
- **AB-3** Quando 500 disparos ocorrem em sequência, o pool deve criar no máximo a sua capacidade em projéteis.
- **AB-4** Quando o andar muda, os inimigos à distância devem continuar capazes de disparar.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AB-1 | teste unitário |
| AB-2 | teste unitário |
| AB-3 | teste do pool |
| AB-4 | smoke e teste do pool |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
