# Desmaio infectado sem saída

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Infecção bloqueia a regeneração que acorda o jogador; `useCurativeItem` regrava um snapshot antigo. Evidência completa: [CMB-03, PRG-04](discovery-docs-auditoria-experiencia/02-combate.md).

## Objetivo
Nenhum estado deixa o jogador preso.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Desmaiado e infectado regenera 1% do HP máximo por segundo (metade do normal); o uso de curativo parte do estado atual da store; HP 0 por qualquer custo ou dano sempre leva a desmaio ou morte.

## Fora de escopo
Chance de infecção e de outros status.

## Arquivos e contratos
`src/game/objects/Player.ts`, `src/game/systems/ScavengingSystem.ts`.

## Critérios de aceite
- **DI-1** Enquanto desmaiado e infectado, o Player deve regenerar 1% do HP máximo por segundo.
- **DI-2** Quando um antibiótico é usado durante o desmaio, o Player deve consumir o item e remover a infecção.
- **DI-3** Se o HP chega a 0, então o Player deve entrar em desmaio ou morte definitiva.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| DI-1 | teste unitário |
| DI-2 | teste unitário |
| DI-3 | teste unitário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
