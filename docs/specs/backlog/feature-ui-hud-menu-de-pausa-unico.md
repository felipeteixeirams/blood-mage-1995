# Topo do HUD limpo e botão único de pausa (rodada 2, parte A)

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** [UI-07](feature-ui-tela-inicial-e-menu-react.md) (mesmos `App.tsx` e `useGamepadUINavigation.ts`; implementar depois)
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
No iPhone (paisagem, cerca de 800x414): a faixa `GameStats` central passa sob o painel de vida (`GameplayHUD.tsx:281-284`); há seis botões de 24 px (`ActionButtons.tsx:22-98`); "Contratos" (`GameplayHUD.tsx:300-301`) cobre o botão do 4º slot (escudo, `SkillsOverlay.tsx:199-200`); a engrenagem de `SkillPresetEditor` (`SkillPresetEditor.tsx:51-62`, `z-25`) fica sob a coluna do minimapa (`z-30`) e aparece como um fantasma que não recebe toque.

## Objetivo
No combate, o topo direito tem só informação, minimapa e um botão de pausa; o resto abre pela pausa.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: tirar abates e pontos do combate e levar o andar para junto do mapa; "Contratos" vai para a pausa; um só botão de pausa (>=48 px) abre o resto, mantendo atalhos de teclado e gamepad; corrigir a sobreposição da engrenagem.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| A pausa é o overlay de `App.tsx` (`z-50`); Records, Ajustes Rápidos e o HUD ficam num contêiner `z-20`, ou seja, abaixo dele | `App.tsx:349-376`, `GameplayHUD.tsx:198` | 2026-12-25 |
| Modais de Inventário, Talentos, Prestígio e Ajustes vêm depois da pausa no DOM e ficam por cima | `App.tsx:400-481` | 2026-12-25 |
| Start alterna a pausa em `PlayerInputSystem`; o hook de menu trata Start como clique | `PlayerInputSystem.ts:111-117`, `useGamepadUINavigation.ts:142-149` | 2026-12-25 |
| Records, Ajustes Rápidos e Skills no HUD não têm navegação por gamepad | `RecordsDisplay.tsx:54-70`, `GameplayHUD.tsx:311-524`, `SkillPresetEditor.tsx:65-101` | 2026-12-25 |
| Atalhos I/T/P só valem com `gameState === 'playing'` | `App.tsx:150-176` | 2026-12-25 |

## Escopo
1. **Topo direito** (`GameplayHUD.tsx:286-302`): linha `flex items-start gap-2`, contêiner `pointer-events-none` e filhos `pointer-events-auto`, na ordem: coluna (`GameStats`, `QuestTracker`; `items-end gap-1`), `Minimap`, `ActionButtons`. Remover o bloco central (linhas 281-284) e `ContractHUD`.
2. **GameStats:** remover abates, pontos e "(ANDAR N)". Restam, em coluna alinhada à direita, `max-w-[110px]`: nome do bioma (quebra linha), "💎 N" e o tempo. "PISO N" (7 px, `#e8c76a`) só quando o minimapa não é desenhado (`!minimapVisible` ou `minimapRooms` vazio); com mapa, vale o cabeçalho dele.
3. **ActionButtons:** um único botão 48x48, ícone `Pause` 20 px, fundo `#0c0a09` a 95%, borda 2 px `#b8860b`, `title` e `aria-label` "Pausar"; só a prop `onPauseToggle`.
4. **`components/PauseMenu.tsx`** (novo) substitui o bloco de `App.tsx:349-376`; mesmo véu (`z-50 bg-black/80`), painel `bg-[#120a0e] border-2 border-amber-900 max-w-2xl max-h-full overflow-y-auto p-4`:
   - título "JOGO PAUSADO"; linha "ABATES: N  PONTOS: N";
   - botões em grade de 2 colunas, `min-h-12 gap-2`, nesta ordem: CONTINUAR, INVENTÁRIO, TALENTOS, PRESTÍGIO, RECORDES, SKILLS NO HUD, AJUSTES RÁPIDOS, CONFIG, SAIR. CONTINUAR, CONFIG e SAIR mantêm cores e ações atuais; os demais: fundo `#17131A`, texto `#E8E2D4`, borda `#b8860b` a 60%, ação `setInventoryOpen`/`setTalentsOpen`/`setPrestigeOpen`/`setRecordsOpen`/`setSkillEditorOpen`/`setQuickSettingsOpen(true)`, sem mudar `gameState`;
   - com contratos, segunda coluna de 220 px com `ContractHUD` sempre aberto (prop `alwaysOpen`, sem recolher).
