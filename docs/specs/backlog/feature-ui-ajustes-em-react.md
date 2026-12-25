# UI-02: Ajustes em React (inclui o reset de opções e as opções sem UI)

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** UI-09 (entregue), UI-07 (entregue)
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
`SettingsScene.ts` desenha tudo no canvas (`buildSliders` `:206`, `buildToggles` `:315`, `buildButtons` `:500`); em 960x540 os sliders se sobrepõem aos botões de opção e textos vazam das caixas. Funde a spec "Reset de opções pela SettingsScene e opções sem UI" (aprovada em 2026-10-11 por Felipe Teixeira), cujos critérios SO ficam abaixo:
- RESTAURAR monta 14 campos, difere de `defaultSettings` (`sfxVolume` 1,0 x 0,8; `bgmVolume` 1,0 x 0,3; opacidade 0,5 x 0,7) e omite os demais (`:517`).
- `SettingsSchema.floatingStick` é `.catch(false)`; o padrão é `true` (`localStorage.ts`).
- Slider grava a cada `pointermove` (`:273`, `:632`); `savedState` nunca é lido (`:56`); o fallback de `create` usa objeto próprio (`:94`).
- Sem UI: `controlsMode`, `lowPerformanceParticles`, `postProcessingEnabled`, `minimapVisible`; idioma binário (`:380`); textos fixos.

## Objetivo
Ajustes legíveis e tocáveis em React, com rolagem e grupos; a cena fica só com arte.

## Decisões de que depende
Nenhuma ADR. 2026-10-11: (1) RESTAURAR preserva `language`, `hudLayout`, `activePaletteId`; (2) `floatingStick` padrão `true`; (3) slider grava só ao soltar; (4) remover `savedState`; (5) expor `controlsMode`, `lowPerformanceParticles`, `postProcessingEnabled`, `minimapVisible` (deadzone e curva ficam ocultas); (6) idioma em ciclo sobre `translations`; (7) traduzir os textos. 2026-12-25: React com rolagem, grupos Áudio/Controles/Imagem, uma opção por linha >=48pt, chave liga/desliga visível e distinta de seletores, Voltar fixo no canto, sem sobreposição nem texto vazando, Aplicar/Restaurar/Sair com hierarquia; persistência ao vivo.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| `updateSettings` grava e substitui o objeto inteiro | `gameStore.updateSettings` | 2026-12-25 |
| `controlsMode`, `lowPerformanceParticles`, `minimapVisible`, `postProcessingEnabled` são lidos | `GameplayHUD.tsx:137`, `GameScene.ts:449`, `AdvancedParticles.ts:101`, `Minimap.tsx:13`, `GameScene.ts:304` | 2026-12-25 |
| `postFX` e iluminação leem `postProcessingEnabled` só em `create`: vale na próxima partida | `GameScene.ts:304-307` | 2026-12-25 |

## Escopo
1. `SettingsScene`: manter fundo, moldura, cantoneiras, placa, brilho e scanline; remover textos, sliders, toggles, seletores, botões, input e `savedState`. A scanline segue `registry.get('crtFilter')` lido em `update`.
2. `SettingsModal`: caixa 16:9 (`width: min(100vw - 16px, (100dvh - 16px) * 16 / 9)`); canvas e camada React em `absolute inset-0`; canvas com `pointer-events: none`. Manter `role="dialog"` e o `aria-label` atual.
3. Criar `src/components/settings/SettingsPanel.tsx`: cabeçalho (`settings.title`) na faixa superior (22%); Voltar (`common.back`, >=48x48) fixo no canto superior esquerdo do modal; lista rolável, uma opção por linha (mín. 48 px); barra fixa inferior: APLICAR (preenchido), RESTAURAR (contornado), SAIR (só texto). Fundo da lista opaco `#0E0B10`, texto `#E8E2D4`; rótulos quebram linha, nunca cortam.
4. Voltar, SAIR e APLICAR fecham (APLICAR grava antes). RESTAURAR não fecha e exibe `settings.defaultsRestored` (`role="status"`) por 2,5 s.
5. Linhas (ordem):

| Grupo (chave) | Opção | Tipo | Valores |
|---|---|---|---|
| Áudio (`settings.audio`) | `sfxVolume`, `bgmVolume` | slider | 0–1 |
| | `tinnitusEnabled` | chave | |
| Controles (`settings.controls`) | `controlsMode` | seletor | auto, touch, keyboard |
| | `touchSensitivity` | slider | 0,5–2 |
| | `virtualControlsOpacity` | slider | 0,2–1 |
| | `virtualStickScale` | seletor | small, medium, large |
| | `floatingStick`, `leftHandedMode` | chave | |
| Imagem (`settings.groupImage`) | `language` | seletor | chaves de `translations` |
| | `contentIntensity` (Gore) | seletor | full, reduced |
| | `crtFilter`, `fearDistortionEnabled`, `postProcessingEnabled`, `lowPerformanceParticles`, `minimapVisible` | chave | |

