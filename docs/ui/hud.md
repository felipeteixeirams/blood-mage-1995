# HUD, controles e atalhos

**Mestre:** [ui](README.md)
**Status:** verificado
**Verificado em:** 2026-12-25
**Método:** estático
**Fonte:** `src/App.tsx`, `src/components/GameplayHUD.tsx`, `src/components/hud/`, `src/game/scenes/GameScene.ts`

HUD em jogo (`GameplayHUD` e `src/components/hud/`), controles (teclado, gamepad, toque), hooks e i18n. Os modais e telas estão em modals-and-screens.md. Leitura estática; nada foi executado ou jogado (feeling de controle touch: não validado, precisa de playtest humano).

## Montagem

`App.tsx` renderiza `PhaserGame` e `GameplayHUD` (lazy) quando `gameState` é `playing` ou `paused`. `GameplayHUD` recebe só `getCooldownRemaining(spellId)` (lê `gameSceneRef.current.player`) e lê o resto de `useGameStore`. O menu "JOGO PAUSADO" é o `PauseMenu` ([modals-and-screens](modals-and-screens.md)), montado por `App.tsx`; `ActionButtons`, ESC e Start do gamepad alternam a pausa (`PlayerInputSystem`). Em `dead` (tela de morte) o Phaser continua montado, sem HUD.

## Componentes do HUD

