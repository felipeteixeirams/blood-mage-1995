# Purificar, curativos e custo de magia desfeitos

**Mestre:** [specs](README.md)
**Estágio:** in-progress (OS-1, OS-2 e OS-4 entregues; OS-3 suspensa pelo responsável até a decisão sobre mana)
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1
**Esforço:** —

## Contexto
Purificar aflições, comprar curativo e o custo de magia cobrado pelo HUD (`GameplayHUD.tsx:172-195`) gravam só na store; a `GameScene` reenvia `player.stats` e pode desfazer. Visto só no código.

## Objetivo
Essas três ações valem na partida, e o teto da infecção conta os bônus de vida.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: testar antes e corrigir só o que falhar; o teto da infecção continua em 80%, agora da vida máxima com bônus.

## Fatos técnicos verificados
O mesmo mecanismo foi corrigido para cura, armadura e arma em `src/game/systems/VillageServices.ts`. O teto é `this.stats.maxHp * 0.8` em `Player.ts:1160`. 2026-12-25.

## Escopo
1. Reproduzir cada ação com teste que falha.
2. Para as que falharem, aplicar no Player vivo pelo mesmo caminho de `VillageServices` (purificar e curativos) e, no custo de magia, debitar HP e mana no `player.stats`, sem cobrar duas vezes.
3. Em `Player.ts`, usar `getEffectiveMaxHp() * 0.8` como teto da infecção; a cura do clérigo com infecção para nesse teto.

## Fora de escopo
Preços, valores de custo, duração das aflições.

## Arquivos e contratos
`GameplayHUD.tsx`, `store/gameStore.ts`, `systems/VillageServices.ts`, `objects/Player.ts` (arquivo de risco) e testes.

## Critérios de aceite
- **OS-1** Quando o jogador purifica as aflições, o Player deve permanecer sem elas após o diálogo fechar.
- **OS-2** Quando o jogador compra um curativo, o Player deve manter a quantidade nova após o diálogo fechar.
- **OS-3** Quando o jogador usa uma magia pelo HUD, o Player deve debitar o custo exatamente uma vez.
- **OS-4** Enquanto o jogador está infectado, o Player deve limitar o HP a 80% do máximo efetivo.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| OS-1, OS-2 | e2e dos serviços da vila |
| OS-3 | teste unitário e e2e |
| OS-4 | teste unitário |
