# Modais e telas (referência)

**Mestre:** [ui](README.md)
**Status:** verificado
**Verificado em:** 2026-12-27
**Método:** estático
**Fonte:** `src/components/ui/`, `src/App.tsx`, `src/components/ui/ModalBase.tsx`, `src/data/talents.json`

Inventário das telas e modais fora do HUD de jogo: `src/components/*.tsx` e `src/components/ui/`. HUD, controles e hooks estão em hud.md; Conquistas e Códice em achievements.md. Leitura estática.

## Como os modais são montados

- Flags de abertura vivem no `gameStore` (`isSettingsOpen`, `isHighScoresOpen`, `isAchievementsOpen`, `isInventoryOpen`, `isTalentsOpen`, `isPrestigeOpen`, `isObservabilityOpen`, `isSoundTestOpen`, `isBestiaryOpen`); `levelUpData` e `gameOverStats` fazem o papel de flag para LevelUp e GameOver. `App.tsx` importa todos com `lazy` + `Suspense` e os renderiza dentro de `AnimatePresence`. Pausa e janelas da partida congelam a simulação (`PauseSystem`); o nível usa a fila `levelUpQueue`.
- Com qualquer um aberto, `soundEngine.setBGMMuffled(true)` abafa a trilha.
- `ModalBase` (`ui/ModalBase.tsx`): moldura gótica (`role="dialog"`, `aria-modal`), props `title`, `subtitle?`, `onClose`, `children`; fecha com Esc ou botão X; chama `useGamepadUINavigation` (B fecha); bloqueia `pointerdown` (`stopPropagation` + `stopImmediatePropagation`) para não vazar ao jogo. Só 4 consumidores: `AchievementsModal`, `CodexModal`, `PrestigeModal` e o aviso "Recomeçar Campanha" de `App.tsx`. Os demais modais têm moldura própria.
- Tela baixa (até 500px de altura, variante `short:` de `src/index.css`): `ModalBase`, `TalentsModal`, `SoundTestModal` e `ObservabilityModal` compactam a moldura; somem os subtítulos (no de Observabilidade, a linha da sessão) e os rodapés de Teste de Áudio e Observabilidade (o X do cabeçalho fecha). Na Observabilidade o painel inteiro rola. Testado em `tests/e2e/short-screen-modals.spec.ts`; legibilidade em aparelho real não validada.
- Modais cujo conteúdo é uma cena Phaser própria (instância extra de `Phaser.Game`): `MainMenu` (`TitleScene`), `SettingsModal` (`SettingsScene`), `HighScoresModal` (`RecordsScene`). As três cenas só desenham a arte (a UI é React por cima); só o `SettingsModal` usa `game.registry`, para o `crtFilter`.

## Componentes

