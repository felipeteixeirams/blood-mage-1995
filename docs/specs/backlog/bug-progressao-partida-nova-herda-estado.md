# Partida nova herda o estado da anterior

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
A store não é reiniciada ao começar Arcade ou Campanha: status, curativos, corpo pendente, arma e armadura passam para a partida nova ([PRG-16](../defining/discovery-docs-auditoria-experiencia/03-progressao.md)). Anotado pela sessão de execução na entrega do renascer (2026-12-24).

## Objetivo
Toda partida nova começa limpa.

## Decisões de que depende
Nenhuma ADR. O responsável aprovou corrigir como erro, sem regra nova, em 2026-12-24.

## Fatos técnicos verificados
Lido no código da `main` em 2026-12-24; não executado. Reproduzir com teste que falha antes de corrigir.

## Escopo
Uma ação `startRun()` na store, chamada por Nova Campanha, Arcade e "Nova partida", que repõe status, curativos, corpo pendente, arma, armadura e os demais campos de `playerStats` aos valores iniciais. Relíquias equipadas continuam vindo do armazenamento.

## Fora de escopo
O botão "Continuar", salvamento de partida (PRG-19), talentos, cristais, prestígio, conquistas e códice.

## Arquivos e contratos
`src/store/gameStore.ts`, `src/App.tsx` e teste.

## Critérios de aceite
- **PN-1** Quando uma partida nova começa, o gameStore deve zerar os status negativos.
- **PN-2** Quando uma partida nova começa, o gameStore deve repor os curativos iniciais.
- **PN-3** Quando uma partida nova começa, o gameStore deve remover arma, armadura e corpo pendente.
- **PN-4** Quando uma partida nova começa, o gameStore deve manter as relíquias salvas.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PN-1 | teste do store |
| PN-2 | teste do store |
| PN-3 | teste do store |
| PN-4 | teste do store |
