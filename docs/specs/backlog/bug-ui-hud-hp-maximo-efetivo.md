# HUD: máximo de HP sem relíquia do catálogo e prestígio

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
O jogo cura até `Player.getEffectiveMaxHp()` (`Player.ts:305-308`: `stats.maxHp` + relíquia do catálogo + prestígio), mas o HUD mostra `stats.maxHp` (`hud/PlayerStatus.tsx:96,178`), o ferreiro também (`GameplayHUD.tsx:832`) e o Inventário soma só a relíquia (`InventoryModal.tsx:224`). Visto no código; não reproduzido.

## Objetivo
Todo máximo de HP do jogador exibido é o efetivo.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: o máximo exibido inclui relíquia e prestígio; primeiro reproduzir com teste que falha; corrigir só o que falhar.

## Fatos técnicos verificados
Catálogo: `coracao_abissal` dá `maxHpBonus` 40 (`data/relics.json:51`); prestígio: `dark_vitality * 8` (`gameStore.ts` `getPrestigeModifiers`). A relíquia de loot já está em `stats.maxHp` (`Player.syncTemporaryRelicHp`). 2026-12-25.

## Escopo
1. **Primeiro:** criar `src/components/hud/PlayerStatus.test.tsx` (e caso no teste do Inventário) com `maxHp` 100, `coracao_abissal` e `dark_vitality` 2; esperado 156. Rodar e confirmar a falha. O que passar não se altera.
2. Em `gameStore.ts`, exportar `selectEffectiveMaxHp(state)` = `Math.max(10, playerStats.maxHp + (getRelicModifiers().maxHpBonus ?? 0) + getPrestigeModifiers().bonusMaxHp)`.
3. Usá-lo em `PlayerStatus` (número, barra e limiar crítico de 25%), no rótulo "Atual" do ferreiro e no Inventário.
4. Docs: `docs/ui/hud.md`.

## Fora de escopo
Fórmulas de cura, sangramento, veneno, infecção, vinheta/zumbido e level up (este em [serviços da Vila](bug-mundo-servicos-da-vila-desfeitos.md)); `Player.ts`; barra de inimigos.

## Arquivos e contratos
`store/gameStore.ts`, `hud/PlayerStatus.tsx`, `GameplayHUD.tsx`, `InventoryModal.tsx`, testes e `docs/ui/hud.md`.

## Critérios de aceite
- **HP-1** Enquanto há relíquia do catálogo ou prestígio com bônus de HP, o HUD React deve exibir o máximo efetivo.
- **HP-2** Enquanto há esses bônus, a barra de HP deve usar o máximo efetivo como 100%.
- **HP-3** Enquanto há esses bônus, o Inventário e o ferreiro devem exibir o mesmo máximo do HUD.
- **HP-4** Se não há bônus, então o HUD deve exibir `stats.maxHp`.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| HP-1, HP-2, HP-4 | `PlayerStatus.test.tsx` |
| HP-3 | teste do Inventário; e2e do ferreiro em [serviços da Vila](bug-mundo-servicos-da-vila-desfeitos.md) ou teste de componente |