| Componente | Papel | Store lida / ações | Onde é montado |
|---|---|---|---|
| `GameplayHUD` | contêiner: posiciona tudo, vinhetas de status (veneno, sangramento, infecção), overlay de inconsciente (`stats.isUnconscious`, `knockoutCount`/2), dicas (ocultas enquanto há janela aberta, `hasOpenWindow` de `PlayerInputSystem`), modo edição de HUD, aviso e modal de NPC (cleric, alchemist, blacksmith, elder), painel de ajustes rápidos | `playerStats`, `settings`, `gamepadConnected`, `isEditingHUD`, `activeTip`, `activeNPC`, `closestNPCType`, `campaignState`, `isRecordsOpen`; ações `setActiveSkillTrigger`, `setTouchMoveInput`, `setGameState`, `updateSettings`, `setActiveNPC`, `startDialogue`, `setQuickSettingsOpen`, `buyCurative`, `addBloodCrystals`, `setStatusCondition` | `App.tsx` |
| `LowHpAlarm` | alarme de vida baixa: borda vermelha pulsante (1000 ms; fixa a 70% com `flashesEnabled` desligado), batimento (`soundEngine.playHeartbeat`) e vibração `low_hp` a cada 1000 ms. Ativo com HP > 0 e <= 25% do máximo efetivo, sem desmaio, morte, pausa ou janela aberta | `playerStats`, `settings.flashesEnabled`, `selectEffectiveMaxHp`, `isSimulationBlocked` | `GameplayHUD` (junto das vinhetas) |
| `PlayerStatus` | retrato com nível, barras de HP e XP, HP em 22 px abaixo dos vitais com 25% ou menos (fora do desmaio; a barra crítica só pisca com `flashesEnabled`), bandeja de curativos por aflição ativa (ATADURA [Z], ANTÍDOTO [X], ANTIBIÓTICO [V]) e selo "FÚRIA CRÍTICA" | `settings.animatedPortrait`, `settings.flashesEnabled`, `selectEffectiveMaxHp`; props `stats`; `setActiveCurativeTrigger`, `useCurative` | `GameplayHUD` (topo esquerdo) |
| `GameStats` | coluna de até 110 px: bioma (3 nomes mapeados, senão "CALABOUÇO"), cristais e tempo; "PISO N" só quando o minimapa não é desenhado | `currentBiome`, `bloodCrystals`, `minimapRooms`, `settings.minimapVisible`; props `stats` | `GameplayHUD` (topo direito, à esquerda do minimapa) |
| `Minimap` | salas exploradas em caixa de proporção fixa; sala boss/segredo/spawn, baú e jogador; esconde salas não exploradas. Fechado: 80 px, fundo translúcido, `opacity: minimapAlpha`, cabeçalho "PISO N". Toque alterna para 200 px (`z-40`, fundo a 90%, opacidade 1, cresce para a esquerda e para baixo sem empurrar os vizinhos; estado local, não salvo) | `minimapRooms`, `settings.minimapVisible`/`minimapAlpha`, `playerStats.floorDepth` | `GameplayHUD` (topo direito) |
| `ActionButtons` | botão único "Pausar" de 48x48; o resto abre pelo `PauseMenu` | prop `onPauseToggle` | `GameplayHUD` (topo direito, à direita do minimapa) |
| `QuestTracker` | quests `active` de `campaignState.quests` com objetivos (definições de `campaignQuests.json`); colapsável, some sem quest ativa | `campaignState.quests` | `GameplayHUD` (topo direito, sob `GameStats`; expandido, encolhe para não cobrir o painel de vida) |
| `ContractHUD` | painel "CONTRATOS (feitos/total)" com progresso de cada contrato da run; some sem contratos; retrátil, salvo com `alwaysOpen` | `activeContracts` | `PauseMenu` (`alwaysOpen`); não aparece no combate |
| `SkillsOverlay` | botões das magias do `skillPreset` (mín. 4 slots), custo em HP ("-N HP", o mesmo que o `Player` cobra; botão apagado com `hp < custo`), recarga (`getCooldownRemaining`), cadeado em magia não desbloqueada na campanha (`isCampaignSpellUnlocked`), arrastar para mirar (`setDragAim` start/move/end), botão ESQUIVA de 64 px com anel de recarga (`dashCooldownMs`/`dashCooldownMaxMs`), modo edição (arrastar, S/M/L em `settings.hudLayout`); tamanhos, arco e recarga na seção abaixo | `skillPreset`, `isEditingHUD`, `settings`, `updateSettings`, `activeModifiers`, `getRelicModifiers`; props `stats`, `onSkillClick`, `getCooldownRemaining` | `GameplayHUD` (canto inferior; lado oposto com `leftHandedMode`) |
| `SkillPresetEditor` | overlay "SKILLS NO HUD" em tela cheia (portal no `body`), aberto pela pausa: seletor de magias do preset (máx. 4; exclui `blood_bolt`) | `skillPreset`, `setSkillPreset`, `isSkillEditorOpen`, `setSkillEditorOpen` | `SkillsOverlay` (fora do modo edição) |
| `JoystickVisual` | desenha base e knob do joystick ativo (`variant` move ou aim) | props `state` (`FloatingJoystickState`), `opacity` | `GameplayHUD` (só variante move) |
| `TargetFrame` | barra de HP do alvo atual (destaque para boss); limpa alvo parado há mais de 5 s | `currentTarget`, `clearStaleTarget` (a cada 1 s) | `GameplayHUD` |
| `LootLog` | toast de 3 s "ITEM COLETADO" com cor por raridade (epic, rare, resto comum) | `lastLootPickup` | `GameplayHUD` |
| `AchievementToast` | toast de 4,5 s de conquista; com janela aberta (`hasOpenWindow`) fica oculto e o aviso espera a última fechar, quando aparece por 4,5 s; conquista nova substitui a pendente (usa `framer-motion`, os demais usam `motion/react`) | `lastUnlockedAchievement`, `hasOpenWindow` | `GameplayHUD` |
| `DialogueModal` | diálogo de campanha: máquina de escrever (22 ms/char), escolhas, retrato por palavra-chave do falante; Espaço/Enter pulam a digitação; botão fechar | `campaignState.activeDialogueTree`/`activeDialogueNodeId`, `selectDialogueChoice`, `closeDialogue`; `useGamepadUINavigation` | `GameplayHUD` |
| `RecordsDisplay` | "Salão dos Recordes": top 8 de `loadHighScores()` por pontuação (nome `BRUXO #n`) ou lista DEMO fixa se vazio | props `isOpen`, `onClose` | `GameplayHUD` |

