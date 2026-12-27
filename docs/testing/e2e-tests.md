# Testes E2E e Golden (Playwright)

**Mestre:** [testing](README.md)
**Status:** verificado
**Verificado em:** 2026-12-27
**Método:** estático
**Fonte:** `.husky/pre-commit`, `src/`, `./tests/e2e`, `src/App.tsx`

Nota de verificação: os testes de menu foram executados em 2026-12-25 (Linux, Chromium pré-instalado); o restante, por leitura estática e listagem.

Descrição dos testes em `tests/e2e/` e da configuração do Playwright. Conferido por leitura de `playwright.config.ts`, dos arquivos `*.spec.ts`, de `package.json`, de `src/` e da [ADR 0009](../decisions/0009-testes-pre-commit-e-e2e.md).

## Como rodar

| Comando | Efeito | Validado |
|---|---|---|
| `pnpm run e2e` | `playwright test` (não existe `test:e2e`) | parcial: suíte completa não executada; em 2026-12-25 rodaram `menu`, `gamepad-menu`, `gameplay`, `golden`, `smoke`, `main-menu`, `settings` e `records` |
| `pnpm run e2e:update` | `playwright test --update-snapshots` | não validado |
| `npx playwright test --list` | lista os testes, projeto `chromium` | validado em 2026-12-27: 164 testes em 22 arquivos |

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
| `smoke.spec.ts` | 16 | Fumaça de uma partida: Arcade abre e o jogador se move, troca de andar (10 andares no Arcade e as zonas da Campanha, sem acúmulo de objetos), ataque básico, morte e volta ao menu, inventário; qualquer `pageerror` reprova. Executado em 2026-12-24 com o Chromium pré-instalado |
| `game-over-mobile.spec.ts` | 3 | Tela de morte em 667x375 e 844x390 (botões visíveis) e leiaute em 1280x720 |
| `main-menu.spec.ts` | 9 | Splash, tela inicial, menu principal e botões por nome |
| `gameplay.spec.ts` | 1 | Congela o relógio, aciona `ARCADE` no menu e espera `#phaser-container canvas` |
| `menu.spec.ts` | 27 | UI-09 (ME-1 a ME-3) e UI-14 (lista única: MD-1 a MD-5, MD-7 e MD-8 em 568x320, 844x390 e 1280x720) |
| `settings.spec.ts` | 17 | Ajustes em React (UI-02): só a lista rola, sem sobreposição nem texto estourando em 568x320, 844x390 e 1280x720 (pt-BR e en-US), slider por mouse, teclado e toque (inclusive o gesto cancelado pela rolagem), e fechar por botão ou B |
| `gamepad-menu.spec.ts` | 8 | Tela inicial e menu com gamepad falso, inclusive botão segurado na abertura |
| `gamepad-pause.spec.ts` | 2 | Gamepad falso em jogo: analógico move; Esc e Start alternam a pausa, sem clicar no botão focado; Ajustes Rápidos abertos pela pausa voltam a ela; I, T e P |
| `pause-menu.spec.ts` | 4 | HUD em 800x414 e 568x320: botão "Pausar" de 48x48, topo direito fora do painel de vida, pausa dentro da tela e "SKILLS NO HUD" por toque |
| `hud-arc.spec.ts` | 6 | HUD em 800x414, 568x320 e 568x320 canhoto: arco de skills sem cobrir o minimapa fechado nem a pausa; minimapa amplia para 200 px no toque e fecha |
| `golden.spec.ts` | 3 | Screenshots de referência: menu principal, modal de configurações e modal de recordes (`maxDiffPixelRatio: 0.02`); usa `page.clock` para congelar animações |
| `records.spec.ts` | 2 | UI-10 (RC-4): Recordes em 568x320 e 1280x720 com VOLTAR visível sem rolagem, tabela acima dele, e fechamento |
| `pwa-offline.spec.ts` | 6 | DIS-02 (PC-2, PC-3): menu e fontes com o servidor desligado; DIS-04 (OF-1, OF-2): a partida carrega a janela que falhou no menu e abre todas com o cache apagado, sem rede ou depois de outra janela confirmar a versão nova; DIS-05 (AG-5): sem cache e sem rede, o menu abre as suas janelas e inicia a partida; faz dois builds e sobe o próprio `preview` na porta 4183 |
| `pwa-recovery.spec.ts` | 14 | DIS-03 (RC-1 a RC-4): versões quebradas de verdade, tela de recuperação, "Atualizar" com versão nova, sem ela e sem rede, aparelho lento e hospedeira em paisagem; faz quatro builds e sobe o próprio `preview` na porta 4184 com os cabeçalhos do `vercel.json` |
| `spec10-validation.spec.ts` | 2 | Entra no jogo via `window.useGameStore` e `window.gameScene`, captura imagens dos 8 inimigos e do ambiente em `tests/e2e/screenshots/` |
| `safe-house-animations.spec.ts` | 11 | Canvas sem tela preta, boot da `GameScene`, bioma Safe House (`/?biome=safe_house`), Maelen, lareira, portal, baú, props, limpeza no shutdown, FPS e ausência de erros de console |

## Menu principal

A tela inicial e o menu são React (`src/components/menu/`). Os auxiliares de `tests/e2e/helpers/menu.ts` (`openStartScreen`, `ensureMenuOpen`, `openMainMenu`, `clickMenu`) acham os botões pelo nome acessível, sem coordenadas do canvas. `clickMenu` de um item do Grimório abre GRIMÓRIO antes.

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
| Baselines de `golden.spec.ts-snapshots/`: `main-menu`, `settings-modal` e `high-scores-modal`, cada um em `chromium-linux` e `chromium-win32`; os `linux` do menu principal e de Ajustes foram refeitos no UI-14; os `win32` desses dois mostram a tela antiga e precisam ser refeitos no Windows (`pnpm run e2e:update`); o `win32` de Recordes é anterior ao UI-09 e não foi conferido | Playwright nomeia o baseline por plataforma |
| O e2e depende do dev server na porta 3000; `vite.config.ts` usa `strictPort: true` (porta 3000 ou `PORT`) e o `webServer` chama `npm run dev` | `playwright.config.ts`, `vite.config.ts`, `package.json` (`dev`) |
| Nenhum hook nem CI executa os e2e: `.husky/pre-commit` roda só `docs:check` e `verify`; não existe `.github/` | `.husky/pre-commit`, `ls` |

## Não validado

- Se os demais testes e2e passam (executados em 2026-12-25 só `menu`, `gamepad-menu`, `gameplay`, `golden`, `smoke`, `main-menu`, `settings`, `gamepad-pause`, `pause-menu`, `hud-overlays`, `hud-arc`, `quick-settings-mobile`, `dash-touch`, `records`, `pwa-offline` e `pwa-recovery`).
- `dash-touch.spec.ts` é instável: um nível ganho durante o teste congela a recarga da esquiva e o teste estoura o tempo (visto em 2026-12-25, também na `main` em 145add3, antes do arco novo).
- Que os baselines `win32` vêm do ambiente do responsável (inferido só pelo nome do arquivo).
- Que `spec10-validation.spec.ts` funciona; só foi lida a estrutura.