| Componente | Papel | Store/ações usadas | Onde é montado |
|---|---|---|---|
| `SplashScreen` | boot falso (6 linhas de log a cada 250 ms, depois fade de 800 ms); qualquer tecla ou toque pula e tenta travar paisagem | nenhuma; `onComplete` | `App.tsx` (`isBooting`) |
| `MainMenu` | hospeda `TitleScene` (só arte, centralizada só pelo `autoCenter` do Phaser) e, por cima, a tela inicial ou o menu (estado local `screen`, sempre `start` ao montar); espelha o menu aberto em `isTitleMenuOpen` (a cena esconde o logo dela); calcula se há janela aberta e fecha com B só o Teste de Áudio sem os Ajustes por baixo (Recordes, Ajustes e o Teste de Áudio sobre os Ajustes têm o próprio dono do B) | flags `is*Open`, `setBestiaryOpen`, `setTalentsOpen`, `setTitleMenuOpen`; props `onStart*`, `onOpen*`, `isCampaignConfirmOpen` (`isMuted` e `onToggleMute` chegam do `App` e não são usadas) | `App.tsx` (`gameState === 'menu'` sem `gameOverStats`) |
| `menu/StartScreen` | tela inicial: um botão de tela inteira, "PRESSIONE PARA INICIAR"; só abre o menu se o gesto começou nele (o que pula o Splash não conta) | nenhuma; props | `MainMenu` |
| `menu/TitleMenu` | lista única e centrada sobre a arte do título (véu radial, logo `title-logo.png` no topo, sem caixas nem título): CONTINUAR, CAMPANHA, ARCADE, GRIMÓRIO e AJUSTES. GRIMÓRIO troca a lista por TALENTOS, BESTIÁRIO, CONQUISTAS, RECORDES e VOLTAR (B, Esc, O e Select voltam um nível). Por 350 ms após a troca de lista, toque e mouse não acionam item (toque duplo cairia no item novo); teclado e gamepad não esperam. Press Start 2P 24 px em linhas de 50 px e 320 px de largura; abaixo de 360 px de altura tudo encolhe na proporção de 390, com linha de 48 px ou mais, e a lista rola. Item focado em dourado com gota de sangue; acento de Ó e Á desenhado por CSS (a fonte os encolhe). X de 48x48 a 44 px da direita (ou fora da `safe-area`, o que for maior) volta à tela inicial. Foco inicial em CONTINUAR com progresso de campanha (`hasSavedCampaign()`: zona fora da `safe_house`, capítulo acima de 1, alguma flag ou quest, ou mais de uma zona descoberta), senão CAMPANHA; só jogar Arcade não conta. `inert` com janela aberta. Estilos em `src/index.css` (`.title-*`). Testado em `tests/e2e/menu.spec.ts`; aparência e toque em aparelho não validados | nenhuma; props | `MainMenu` |
| `LandscapeHost` | em aparelho com `(pointer: coarse)`, a janela principal não inicia o jogo: mostra um iframe da mesma origem (`?frame=0`) que o CSS `.landscape-host-frame` (`src/index.css`) gira 90° em retrato, descontando as `safe-area`; a altura vem de `100dvh`; no iPhone instalado sobra uma faixa preta embaixo (TEC-32, [spec](../specs/defining/bug-ui-pwa-iphone-faixa-preta.md)); girar o aparelho não recarrega ([ADR 0016](../decisions/0016-paisagem-forcada-por-quadro-girado.md)) | nenhuma | `main.tsx` (`shouldHostLandscape`), no lugar de `App` |
| `PauseMenu` | menu de pausa único: "JOGO PAUSADO", abates e pontos, grade de 2 colunas (Continuar, Inventário, Talentos, Prestígio, Recordes, Skills no HUD, Ajustes Rápidos, Config, Sair; 48 px ou mais) e, com contratos na run, coluna de 220 px com `ContractHUD`. As janelas abrem sem mudar `gameState`; fechar volta à pausa. Some com Ajustes Rápidos, Recordes, Skills no HUD ou edição de HUD abertos (ficam no HUD, abaixo dele). Start continua a partida, sem clicar. Testado em `PauseMenu.test.tsx` e `tests/e2e/pause-menu.spec.ts`; toque em aparelho não validado | `gameState`, `playerStats`, `activeContracts`, `hasOpenWindow`; `set*Open`, `setGameState` | `App.tsx` |
| `SettingsModal` | caixa 16:9 com a arte da `SettingsScene` e o `SettingsPanel` por cima: Voltar fixo no canto, lista rolável em grupos (Áudio, Controles, Imagem; uma opção por linha de 48 px ou mais) e barra APLICAR / RESTAURAR PADRÕES / SAIR; opções e gravação em [settings.md](settings.md). Testado em `SettingsPanel.test.tsx` e `tests/e2e/settings.spec.ts` (568x320, 844x390 e 1280x720); arrasto em aparelho real não validado | props `settings`, `onUpdateSettings` (-> `updateSettings`), `onClose` | `App.tsx` (`isSettingsOpen`; também pelo botão CONFIG da pausa) |
| `HighScoresModal` | Salão dos Recordes em React sobre a arte da `RecordsScene` (canvas sem ponteiro), numa caixa 16:9: título, tabela `#`, `BRUXO`, `NÍVEL`, `PONTOS` com os três primeiros destacados e VOLTAR (48 px ou mais). Linhas de `buildRecordEntries` (`src/utils/recordEntries.ts`: até 8, por pontos). Gamepad: A e B; Start não clica. Testado em `HighScoresModal.test.tsx` e `tests/e2e/records.spec.ts`; aparência e toque em aparelho não validados | prop `scores` | `App.tsx` |
| `LevelUpModal` | escolha de 1 entre `options` (`UpgradeOption`, selo de raridade); gamepad em grade de 3 colunas, sem fechar | `levelUpData` (via `App`); `onSelectOption` -> `GameScene.applyUpgradeChoice` | `App.tsx` |
| `GameOverModal` | resumo (nível, andar, abates, pontuação, curativos); painel limitado à altura da tela (94dvh; 100dvh a partir de 720px) com rolagem; abaixo de 480px de altura fica compacto, estatísticas em 4 colunas e botões lado a lado; botões "RENASCER NA VILA (PERDA DE XP)" (`setRespawnRequested(true)`) e menu principal (`onGoHome`) | `setRespawnRequested`; props `stats`, `onRestart`, `onGoHome` | `App.tsx` (`gameOverStats`). `onRestart` é recebido, mas os botões visíveis não o chamam No Arcade o botão é "Nova partida". |
| `InventoryModal` | arma, armadura e 3 slots de relíquia (equipar/desequipar), atributos efetivos (HP, dano, recarga, vampirismo com bônus de relíquia), histórico de loot, catálogo de relíquias (`relics.json`) com filtro todas/desbloqueadas/equipadas | `equipment`, `playerStats`, `recentLootLog`, `unlockedRelics`, `equipRelicById`, `unequipRelicById`, `getRelicModifiers` | `App.tsx` (atalho I; pausa) Mostra a relíquia temporária, com REMOVER (`unequipTemporaryRelic`). |
| `TalentsModal` | árvore de 9 talentos (`talents.json`: categoria offense/defense/utility, `maxLevel`, `costPerLevel`, `exclusive_with`); compra com cristais | `bloodCrystals`, `talentLevels`, `upgradeTalent(id, custo)` (recusa sem saldo ou se exclusivo já tem nível) | `App.tsx` (atalho T; menu; pausa) |
| `PrestigeModal` | Selos de Sangue (5 tipos), dificuldade (NORMAL, PESADELO exige prestígio 1, INFERNO exige 3) e botão de sacrifício com confirmação; testado em `PrestigeModal.test.tsx` | `prestige`, `playerStats`, `canPrestige`, `performPrestige`, `allocateBloodSeal`, `setDifficulty`, `getPrestigeModifiers` | `App.tsx` (atalho P; pausa) |
| `AchievementsModal` | ver achievements.md | `achievements`, `runStats`, `redeemAchievement` | `App.tsx` |
| `CodexModal` | ver achievements.md | `codexState`, `claimCodexMilestone`, `getLoreCompletionPercentage`, `bloodCrystals` | `App.tsx` |
| `ObservabilityModal` | diagnóstico: abas logs, telemetria e sistema; exporta logs em JSON (`bloodmage_diagnostics_<sessão>.json`), limpa logs; lê `logger` e `telemetry`, sem store | nenhuma | `App.tsx` (atalho O) |
| `SoundTestModal` | teste de áudio: temas BGM sintetizados (3 listados no componente), amostras `.wav` em `/audio_samples/`, controle de mudo/volumes | `isMuted`, `toggleMute`, `settings`, `updateSettings`; prop `isOpen` | `App.tsx` (atalho M; botão no grupo Áudio dos Ajustes) |
| `BestiaryModal` | wrapper que apenas renderiza `CodexModal` | nenhuma | **não montado** (só `CodexModal` é usado) |