## Arco de skills

- Tamanhos, iguais em qualquer largura: `large` 96 px, `medium` 56 px, `small` 48 px, esquiva 64 px. Padrão: índice 0 do preset `large`, demais `medium` (slots vazios também).
- Contêiner de 208 px encostado na base (`bottom-0` mais `safe-area-bottom`). Posições `(right, bottom)` em px: índice 0 `(0, 0)`; esquiva `(144, 16)`; índice 1 `(131, 84)`; índice 2 `(84, 131)`; índice 3 `(20, 148)`. Com `leftHandedMode`, o mesmo valor vira `(left, bottom)`.
- Altura da tela até 359 px sem `hudLayout`: `scale(0.85)` a partir do canto inferior do lado das skills (a esquiva fica com cerca de 54 px). Com `hudLayout`, sem transform.
- Posição salva (`hudLayout`): `position: fixed`; na exibição é limitada à tela, sem regravar. Magia sem layout grava o tamanho padrão dela ao ser movida (o ataque principal fica `large`).
- Recarga da magia: leque proporcional ao maior tempo restante visto na recarga atual; segundos em 16 px no `large` e 11 px nos demais; a recarga da esquiva também usa 11 px. `GameplayHUD` consulta as oito magias a cada 100 ms.

Painel de ajustes rápidos (`isQuickSettingsOpen` na store): sliders de volume BGM e opacidade dos controles, escala do joystick, toggles (CRT, tremor, flashes, atmosfera, danos de alto contraste, retrato animado, canhoto, joystick flutuante), paleta de sangue (`palettes.json`) e botão EDITAR do layout (`setEditingHUD(true)` e `setGameState('playing')`: ao salvar, a partida continua). Abre pela pausa.

O máximo de HP exibido é sempre o efetivo (`selectEffectiveMaxHp` em `gameStore.ts`: `stats.maxHp` + relíquias do catálogo + prestígio, piso 10): número, barra e limiar crítico (25%) do `PlayerStatus`, "Atual" do ferreiro e "HP Máx" do Inventário.

## Controles

Teclado em jogo (`GameScene`, `addKeys` + `JustDown`; skills via `triggerSkill`):

| Tecla | Ação |
|---|---|
| W A S D / setas | mover |
| Q ou 1 | `nova` (hellfire_nova) |
| E | falar com NPC próximo; senão catar (`startScavenging`); senão `syphon` |
| 2 | `syphon` |
| Espaço ou 3 | `bone_shield` |
| R ou 4 | `crimson_scythe` |
| C ou 5 | `blood_ritual_circle` |
| F ou 6 | `hemomancy_beam` |
| Shift | dash |
| Z / X / V | curativos: bandages / antidotes / antibiotics |
| I / T / P | alterna Inventário / Talentos / Prestígio (`App.tsx`, só com `gameState === 'playing'`) |
| O / M | alterna Observabilidade / Teste de Som (`App.tsx`, em qualquer estado) |
| Esc | fecha a janela aberta (`closeTopWindow`); sem janela, alterna a pausa |

Gamepad em jogo (movimento e Start em `PlayerInputSystem`; skills e mira em `PlayerSkillSystem.handleGamepadInput`; índices padrão da Gamepad API; `InputManager` lê o primeiro gamepad): analógico esquerdo move, direito mira; A dash, X nova, Y syphon, B bone_shield, LB crimson_scythe, RB blood_ritual_circle, RT hemomancy_beam.

