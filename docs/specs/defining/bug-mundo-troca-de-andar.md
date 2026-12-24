# Congelamento e acúmulo na troca de andar

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Ao trocar de andar as factories removem texturas em uso (`reading 'resolution'`) e o cenário anterior não é destruído. Evidência completa: [PRG-01, PRG-05](discovery-docs-auditoria-experiencia/03-progressao.md).

## Objetivo
A partida atravessa andares sem travar nem acumular objetos.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
As factories `DungeonDetailFactory`, `SafeHouseDetailFactory`, `TerrainDetailFactory` e `ProceduralForestGenerator` só assam textura cuja chave não existe; um `FloorScope` registra e destrói tudo que o andar cria; tochas são criadas por andar em `buildDungeonMap`.

## Fora de escopo
Mudar geração de mapa, arte ou chunk streaming.

## Arquivos e contratos
As quatro factories, `src/game/systems/FloorScope.ts` (novo), `DungeonFlowController.ts`, `DungeonGenerator.ts`, `GameScene.ts`. Atualizar o caso em `docs/troubleshooting/`.

## Critérios de aceite
- **TA-1** Quando o jogador troca de andar 10 vezes em Arcade, o jogo deve continuar renderizando sem `pageerror`.
- **TA-2** Quando a Campanha percorre todas as zonas, o jogo deve continuar renderizando sem `pageerror`.
- **TA-3** Quando o andar muda, o GameScene deve destruir os sprites, armadilhas e barris do andar anterior.
- **TA-4** Quando o andar muda, as tochas devem ficar dentro das salas do andar atual.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| TA-1 | smoke |
| TA-2 | smoke |
| TA-3 | contagem de objetos: andar 10 ≤ 1,2× andar 1 |
| TA-4 | teste unitário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
