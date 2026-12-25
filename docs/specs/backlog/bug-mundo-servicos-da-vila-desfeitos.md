# Vila: cura do clérigo e armadura do ferreiro são desfeitas

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
"Restaurar HP & Mana" (`GameplayHUD.tsx:703`) e "Upgrade de Armadura" (`:818`) mudam só a cópia da store. A `GameScene` reenvia `player.stats` a cada quadro (`GameScene.ts:1553`), o que desfaz a mudança ao fechar o diálogo; os 50 cristais ficam gastos. Visto só no código.

## Objetivo
Cura, armadura e melhoria de arma valem na partida em andamento, e o nível novo cura até o máximo efetivo.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: incluir também a melhoria de arma e a cura do nível; primeiro reproduzir com teste que falha; corrigir só o que falhar.

## Fatos técnicos verificados
O diálogo pausa a simulação (`isSimulationBlocked`, `activeNPC`), e efeitos React do `PhaserGame.tsx` chamam métodos da cena mesmo pausada (`respawnRequested`). 2026-12-25.

## Escopo
1. **Primeiro:** criar `tests/e2e/village-services.spec.ts`: entrar no Arcade pela store (como `dash-touch.spec.ts`), deixar o jogador invulnerável, definir `player.stats.hp = 40` e `mana = 10`, sem aflições; `setActiveNPC('cleric')`, acionar o botão, "ENCERRAR DIÁLOGO", esperar 30 quadros. Para a armadura: 100 cristais, `setActiveNPC('blacksmith')`, para armadura e para arma. Para o nível: teste unitário com bônus de HP máximo (`GameScene.applyUpgradeChoice`, `GameScene.ts:920`). Rodar e confirmar a falha. Serviço cujo teste passar não se altera.
2. `gameStore.ts`: `villageServiceRequest: 'heal' | 'armor' | 'weapon' | null` e `setVillageServiceRequest`, ao lado de `respawnRequested`; zerar onde este é zerado.
3. Criar `src/game/systems/VillageServices.ts`: `applyVillageService(player, service)`: copia `curatives` e `statusConditions` da store para `player.stats`; `heal`: `hp = player.getEffectiveMaxHp()`, `mana = maxMana`; `armor`: `maxHp += 20`, `hp += 20`; `weapon`: aplica no `player.stats` o mesmo efeito que o botão "Upgrade de Arma" de `GameplayHUD.tsx` aplica hoje à store; depois `setPlayerStats({ ...player.stats })`.
4. `GameScene`: método público que só delega; `PhaserGame.tsx`: efeito que chama e zera o pedido (padrão de `respawnRequested`).
5. `GameplayHUD.tsx`: os botões só fazem o pedido (cristais e sons como hoje).
6. No nível com `hpMaxAdd`, definir `hp = player.getEffectiveMaxHp()`.
7. Docs: em [status-and-feedback](../../gameplay/status-and-feedback.md), registrar que cura e armadura são aplicadas no Player vivo; rodar `pnpm run verify`.

## Fora de escopo
Curativos, purificação, ancião, preços, persistir a armadura entre partidas.

## Arquivos e contratos
`store/gameStore.ts`, `systems/VillageServices.ts` (+ teste), `scenes/GameScene.ts`, `PhaserGame.tsx`, `GameplayHUD.tsx`, o e2e. Ler [risky-files](../../engineering/risky-files.md) antes.

## Critérios de aceite
- **VS-1** Quando o jogador aciona a cura do clérigo, o Player deve ficar com o HP máximo efetivo e a mana máxima.
- **VS-2** Quando o jogador compra a armadura, o Player deve ganhar 20 de `maxHp` e 20 de `hp`.
- **VS-3** Quando o diálogo fecha e a simulação avança 30 quadros, a store deve manter os valores de VS-1 e VS-2.
- **VS-5** Quando o jogador compra a melhoria de arma, o Player deve manter o bônus após o diálogo fechar.
- **VS-6** Quando o nível novo aumenta o HP máximo, o Player deve ficar com o HP máximo efetivo.
- **VS-4** Se há menos de 50 cristais, então o botão de armadura ou de arma deve permanecer desabilitado.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| VS-1, VS-2 | `VillageServices.test.ts` |
| VS-3, VS-4 | `village-services.spec.ts` |
| VS-5 | `VillageServices.test.ts` e `village-services.spec.ts` |
| VS-6 | teste unitário |
