# UI-05: dica e aviso de conquista cobrem janelas

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
A dica "Aprenda o ritual" (`src/components/GameplayHUD.tsx:531-544`, `z-[110]`) e o `AchievementToast` (`src/components/hud/AchievementToast.tsx:35`, `z-[300]`) ficam no mesmo contexto de empilhamento do HUD (`GameplayHUD.tsx:194`, `z-20`) e não olham se há janela aberta. Cobrem as janelas do próprio HUD (Ajustes Rápidos, `z-50`, linha 309; loja de NPC, linha 662; diálogo, `DialogueModal.tsx:167`; recordes, `RecordsDisplay.tsx:57`). As janelas de `App.tsx` já ficam por cima do HUD.

## Objetivo
Com uma janela aberta, nem a dica nem o aviso aparecem; o aviso é adiado, não perdido.

## Decisões de que depende
Nenhuma ADR.

## Fatos técnicos verificados
Em 814x414, com os Ajustes Rápidos abertos, a dica e o aviso aparecem sobre as opções (Chromium, 2026-12-25). Com o inventário aberto (janela de `App.tsx`), não aparecem por cima.

## Escopo
1. Exportar `hasOpenWindow` de `src/game/systems/PlayerInputSystem.ts:37` (sem mudar o corpo).
2. `GameplayHUD.tsx`: `const windowOpen = useGameStore(hasOpenWindow);` e renderizar a dica só com `activeTip && !windowOpen`. Não chamar `setActiveTip`.
3. `AchievementToast.tsx`: ler `windowOpen` do mesmo modo. Um efeito guarda a notificação nova em `visibleItem`; outro, dependente de `[visibleItem, windowOpen]`, só com `visibleItem` e sem janela, agenda `setVisibleItem(null)` em 4500 ms e limpa o timer no retorno. Com `windowOpen`, retornar `null`. Conquista nova substitui a pendente (como hoje).

## Fora de escopo
Posição ou tamanho da dica e do aviso, a sobreposição deles sobre o HUD sem janela aberta, quando a dica é criada ou apagada, `z-index`.

## Arquivos e contratos
`src/game/systems/PlayerInputSystem.ts`, `src/components/GameplayHUD.tsx`, `src/components/hud/AchievementToast.tsx`, teste novo `src/components/hud/AchievementToast.test.tsx`, `tests/e2e/` (novo `hud-overlays.spec.ts`), `docs/ui/hud.md`.

## Critérios de aceite
- **AV-1** Enquanto há janela aberta segundo `hasOpenWindow`, o GameplayHUD deve ocultar a dica.
- **AV-2** Quando a última janela fecha com `activeTip` preenchida, o GameplayHUD deve exibir a dica.
- **AV-3** Enquanto há janela aberta, o AchievementToast deve ficar oculto.
- **AV-4** Quando a última janela fecha com um aviso pendente, o AchievementToast deve exibi-lo por 4500 ms.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AV-1, AV-2 | Playwright: abrir e fechar os Ajustes Rápidos com `activeTip` definida |
| AV-3, AV-4 | `AchievementToast.test.tsx` com timers falsos |
