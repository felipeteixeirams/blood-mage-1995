# Relíquia de loot vale só na partida

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
Uma relíquia achada no chão ocupa um dos 3 espaços, expulsa a mais antiga e grava o id `loot_...`; ao recarregar, ela some e a original também ([PRG-15](../defining/discovery-docs-auditoria-experiencia/03-progressao.md)).

## Objetivo
O loot nunca altera as relíquias escolhidas do catálogo.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável em 2026-12-24: vale só na partida, em um espaço extra temporário; um novo achado substitui o anterior.

## Fatos técnicos verificados
Os do achado citado (commit `615960f`) e o relato da sessão de execução. Reproduzir com teste que falha antes de corrigir.

## Escopo
- `equipment` ganha um espaço temporário de relíquia; toda relíquia de loot vai para ele, mesmo havendo vaga entre os 3, e substitui a anterior.
- O efeito dela soma ao das 3 do catálogo.
- Ela não é gravada no armazenamento e some ao começar partida nova.
- Morte e recuperação do corpo a levam junto; no conflito fica a mais recente.
- O inventário a mostra identificada como temporária, com opção de remover.

## Fora de escopo
Rebaixamento de arma e armadura, balance e relíquias do catálogo.

## Arquivos e contratos
`src/store/gameStore.ts`, `src/types/game.ts`, `src/components/InventoryModal.tsx` e testes.

## Critérios de aceite
- **RL-1** Quando o jogador pega uma relíquia de loot, o gameStore deve colocá-la no espaço temporário.
- **RL-2** Quando o jogador pega uma relíquia de loot, o gameStore deve manter as relíquias do catálogo inalteradas.
- **RL-3** O gameStore deve gravar no armazenamento apenas relíquias do catálogo.
- **RL-4** Quando uma partida nova começa, o gameStore deve esvaziar o espaço temporário.
- **RL-5** Quando o jogador recupera o corpo, o gameStore deve restaurar a relíquia temporária mais recente.
- **RL-6** Enquanto há relíquia temporária, o InventoryModal deve exibi-la como temporária.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RL-1 a RL-5 | teste do store |
| RL-6 | teste do componente |
