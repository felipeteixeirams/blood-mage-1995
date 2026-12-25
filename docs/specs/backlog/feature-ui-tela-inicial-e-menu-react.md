# UI-07: tela inicial estilo Doom 2 e menu em React (engloba UI-04)

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** [UI-09](bug-ui-testes-de-menu-por-nome-e-gamepad.md)
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
`TitleScene` desenha botões, submenu e textos (`buildHud` `:376`, `buildMenu` `:520`) e trata input (`:152-190`, `:637-649`, `:740-763`). `MainMenu.tsx:44` hospeda a cena; os botões React de Teste de Áudio (`:115`) e mudo cobrem Recordes (UI-04). Defeitos que **não** se preservam: `onStartGame` nunca registrado (`TitleScene.ts:157,165,172,186,503`); `O` abre o submenu e a Observabilidade (`:638`, `App.tsx:152`); input do título ativo com janela React aberta.

## Objetivo
A tela inicial mostra só a arte e o convite; um gesto abre o menu React com alvos grandes. A cena fica só com arte.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: arte na cena, textos/botões/input em React; tela inicial estilo Doom 2 (toque, clique, tecla ou A abre o menu; o toque que pula o Splash não abre o menu); UI-04 entra aqui; manter gamepad, teclado, confirmação da Campanha.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| O Splash pula em `pointerdown`/`keydown` de `window` | `SplashScreen.tsx` | 2026-12-25 |
| `useGamepadUINavigation` começa com A/B/Start "soltos": botão segurado na abertura clica | `useGamepadUINavigation.ts:23-25` | 2026-12-25 |
| O ESC da App roda em captura e usa `stopImmediatePropagation` quando fecha janela | `PlayerInputSystem.ts` `handleEscape`, `bindEscapeKey` | 2026-12-25 |

## Escopo
1. `TitleScene`: remover `buildHud`, `buildMenu` e métodos do submenu, listeners de ponteiro/teclado, ramo de gamepad, prompt, troféu, `InputManager` e o uso do registry. Ficam `preload`, fundo, portal, pilares, moldura, logo, tochas, overlays e a animação.
2. `MainMenu.tsx`: remover os `registry.set`; estado local `screen: 'start' | 'menu'`, inicial `start` (a cada montagem, inclusive ao voltar da partida).
3. Criar `src/components/menu/StartScreen.tsx`: um `<button>` de tela inteira, texto "PRESSIONE PARA INICIAR" piscando na posição do prompt atual (parte inferior). A etiqueta "BLOODMAGE 1995" continua.
4. Criar `src/components/menu/TitleMenu.tsx`: `role="dialog"`, `aria-label="Grimório & Opções"`, `fixed inset-0 z-40`, fundo opaco `#0E0B10`, coluna única com rolagem, itens `<button>` com altura mínima 48 px e texto `#E8E2D4`, nesta ordem no DOM: CONTINUAR, CAMPANHA, ARCADE, ÁRVORE DE TALENTOS, BESTIÁRIO & LORE, CONQUISTAS, RECORDES, AJUSTES, TESTE DE ÁUDIO, SOM: LIGADO/DESLIGADO (`aria-label="Alternar Áudio"`), e o X (`aria-label="Fechar"`, visualmente no canto superior direito). Remover os dois botões do cabeçalho.
5. Criar `src/components/menu/useTitleInput.ts` (teclado e gamepad; lê `navigator.getGamepads()[0]`; o estado anterior começa como "pressionado"; cancela o `requestAnimationFrame` e os listeners ao desmontar).
6. `useGamepadUINavigation.ts`: ao ativar (`isActive` vira true ou montagem), iniciar `prevButtonA/B/StartPressedRef` em `true`.
7. `App.tsx`: passar `isCampaignConfirmOpen={showCampaignConfirm}` ao `MainMenu`; no `handleKeyDown`, ignorar `O` quando `gameState === 'menu'`.
8. "Janela aberta" = qualquer de `isSettingsOpen`, `isHighScoresOpen`, `isAchievementsOpen`, `isTalentsOpen`, `isBestiaryOpen`, `isInventoryOpen`, `isPrestigeOpen`, `isObservabilityOpen`, `isSoundTestOpen`, `isCampaignConfirmOpen`.
9. Docs: `docs/ui/modals-and-screens.md` (incluir remover o ponto sobre `onStartGame`), `docs/ui/input-and-controls.md`, `docs/testing/e2e-tests.md`.

