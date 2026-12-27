# Opções e configurações

**Mestre:** [ui](README.md)
**Status:** verificado
**Verificado em:** 2026-12-25
**Método:** estático
**Fonte:** `src/utils/localStorage.ts`, `src/App.tsx`, `src/components/GameplayHUD.tsx`, `src/components/SettingsModal.tsx`, `src/components/SettingsPanel.tsx`

A tela de opções (`SettingsModal` + `SettingsPanel`, com a arte da `SettingsScene`), o painel rápido do HUD, cada campo de `GameSettings` (chave, padrão, onde é lido) e a persistência. Leitura estática; a tela de opções também foi executada em `SettingsPanel.test.tsx` e `tests/e2e/settings.spec.ts`.

## Telas e fluxo

| Item | Como é hoje |
|---|---|
| Abertura | `App.tsx` monta `SettingsModal` quando `isSettingsOpen`; aberto pelo menu principal (`onOpenSettings`) e pelo botão CONFIG do overlay de pausa |
| `SettingsModal` | caixa 16:9 que cabe na tela; ao fundo, um `Phaser.Game` próprio (960x540, `noAudio`, `Scale.FIT`, sem eventos de ponteiro) com a cena `settings`; por cima, o `SettingsPanel`. Só `crtFilter` passa por `game.registry`; destrói o jogo ao fechar |
| `SettingsScene` | só arte: fundo, moldura, cantoneiras, placa, brilho e scanline (opacidade 0,16 ou 0, conforme `crtFilter`, lido em `update`) |
| `SettingsPanel` | toda a UI em React: título, Voltar fixo no canto, lista rolável em grupos e barra fixa inferior. Chaves e seletores gravam na hora (`onUpdateSettings` = `updateSettings` da store); sliders gravam ao soltar (`pointerup` do mesmo ponteiro, `keyup` ou ao desmontar), se o valor mudou; em `pointercancel` (o gesto virou rolagem) voltam ao valor anterior, sem gravar; e os volumes são ouvidos durante o arrasto. Campo ausente mostra o valor de `defaultSettings` |
| Botões | APLICAR: grava e fecha. Voltar, SAIR, B do gamepad e Esc: só fecham (as alterações já foram gravadas). RESTAURAR PADRÕES: grava `buildResetSettings` (`src/utils/settingsReset.ts`), ou seja, `defaultSettings` inteiro, preservando `language`, `hudLayout` e `activePaletteId`; não fecha e mostra um aviso por 2,5 s |
| Gamepad | `useGamepadUINavigation`: A aciona, B fecha; sliders não são ajustáveis por gamepad |
| Painel rápido | `GameplayHUD` (estado local `isQuickSettingsOpen`); descrito em [hud.md](hud.md) |

Opções do `SettingsPanel`, na ordem da tela (uma por linha de pelo menos 48 px):

| Grupo | Opções |
|---|---|
| Áudio | chave Som (`isMuted`/`toggleMute` da store, não é campo de `GameSettings` e não persiste); sliders `sfxVolume` e `bgmVolume` (0 a 1); chave `tinnitusEnabled`; botão Teste de Áudio (abre o `SoundTestModal` por cima) |
| Controles | seletor `controlsMode`; sliders `touchSensitivity` (0,5 a 2) e `virtualControlsOpacity` (0,2 a 1); seletor `virtualStickScale`; chaves `floatingStick` e `leftHandedMode` |
| Imagem | seletores `language` e `contentIntensity`; chaves `crtFilter`, `fearDistortionEnabled`, `postProcessingEnabled`, `lowPerformanceParticles` e `minimapVisible` |

O percentual do slider é a posição na faixa do campo (sensibilidade 1,0 aparece como 33%). `postProcessingEnabled` só é lido ao criar a partida: a mudança vale na próxima.

## Campos de `GameSettings`

Padrão = `defaultSettings` em `src/utils/localStorage.ts`. Edição: **O** = SettingsPanel, **H** = painel rápido do HUD, **-** = nenhuma UI.