Overlays de `App.tsx` sem componente próprio: aviso "Atualização disponível" (só no menu principal; botões "Atualizar agora"/"Depois"; ver [pwa.md](../operations/pwa.md)) e confirmação "Recomeçar Campanha" (`executeStartCampaign` apaga progresso de campanha), filtro CRT (`settings.crtFilter`).

## Pasta `ui/`

58 arquivos. Usados pelo jogo: só `ModalBase.tsx`. Em `src/components/ui/`:

| Grupo | Arquivos | Situação |
|---|---|---|
| Próprios do jogo | `ModalBase`, `OfflineStatusBadge`, `PWAInstallBanner` | `ModalBase` montado; os dois outros **não montados** (recebem estado de `usePWA` por props, mas ninguém chama `usePWA`) |
| shadcn/Radix genéricos | os outros 55 (`button`, `dialog`, `toast`, `toaster`, `sidebar`, `chart`, ...) | só se importam entre si; nenhum é importado por componentes do jogo (`App.tsx` e `main.tsx` não os usam); `toaster` não é montado; `src/pages/not-found.tsx` importa `ui/card` e não é referenciado por `App.tsx` nem `main.tsx` |

## Onde fica no código

- `src/App.tsx` (montagem e flags), `src/components/*.tsx`, `src/components/menu/` (tela inicial, menu e `useTitleInput`), `src/components/ui/ModalBase.tsx`.
- Cenas Phaser do título e dos modais: `src/game/scenes/TitleScene.ts`, `SettingsScene.ts`, `RecordsScene.ts`.
- Dados: `src/data/talents.json`, `relics.json`, `upgrades.json`; estado em `src/store/gameStore.ts` (`talentLevels`, `prestige`, `equipment`, `unlockedRelics`, `settings`, `highScores`).