Gamepad em menus (`useGamepadUINavigation`, polling por `requestAnimationFrame` no primeiro gamepad conectado): D-Pad ou analógico esquerdo (limiar 0,5, passo de 220 ms) move o foco entre `button`, `input`, `a[href]`, `[role=button]`, `[tabindex=0]` visíveis; A ou Start clica o elemento focado (Start não, com `startClicks: false`); B chama `onClose`. Foco marcado com `data-gamepad-focused`. Usado por `ModalBase`, `DialogueModal`, `GameOverModal`, `InventoryModal`, `LevelUpModal` (grade de 3 colunas, sem `onClose`), `TalentsModal` e, com `startClicks: false`, `PauseMenu` (grade de 2 colunas, sem `onClose`), `RecordsDisplay`, Ajustes Rápidos e `SkillPresetEditor`.

Toque: `showTouchControls = !gamepadConnected && (controlsMode === 'touch' || (controlsMode !== 'keyboard' && ...))` (na prática, `auto` ou capaz de toque mostra). Metade da tela do lado de movimento (invertida com `leftHandedMode`, `top-1/3` até a base) captura o ponteiro e alimenta `useFloatingJoystick` -> `setTouchMoveInput`; mostra anel "MOVER" quando ocioso. Parâmetros vêm de `settings.joystickDeadzone`, `joystickCurve`, `touchSensitivity`. A esquiva é o botão ESQUIVA do `SkillsOverlay` (funciona com o joystick pressionado). A mira é por arrastar nos botões de skill (`setDragAim`). `aimJoystick` é criado em `GameplayHUD` mas nunca ligado a uma zona nem renderizado.

## Hooks (`src/hooks/`)

| Hook | Função | Usado por |
|---|---|---|
| `useFloatingJoystick` | joystick que nasce onde o dedo toca; base segue o dedo além de 62 px; knob até 52 px; aplica `applyJoystickResponse` | `GameplayHUD` |
| `useGamepadUINavigation` | navegação de menu por gamepad (acima) | modais, `PauseMenu`, `DialogueModal` e janelas do HUD |
| `useJoystick` | joystick de base fixa | nenhum componente (não montado) |
| `usePWA` | estado online/instalação PWA | nenhum componente (só `OfflineStatusBadge` e `PWAInstallBanner` o receberiam por props; nenhum é montado) |
| `use-mobile`, `use-toast` | utilitários shadcn; `use-toast` só é usado por `ui/toaster.tsx`, não montado | nenhum componente do jogo |

## i18n (`src/i18n/`)

`ptBR.ts` e `enUS.ts` (194 linhas cada), grupos: `common, mainMenu, settings, hud, status, achievements, codex, talents, highScores, gameOver, pwa`. `t(chave, params?, lang?)` cai para pt-BR se a chave faltar e devolve a chave se não achar; `useTranslation()` assina `settings.language`. Só `PWAInstallBanner`, `GameOverModal`, `AchievementsModal`, `TalentsModal` e `CodexModal` usam i18n (e a `SettingsScene`, dentro do Phaser; detalhes em [i18n](i18n.md)); o HUD (`GameplayHUD` e `hud/*`) tem textos pt-BR fixos no código.

## Onde fica no código

- `src/App.tsx` (montagem, atalhos I/T/P/O/M), `src/components/GameplayHUD.tsx`, `src/components/hud/*`.
- `src/game/scenes/GameScene.ts` (teclado), `src/game/systems/PlayerSkillSystem.ts` (gamepad), `src/game/systems/InputManager.ts`, `VirtualJoystickSystem.ts`.
- `src/hooks/*`, `src/utils/joystickResponse.ts`, `src/i18n/index.ts`.
- Estado do HUD em `src/store/gameStore.ts` (`settings`, `skillPreset`, `isEditingHUD`, `currentTarget`, `lastLootPickup`, `minimapRooms`, `activeContracts`).

## Pontos a verificar

- `handleBackgroundTapRemoved` e o estado `splatters` (respingos de sangue ao tocar) estão definidos, mas não ligados a elemento nem renderizados.