| Chave | Padrão | Edição | Onde é lida |
|---|---|---|---|
| `language` | `pt-BR` | O | `src/i18n/index.ts` (`t`, `useTranslation`), `SettingsPanel` |
| `minimapVisible` | `true` | O | `hud/Minimap.tsx` |
| `minimapAlpha` | 0,65 | - | `hud/Minimap.tsx` |
| `animatedPortrait` | `true` | H | `hud/PlayerStatus.tsx` |
| `crtFilter` | `true` | O, H | `App.tsx` (overlay), `PostFXSystem` |
| `sfxVolume` | 0,8 | O | `soundEngine.setVolumes` (via `App.tsx` e `updateSettings`) |
| `bgmVolume` | 0,3 | O, H, `SoundTestModal` | `soundEngine.setVolumes` |
| `touchSensitivity` | 1,0 | O | `GameScene` (joysticks), `GameplayHUD` (`useFloatingJoystick`) |
| `virtualControlsOpacity` | 0,7 | O, H | `GameScene`, `GameplayHUD` |
| `controlsMode` (`auto`/`touch`/`keyboard`) | `auto` | O | `GameScene` (joysticks `enabled` se diferente de `keyboard`), `GameplayHUD` (`showTouchControls`) |
| `joystickDeadzone` | 0,08 | - | `GameScene`, `GameplayHUD` |
| `joystickCurve` | 1,8 | - | `GameScene`, `GameplayHUD` |
| `virtualStickScale` | `medium` | O, H | `GameScene` (0,8 / 1,0 / 1,25) |
| `leftHandedMode` | `false` | O, H | `GameScene` (zonas), `GameplayHUD` (posições) |
| `floatingStick` | `true` | O, H | `GameScene`, `VirtualJoystickSystem` |
| `screenShakeEnabled` | `true` | H | `CombatFeel`, `CollisionHandlers` |
| `flashesEnabled` | `true` | H | `CollisionHandlers` |
| `fearDistortionEnabled` | `true` | O | `PostFXSystem` (`?? true`) |
| `tinnitusEnabled` | `true` | O | `soundEngine` (`?? true`) |
| `atmosphereEffectsEnabled` | `true` | H | `GameScene` (`!== false`) |
| `lowPerformanceParticles` | `false` | O | `AdvancedParticles`, `AtmosphereSystem`, `LightingPolish` |
| `highContrastDamageTexts` | `false` | H | `CombatEffectsSystem` |
| `postProcessingEnabled` | `true` | O | `GameScene`, `PostFXSystem`, `AtmosphereSystem`, `EnemyTelegraphSystem`, `LightingPolish` |
| `contentIntensity` | `full` | O | `DismembermentSystem`, `BloodSplatterSystem` (`reduced` altera gore) |
| `hudLayout` | sem padrão | modo EDITAR do HUD (`SkillsOverlay`, `GameplayHUD`) | `SkillsOverlay` |
| `activePaletteId` | sem padrão (lido como `crimson`) | H | `Player.ts` |

## Persistência

- Chave de `localStorage`: `bloodmage_1995_settings`; acesso só por `loadSettings`/`saveSettings` em `src/utils/localStorage.ts`.
- A store lê `loadSettings()` ao ser criada; `updateSettings(novo)` grava (`saveSettings`), chama `soundEngine.setVolumes(sfx, bgm)` e substitui `settings` inteiro (cada chamador envia o objeto completo).
- `SettingsSchema` (Zod, `.strict()`): cada campo tem `.catch(<padrão>)`; chave desconhecida (ou entrada que não é objeto) faz o `safeParse` falhar e o código devolve `defaultSettings` inteiro (na leitura) ou grava `defaultSettings` (na gravação).
- Ranges do schema: `minimapAlpha` 0 a 1, volumes 0 a 1, `touchSensitivity` 0,5 a 2, `virtualControlsOpacity` 0,2 a 1, `joystickDeadzone` 0 a 0,5, `joystickCurve` 0,5 a 3.
- Campos opcionais no tipo: todos os de `GameSettings` exceto `minimapVisible`, `minimapAlpha`, `animatedPortrait`, `crtFilter`, `sfxVolume`, `bgmVolume`, `touchSensitivity`, `virtualControlsOpacity`, `controlsMode`. Por isso o código lê vários com `!== false` ou `??`.

## Pontos suspeitos (o código faz isso hoje; nada foi corrigido)

- `joystickDeadzone`, `joystickCurve` e `minimapAlpha` só mudam editando o `localStorage`: nenhuma UI os escreve (deadzone e curva ficam ocultas por decisão).
- Com `floatingStick` ausente no salvo, a `GameScene` usa `true` (`joystickConfig`), como o `SettingsPanel` mostra; o painel rápido do HUD (`GameplayHUD`) mostra desmarcado.

## Onde fica no código

- `src/components/SettingsModal.tsx` (`SettingsModal`), `src/components/SettingsPanel.tsx` (`SettingsPanel`, `GROUPS`), `src/utils/settingsReset.ts` (`buildResetSettings`), `src/game/scenes/SettingsScene.ts` (`SettingsScene`, `BASE_W`/`BASE_H`).
- `src/types/game.ts` (`GameSettings`, `Language`), `src/utils/localStorage.ts` (`defaultSettings`, `SettingsSchema`, `loadSettings`, `saveSettings`), `src/store/gameStore.ts` (`settings`, `updateSettings`).
- `src/components/GameplayHUD.tsx` (painel rápido), `src/App.tsx` (abertura e `crtFilter`).

Relacionados: [accessibility.md](accessibility.md), [input-and-controls.md](input-and-controls.md), [i18n.md](i18n.md), [hud.md](hud.md), [../architecture/state-management.md](../architecture/state-management.md).
