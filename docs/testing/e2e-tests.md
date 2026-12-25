# Testes E2E e Golden (Playwright)

**Mestre:** [testing](README.md)
**Status:** verificado
**Verificado em:** 2026-12-25
**Método:** estático
**Fonte:** `.husky/pre-commit`, `src/`, `./tests/e2e`, `src/App.tsx`

Nota de verificação: os testes de menu foram executados em 2026-12-25 (Linux, Chromium pré-instalado); o restante, por leitura estática e listagem.

Descrição dos testes em `tests/e2e/` e da configuração do Playwright. Conferido por leitura de `playwright.config.ts`, dos arquivos `*.spec.ts`, de `package.json`, de `src/` e da [ADR 0009](../decisions/0009-testes-pre-commit-e-e2e.md).

## Como rodar

| Comando | Efeito | Validado |
|---|---|---|
| `pnpm run e2e` | `playwright test` (não existe `test:e2e`) | parcial: suíte completa não executada; em 2026-12-25 rodaram `menu`, `gamepad-menu`, `gameplay`, `golden`, `smoke` e `main-menu` |
| `pnpm run e2e:update` | `playwright test --update-snapshots` | não validado |
| `npx playwright test --list` | lista os testes, projeto `chromium` | validado em 2026-12-25: 73 testes em 14 arquivos |

## Configuração (`playwright.config.ts`)

| Item | Valor |
|---|---|
| Pasta | `./tests/e2e` |
| Execução | `workers: 1`, `fullyParallel: false`, `retries: 0`, timeout de 90 s por teste |
| Projeto | `chromium` (Desktop Chrome), viewport 1280x720 |
| Servidor | `webServer` roda `npm run dev` e espera `http://localhost:3000`; `reuseExistingServer: true` |
| Artefatos | trace `retain-on-failure`, screenshot `only-on-failure`, sem vídeo |
| Reporter | `list` |

## Arquivos

| Arquivo | Testes | O que cobre |
|---|---|---|
| `smoke.spec.ts` | 8 | Fumaça de uma partida: Arcade abre e o jogador se move, troca de andar (10 andares no Arcade e as zonas da Campanha, sem acúmulo de objetos), ataque básico, morte e volta ao menu, inventário; qualquer `pageerror` reprova. Executado em 2026-12-24 com o Chromium pré-instalado |
| `game-over-mobile.spec.ts` | 3 | Tela de morte em 667x375 e 844x390 (botões visíveis) e leiaute em 1280x720 |
| `main-menu.spec.ts` | 3 | Sequência de splash ("DOS.V 6.66"), menu principal visível com um `canvas`, botão "Alternar Áudio" |
| `gameplay.spec.ts` | 1 | Congela o relógio, aciona `ARCADE` no menu e espera `#phaser-container canvas` |
| `menu.spec.ts` | 5 | UI-09, ME-1 a ME-3: `CONTINUAR`, `ARCADE`, `CAMPANHA`, `AJUSTES` e `RECORDES` pelo nome |
| `gamepad-menu.spec.ts` | 6 | UI-09, GM-1 a GM-5: A, Start, X, Y, Select e B no menu principal, com gamepad falso |
| `golden.spec.ts` | 3 | Screenshots de referência: menu principal, modal de configurações e modal de recordes (`maxDiffPixelRatio: 0.02`); usa `page.clock` para congelar animações |
| `spec10-validation.spec.ts` | 2 | Entra no jogo via `window.useGameStore` e `window.gameScene`, captura imagens dos 8 inimigos e do ambiente em `tests/e2e/screenshots/` |
| `safe-house-animations.spec.ts` | 11 | Canvas sem tela preta, boot da `GameScene`, bioma Safe House (`/?biome=safe_house`), Maelen, lareira, portal, baú, props, limpeza no shutdown, FPS e ausência de erros de console |

## Menu principal

O menu é desenhado no canvas. `tests/e2e/helpers/menu.ts` é o único lugar com as coordenadas (960x540):

- `openMainMenu(page)`: carrega o jogo e espera a splash sair.
- `clickMenu(page, nome)`: espera o menu aceitar o ponteiro (cursor de mão sobre o troféu), clica e repete até o efeito aparecer (store ou diálogo). Itens do submenu abrem `OPÇÕES` antes. `OPÇÕES` e `VOLTAR` recebem um clique sem confirmação (só mudam o canvas).

## Ganchos de teste que existem no código

| Gancho | Definido em |
|---|---|
| `window.useGameStore` | `src/App.tsx` (linha 41, sem guarda de ambiente) |
| `window.gameScene` | `src/game/scenes/GameScene.ts` (linha 227; zerado no shutdown) |
| Parâmetro de URL `biome` | `src/game/systems/DungeonFlowController.ts` (linha 325, lido de `window.location.search`) |

## Problemas encontrados

| Problema | Evidência |
|---|---|
| `safe-house-animations.spec.ts` (11 testes) usa `window.__PHASER_GAME__` em 20 pontos, mas nada em `src/` nem em `index.html` o define; os ganchos existentes são `window.useGameStore` e `window.gameScene` (`gameScene.game` dá a instância Phaser) | `grep` por `__PHASER_GAME__`: 20 ocorrências só no spec. Falha provável, não confirmada por execução. A [ADR 0009](../decisions/0009-testes-pre-commit-e-e2e.md) (aprovada) decide trocar por `window.gameScene.game`; a troca ainda não foi feita no spec |
| Baselines de `golden.spec.ts-snapshots/`: `main-menu`, `settings-modal` e `high-scores-modal`, cada um em `chromium-linux` e `chromium-win32`; os `win32` de Ajustes e Recordes são anteriores ao UI-09 e não foram conferidos | Playwright nomeia o baseline por plataforma |
| O e2e depende do dev server na porta 3000; `vite.config.ts` usa `strictPort: true` (porta 3000 ou `PORT`) e o `webServer` chama `npm run dev` | `playwright.config.ts`, `vite.config.ts`, `package.json` (`dev`) |
| Nenhum hook nem CI executa os e2e: `.husky/pre-commit` roda só `docs:check` e `verify`; não existe `.github/` | `.husky/pre-commit`, `ls` |
| Logo após o menu aparecer (menos de 1 s), o Phaser ainda usa a posição antiga do canvas: um clique em `OPÇÕES` aciona `CAMPANHA` | Observado em 2026-12-25 com 0 e 300 ms de espera (com 1 s, correto); o auxiliar espera antes de clicar |
| A confirmação "Recomeçar Campanha" (150 ms ou mais) e a Árvore de Talentos (falha intermitente com 300 ms), abertas com A no gamepad, podem fechar sozinhas se A continuar pressionado | `useGamepadUINavigation` trata o A já pressionado como toque novo ao montar; observado em 2026-12-25; `GM-3` e `GM-5` soltam A assim que a janela aparece (no `GM-3`, por um `MutationObserver` na página: soltar pelo Playwright chega tarde) |

## Não validado

- Se os demais testes e2e passam (executados em 2026-12-25 só `menu`, `gamepad-menu`, `gameplay`, `golden`, `smoke` e `main-menu`).
- Que os baselines `win32` vêm do ambiente do responsável (inferido só pelo nome do arquivo).
- Que `spec10-validation.spec.ts` funciona; só foi lida a estrutura.
