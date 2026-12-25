# UI-01: ESC fecha "Skills no HUD"

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
O painel "SKILLS NO HUD" guarda a abertura em estado local (`src/components/hud/SkillPresetEditor.tsx:33`). Por isso `closeTopWindow` e `hasOpenWindow` (`src/game/systems/PlayerInputSystem.ts:12-57`) não o veem, e o ESC pausa o jogo com o painel aberto.

## Objetivo
O painel conta como janela: ESC o fecha sem pausar.

## Decisões de que depende
Nenhuma ADR. O responsável decidiu em 2026-12-25 que ESC fecha o painel (revoga a decisão anterior de que não fechava).

## Fatos técnicos verificados
Código lido em 2026-12-25 (referências acima). Nenhum documento de `docs/` afirma que o ESC não fecha o painel.

## Escopo
1. `src/store/gameStore.ts`: criar `isSkillEditorOpen: boolean` (inicial `false`) e `setSkillEditorOpen(isOpen: boolean)`, ao lado de `isQuickSettingsOpen` (linhas 97-98 e 694-695). Não persistir.
2. `SkillPresetEditor.tsx`: trocar o `useState` por esses campos e adicionar `useEffect(() => () => setSkillEditorOpen(false), [setSkillEditorOpen])` (desmontar fecha, como hoje).
3. `PlayerInputSystem.ts`: em `closeTopWindow`, ramo `else if (store.isSkillEditorOpen) store.setSkillEditorOpen(false);` logo depois do ramo de `isQuickSettingsOpen` e antes de `isEditingHUD`; em `hasOpenWindow`, incluir `store.isSkillEditorOpen`.
4. `docs/ui/input-and-controls.md`: incluir o painel entre as janelas que o ESC fecha.

## Fora de escopo
`isSimulationBlocked` (o painel continua sem pausar a simulação), fechar tocando fora, botão B do gamepad.

## Arquivos e contratos
`src/store/gameStore.ts`, `src/components/hud/SkillPresetEditor.tsx`, `src/game/systems/PlayerInputSystem.ts`, `src/game/systems/PlayerInputEscape.test.tsx`, `docs/ui/input-and-controls.md`.

## Critérios de aceite
- **SE-1** Enquanto o painel está aberto, quando ESC é pressionado, o PlayerInputSystem deve fechar o painel.
- **SE-2** Enquanto o painel está aberto, quando ESC é pressionado, o PlayerInputSystem deve manter o `gameState`.
- **SE-3** Enquanto o painel e os Ajustes Rápidos estão abertos, quando ESC é pressionado, o PlayerInputSystem deve fechar só os Ajustes Rápidos.
- **SE-4** Quando o `SkillPresetEditor` é desmontado, o gameStore deve ficar com `isSkillEditorOpen` falso.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| SE-1, SE-2, SE-3 | casos novos em `PlayerInputEscape.test.tsx` (incluir `isSkillEditorOpen: false` no `beforeEach`) |
| SE-4 | teste que monta e desmonta o `SkillPresetEditor` |
