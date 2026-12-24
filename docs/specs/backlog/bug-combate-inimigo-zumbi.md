# Inimigo vivo com HP negativo

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Dano contínuo e armadilhas ignoram o retorno de `takeDamage`. Evidência completa: [CMB-02](../defining/discovery-docs-auditoria-experiencia/02-combate.md).

## Objetivo
Todo inimigo sem vida morre e conta.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Criar `applyEnemyDamage({enemy, amount, source})`, que chama `handleEnemyDeath` quando o dano mata, e usá-lo em dano contínuo, armadilhas, barris e magias; dano contínuo não toca som nem flash de golpe.

## Fora de escopo
Balance de dano e de status.

## Arquivos e contratos
`src/game/systems/EnemyDeath.ts` (novo), `StatusEffectSystem.ts`, `CollisionHandlers.ts`, `PlayerSkillSystem.ts`. `src/game/objects/Enemy.ts` (arquivo de risco; liberado pelo responsável em 2026-12-24): apenas a opção `isDamageOverTime` em `takeDamage`, que suprime som e flash do golpe.

## Critérios de aceite
- **IZ-1** Quando dano contínuo leva o HP de um inimigo a 0 ou menos, o jogo deve matá-lo no mesmo tick.
- **IZ-2** Quando um inimigo morre por qualquer fonte, o jogo deve conceder XP uma única vez.
- **IZ-3** Quando o último inimigo morre por dano contínuo, o portal deve abrir.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| IZ-1 | teste unitário |
| IZ-2 | teste unitário |
| IZ-3 | teste unitário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Referências
[auditoria](../defining/discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