### Entradas
| Entrada | Tela inicial | Menu |
|---|---|---|
| Toque/clique | abre o menu | aciona o alvo |
| Tecla (exceto Shift, Ctrl, Alt, Meta, CapsLock, F1–F12, `repeat` e combinações com Ctrl/Alt/Meta) | abre o menu, sem outra ação (`preventDefault` e `stopImmediatePropagation` em captura) | setas movem o foco em ciclo; Enter/Espaço acionam; C = Continuar; P = Campanha; O e Esc voltam à tela inicial; M mantém o atalho global |
| A | abre o menu | aciona o item focado (foco inicial: CAMPANHA) |
| Start | inicia a Campanha | aciona o item focado |
| X | inicia o Arcade | nada |
| Y / Select | abre o menu | Select volta; Y nada |
| D-pad / B | nada | D-pad move o foco; B volta à tela inicial |

`O` na tela inicial é uma tecla qualquer (abre o menu).

## Fora de escopo
Layout em duas colunas (UI-08); Ajustes e Recordes (seguem em Phaser); i18n do menu; itens novos.

## Arquivos e contratos
Criar os três arquivos de `src/components/menu/` e `TitleMenu.test.tsx`. Alterar `TitleScene.ts`, `MainMenu.tsx`, `App.tsx`, `useGamepadUINavigation.ts`, `tests/e2e/helpers/menu.ts` (passa a usar `getByRole('button', { name })`, abrindo o menu antes), `gamepad-menu.spec.ts`, `main-menu.spec.ts`, golden. Callbacks: os props atuais de `MainMenu`; Bestiário = `setBestiaryOpen(true)`. Eventos de ponteiro dos overlays: `stopPropagation` e `stopImmediatePropagation`. Não tocar `gameStore.ts`.

## Critérios de aceite
- **TI-1** Enquanto a tela inicial está visível, o MainMenu não deve exibir botão de jogo, áudio ou Recordes.
- **TI-2** Quando o botão da tela inicial recebe `click` precedido de `pointerdown` nele, o MainMenu deve abrir o menu.
- **TI-3** Se o gesto que pulou o Splash não começou no botão da tela inicial, então o MainMenu deve permanecer na tela inicial.
- **TI-4** Quando uma tecla válida é pressionada na tela inicial, o MainMenu deve abrir o menu sem acionar outro atalho.
- **TI-5** Se A, Start, X, Y ou Select já está segurado quando a tela aparece, então o MainMenu deve ignorá-lo até ser solto.
- **TI-6** Quando uma entrada da tabela ocorre, o MainMenu deve executar a ação correspondente.
- **TI-7** Se A abriu o menu e continua segurado, então o menu não deve acionar item.
- **TI-8** Enquanto há janela aberta, o MainMenu deve ignorar teclado, toque e A/Start/X/Y/Select.
- **TI-9** Enquanto há janela aberta sobre o menu, quando B é pressionado, o MainMenu deve fechar Teste de Áudio, Ajustes ou Recordes (as demais janelas tratam o próprio B).
- **TI-10** Quando CAMPANHA é acionada com progresso salvo, o App deve pedir confirmação.
- **TI-11** Enquanto `gameState` é `menu`, a tecla O não deve abrir a Observabilidade.
- **TI-12** A TitleScene não deve chamar `add.text`, `setInteractive` nem registrar listener de input.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| TI-1 a TI-9, TI-11 | `TitleMenu.test.tsx` (eventos sintéticos, gamepad falso) e `gamepad-menu.spec.ts`: A, A inicia a Campanha; Start e X na tela inicial; Y, A aciona CAMPANHA |
| TI-3 | e2e: tocar durante o Splash e conferir a tela inicial |
| TI-10 | GM-5 adaptado (Start) |
| TI-12 | `grep`; `pnpm run verify` |
| Toque em celular real | **não validado: precisa de playtest humano** |