5. O `PauseMenu` só é desenhado com `gameState === 'paused' && !isQuickSettingsOpen && !isRecordsOpen && !isSkillEditorOpen && !isEditingHUD`. Fechar a janela volta à pausa.
6. "EDITAR" layout nos Ajustes Rápidos passa a chamar também `setGameState('playing')`.
7. **Engrenagem:** remover o botão de `SkillPresetEditor`; o painel passa a ser um overlay `fixed inset-0 z-50 bg-black/80` centrado (mesmo conteúdo, `max-h-full overflow-y-auto`), montado por `SkillsOverlay` como hoje e visível com `isSkillEditorOpen`. O efeito que fecha ao desmontar fica.
8. **Gamepad:** `useGamepadUINavigation` ganha `startClicks?: boolean` (padrão `true`; `false` = Start não clica). `PauseMenu` usa o hook com `startClicks: false`, sem `onClose`, `isActive` falso enquanto há janela aberta (`hasOpenWindow`); foco inicial CONTINUAR. Records, Ajustes Rápidos e o painel de skills usam o hook com `startClicks: false` e `onClose` (B fecha).
9. Testes atuais: `gamepad-pause.spec.ts:90` abre os Ajustes por "Pausar" → "AJUSTES RÁPIDOS" (a pausa some, ESC volta a ela, `gameState` `paused`); SE-4 em `PlayerInputEscape.test.tsx:158` abre o painel pela store.
10. Docs: `docs/ui/hud.md`, [modals-and-screens](../../ui/modals-and-screens.md), [input-and-controls](../../ui/input-and-controls.md).

## Fora de escopo
Minimapa e arco de skills ([parte B](feature-ui-hud-minimapa-e-arco-de-skills.md)); conteúdo das janelas; atalhos novos.

## Arquivos e contratos
Criar `PauseMenu.tsx` e `PauseMenu.test.tsx`. Alterar `App.tsx`, `GameplayHUD.tsx`, `hud/{GameStats,ActionButtons,ContractHUD,SkillPresetEditor,RecordsDisplay}.tsx`, `useGamepadUINavigation.ts`, os testes do item 9. Ponteiro nos overlays: `stopPropagation` e `stopImmediatePropagation`. Sem estado novo na store.

## Critérios de aceite
- **PM-1** Enquanto o jogo está em `playing`, o HUD React não deve exibir abates, pontos nem contratos.
- **PM-2** Enquanto o jogo está em `playing`, o HUD React deve exibir um único botão de menu, "Pausar", de pelo menos 48x48 px.
- **PM-3** Enquanto o PauseMenu está aberto, o PauseMenu deve exibir os nove botões do item 4, abates e pontos.
- **PM-4** Onde há contratos na run, o PauseMenu deve listá-los.
- **PM-5** Quando uma janela aberta pela pausa é fechada, o App deve voltar ao PauseMenu.
- **PM-6** Quando "EDITAR" é acionado, o HUD React deve abrir o modo de edição sem o PauseMenu por cima.
- **PM-7** Quando Start é pressionado com o PauseMenu aberto, o jogo deve voltar a `playing` sem acionar o botão focado.
- **PM-8** Quando B é pressionado em Recordes, Ajustes Rápidos ou Skills no HUD, o HUD React deve fechar a janela.
- **PM-9** Quando I, T, P ou Esc são pressionados em `playing`, o App deve agir como hoje.
- **PM-10** Enquanto a tela mede 800x414 ou 568x320, os elementos do topo direito não devem se sobrepor ao painel de vida.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PM-1 a PM-6, PM-8 | `PauseMenu.test.tsx` e testes de componente |
| PM-7, PM-9 | `gamepad-pause.spec.ts`, `PauseSystem.test.ts` |
| PM-2, PM-10 | e2e `boundingBox` nos dois tamanhos |
| Toque; A/B vazando para o combate ao fechar menu | **não validado: precisa de playtest humano** |