6. Chave: `role="switch"`, `aria-checked`, trilho com bolinha e texto `common.on`/`common.off`. Seletor: botão `‹ valor ›`, sem trilho; cada toque avança e volta ao início.
7. Slider: `input type="range"` passo 0,01; percentual = `(v - min) / (max - min)`. Durante o arrasto muda só o estado local (volumes chamam `soundEngine.setVolumes`); grava em `pointerup`, `keyup` e ao desmontar, se mudou. Em `pointercancel` (o gesto virou rolagem), volta ao valor anterior ao gesto, também no `soundEngine`, e não grava (responsável, 2026-12-25). Chaves e seletores gravam na hora.
8. Gamepad: `useGamepadUINavigation` (A aciona, B fecha). Sliders não são ajustáveis por gamepad (como hoje).
9. Criar `src/utils/settingsReset.ts`: `buildResetSettings(current) = { ...defaultSettings, language: current.language, hudLayout: current.hudLayout, activePaletteId: current.activePaletteId }`.
10. `localStorage.ts`: `floatingStick` com `.catch(true)`. `i18n/index.ts`: exportar a lista de idiomas.
11. Chaves novas (pt-BR / en-US) em `settings`: `apply` APLICAR/APPLY; `exit` SAIR/EXIT; `defaultsRestored` PADRÕES RESTAURADOS/DEFAULTS RESTORED; `groupImage` Imagem/Image; `minimapVisible` Mostrar Minimapa/Show Minimap. O resto usa chaves existentes (`settings.*`, `common.*`); o rótulo CRT é `settings.crtFilter`.
12. Docs: [settings](../../ui/settings.md), [modals-and-screens](../../ui/modals-and-screens.md), [i18n](../../ui/i18n.md), [accessibility](../../ui/accessibility.md).

## Fora de escopo
Painel rápido do HUD, opções novas, idiomas novos, mudar valores de `defaultSettings`, deadzone e curva.

## Arquivos e contratos
Criar `SettingsPanel.tsx`, `SettingsPanel.test.tsx`, `settingsReset.ts`, `settingsReset.test.ts`. Alterar `SettingsScene.ts`, `SettingsModal.tsx` (props iguais), `localStorage.ts` e seu teste, `i18n/*`, `tests/e2e/helpers/menu.ts` se preciso, golden. Não tocar `gameStore.ts`.

## Critérios de aceite
- **SO-1** Quando RESTAURAR é acionado, o SettingsPanel deve enviar à store todas as chaves de `defaultSettings` com os mesmos valores, preservando `language`, `hudLayout` e `activePaletteId`.
- **SO-2** Quando RESTAURAR é acionado, o `localStorage` deve conter os mesmos valores enviados à store.
- **SO-3** Se o `floatingStick` salvo é inválido, então o `loadSettings` deve devolver `true`.
- **SO-4** Enquanto o jogador arrasta um slider, o SettingsPanel não deve gravar no `localStorage`.
- **SO-5** Onde a opção aparece na tabela, o SettingsPanel deve permitir alterá-la e gravá-la.
- **SO-6** Se um campo opcional de `settings` está ausente, então o SettingsPanel deve exibir o valor de `defaultSettings`.
- **AJ-1** Quando o jogador solta um slider alterado, o SettingsPanel deve gravar o valor.
- **AJ-9** Se o navegador cancela o gesto sobre um slider, então o SettingsPanel deve restaurar o valor anterior sem gravar.
- **AJ-2** O SettingsPanel deve agrupar as opções em Áudio, Controles e Imagem, uma por linha de pelo menos 48 px.
- **AJ-3** O SettingsPanel deve exibir chave liga/desliga só em opções booleanas.
- **AJ-4** Enquanto a lista excede a altura, o SettingsPanel deve rolar só a lista.
- **AJ-5** Enquanto a tela mede de 568x320 a 1280x720, o SettingsPanel não deve sobrepor controles nem estourar texto na horizontal, em pt-BR e en-US.
- **AJ-6** Quando o idioma muda, o SettingsPanel deve atualizar todos os seus textos.
- **AJ-7** Quando Voltar, SAIR ou B é acionado, o SettingsPanel deve fechar os Ajustes.
- **AJ-8** A SettingsScene não deve chamar `add.text`, `setInteractive` nem registrar listener de input.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| SO-1, SO-2 | `settingsReset.test.ts` e `SettingsPanel.test.tsx` |
| SO-3 | `localStorage.test.ts` com `floatingStick: "x"` |
| SO-4, SO-5, SO-6, AJ-1 a AJ-3, AJ-6, AJ-7 | `SettingsPanel.test.tsx` com spy em `onUpdateSettings` |
| AJ-4, AJ-5 | e2e em 568x320 e 1280x720 (`scrollWidth <= clientWidth`, caixas sem interseção) |
| AJ-8 | `grep`; `pnpm run verify` |
| Efeito visual das opções e arrasto no toque | **não validado: precisa de playtest humano** |
