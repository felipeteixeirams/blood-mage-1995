# Relíquia duplicada

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
`equipItem` e `mergeCorpseLoot` (`gameStore.ts`) juntam relíquias sem conferir o `id`. Anotado pela sessão de execução na entrega do renascer (2026-12-24).

## Objetivo
A mesma relíquia nunca ocupa dois espaços.

## Decisões de que depende
Nenhuma ADR. O responsável aprovou corrigir como erro, sem regra nova, em 2026-12-24.

## Fatos técnicos verificados
Lido no código da `main` em 2026-12-24; não executado. Reproduzir com teste que falha antes de corrigir.

## Escopo
Ao equipar ou juntar, manter uma ocorrência por `id`, a mais recente, respeitando o limite de 3 e a ordem atual (antiga primeiro). Ids repetidos já salvos são reduzidos a um na carga.

## Fora de escopo
Balance de relíquias, desbloqueio e substituição por loot (PRG-15).

## Arquivos e contratos
`src/store/gameStore.ts` e teste.

## Critérios de aceite
- **RD-1** Quando uma relíquia já equipada é equipada de novo, o gameStore deve manter uma única ocorrência dela.
- **RD-2** Quando o corpo e o jogador têm a mesma relíquia, o gameStore deve juntar em uma única ocorrência.
- **RD-3** Se os ids salvos têm repetição, então o gameStore deve carregar cada relíquia uma vez.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RD-1 | teste do store |
| RD-2 | teste do store |
| RD-3 | teste do store |
