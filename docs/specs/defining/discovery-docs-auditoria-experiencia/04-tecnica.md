# Auditoria técnica de desempenho, robustez, áudio e PWA (TEC)

**Mestre:** [auditoria](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** D
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

HEAD auditado: `615960f`. Nenhum arquivo do repositório foi editado; `git status` limpo ao final.

## Veredito

O jogo passa em typecheck, 553 testes e build, mas tem **4 defeitos críticos que o jogador encontra na primeira sessão**: renascer não funciona, a tela de morte não cabe em celular deitado, inventário/talentos/diálogo não pausam, e cada saída para o menu deixa um jogo Phaser inteiro vivo (com cerca de 16 reinícios o navegador passa a derrubar contextos WebGL). Nenhum teste cobre esses caminhos.

## Verificações executadas

| Comando | Resultado |
|---|---|
| `pnpm run typecheck` / `typecheck:game` | OK, sem erros |
| `pnpm run test` | 54 arquivos, 553 testes, todos passam |
| `pnpm run test:coverage` | 90,9% statements, mas só de 7 arquivos escolhidos em `vitest.config.ts` |
| `pnpm run build` | OK; aviso de chunk > 500 kB; PWA: 78 entradas, **15.130 KiB** de precache |
| `pnpm run e2e` | **não executado** |
| Sonda Playwright própria sobre `vite preview` (844x390, Chromium + SwiftShader) | usada em TEC-01 a 04 e 06. FPS de SwiftShader **não** representa celular |

### Chunks do build

| Chunk | Tamanho | gzip |
|---|---|---|
| phaser | 1.387 kB | 372 kB |
| vendor | 438 kB | 137 kB |
| PhaserGame | 299 kB | 83 kB |
| index | 205 kB | 57 kB |
| GameplayHUD | 72 kB | 19 kB |
| CSS | 164 kB | 24 kB |
| modais (cada) | 2,6 a 17 kB | 1 a 5 kB |
| PNGs de UI (10) | 477 a 842 kB cada | — |

Medido no preview: menu baixa **6,35 MB** (15 requests); entrar no jogo soma 0,6 MB. Início de partida: 2,2 a 2,4 s sem throttling, 3,6 s com CPU 4x (servidor local, sem latência de rede).

## Índice por severidade

| ID | Sev. | Achado | Esf. |
|---|---|---|---|
| TEC-01 | Crítico | `Phaser.Game` nunca é destruído (vazamento total por partida) | P |
| TEC-02 | Crítico | "Renascer na Vila" não faz nada e contamina a próxima partida | M |
| TEC-03 | Crítico | Tela de morte não cabe em celular deitado e não rola | P |
| TEC-04 | Crítico | Inventário, talentos, nível e diálogo não pausam | M |
| TEC-05 | Alto | App, HUD e PhaserGame re-renderizam a cada frame | M |
| TEC-06 | Alto | Sons contínuos presos após pausa, morte e saída | P |
| TEC-07 | Alto | Sem tratamento de app em segundo plano; retrato não pausa | P |
| TEC-08 | Alto | Todo tiro básico dispara a distorção de "medo" | P |
| TEC-09 | Alto | Partida não é salva; SAIR descarta tudo sem confirmar | G |
| TEC-10 | Médio | Morte desmonta o jogo na hora: efeitos de morte nunca aparecem | P |
| TEC-11 | Médio | Listeners acumulam em projéteis do pool a cada tiro | P |
| TEC-12 | Médio | Alocações por frame e textos/gráficos sem pool | M |
| TEC-13 | Médio | Mix sem barramento mestre, limiter, limite de vozes; mute não persiste | M |
| TEC-14 | Médio | Sem pausa por ESC / Start | P |
| TEC-15 | Médio | PWA/carregamento: PNGs duplicados e pesados, 15 MB de precache | M |
| TEC-16 | Médio | Carregamento sem feedback e sem recuperação de falha | P |
| TEC-17 | Médio | Testes não cobrem ciclo de vida; sem CI; e2e desatualizado | M |

---

## Críticos

### TEC-01 — `Phaser.Game` nunca é destruído
**Status:** confirmado (execução + código).
**O jogador sente:** o jogo piora a cada morte ou volta ao menu; depois de muitas, tela preta ou canvas sem renderizar, sobretudo em celular.
**Evidência:**
- `src/game/PhaserGame.tsx:106` chama `loop.stop()` antes de `:111` `destroy(true)`. No Phaser 4.2.1, `destroy` só marca `pendingDestroy`; `runDestroy` roda dentro de `Game.step` (`node_modules/phaser/src/core/Game.js:712-720, 454-459`), que não roda mais com o loop parado.
- Depois de sair: `game.pendingDestroy === true`, as cenas e 164 texturas continuam vivas, `window.gameScene` ainda aponta para a cena antiga.
- 6 ciclos menu→jogo: heap 27,4 → 64,7 MB (**+6 MB/ciclo**), listeners 550 → 1067 (**+96/ciclo**).
- ~18 ciclos a mais: 12x `Too many active WebGL contexts. Oldest context will be lost`, 12x `WebGL Context lost. Renderer disabled`.
- Consequência: `shutdown`/`destroy` da `GameScene` (`GameScene.ts:656-700`) **nunca rodam**; toda a limpeza ali é código morto em produção.

**Plano:**
1. Remover `loop.stop()` e `scale.removeAllListeners()`; chamar só `destroy(true)`.
2. Se o loop estiver parado/oculto, forçar a destruição no frame seguinte (validar o caso com a aba oculta).
3. Rodar a limpeza da cena uma vez só (um método `teardown()` idempotente para `shutdown` e `destroy`; hoje o bloco está duplicado).
4. Depois do conserto, testar erros que o vazamento escondia (timers/callbacks após destroy).

**Aceite:** após 20 ciclos menu→jogo, nenhum aviso de contexto WebGL; heap após GC cresce < 5 MB no total; `JSEventListeners` estável (±10).
**Esforço:** P. **Decisão do responsável:** não.

### TEC-02 — "Renascer na Vila" não faz nada
**Status:** confirmado (execução).
**O jogador sente:** toca no botão principal da morte e nada acontece. Ao ir ao menu e começar de novo, a tela de morte antiga aparece **por cima da partida nova**.
**Evidência:**
- `App.tsx:231-233` faz `setGameState('menu')` na morte, o que desmonta o `PhaserGame`.
- `GameOverModal.tsx:121` só faz `setRespawnRequested(true)`; não fecha o modal.
- Quem consome é `PhaserGame.tsx:159-163`, desmontado. A flag fica `true` para sempre.
- Sonda: após o clique `{gameState:'menu', respawnRequested:true, over:true, canvases:0}`; após iniciar nova partida `over:true` continua.
- `respawnPlayer()` (penalidade de XP, cadáver saqueável, `GameScene.ts:758`) é, portanto, **inalcançável**.
- A spec `bug-ui-fora-do-react-e-codigo-morto` (critério UI-2) exige justamente `setRespawnRequested(true)`: esse critério está errado e precisa ser revisto. A spec só registra `onRestart` ignorado, não que o renascer não funciona.

**Plano:**
1. Na morte, não ir para `menu`: criar `gameState: 'dead'` (ou manter `playing` com a cena pausada) para o Phaser continuar montado.
2. No clique: `setRespawnRequested(true)`, `setGameOverStats(null)`, voltar a `playing`.
3. `respawnPlayer()` precisa também: `isPaused=false`, `physics.resume()`, limpar PostFX de morte, reiniciar BGM (`triggerGameOver` pausa física e para a música em `CombatEffectsSystem.ts:286-290`).
4. "Menu principal" e início de partida zeram `gameOverStats` e `respawnRequested`.
5. Gravar o recorde uma única vez por morte.

**Aceite:** teste de integração: morrer → tocar Renascer → mesmo `Phaser.Game`, jogador na vila com HP cheio, cadáver no local, modal fechado, música tocando; iniciar partida nova nunca mostra modal de morte.
**Esforço:** M. **Decisão:** sim, o que o arcade faz ao morrer. Recomendação: campanha renasce na vila; arcade oferece "Nova partida" (renascer com cadáver contraria o formato de recorde).

### TEC-03 — Tela de morte cortada em celular deitado
**Status:** confirmado (execução + captura).
**O jogador sente:** vê só o meio do painel; título cortado e os dois botões fora da tela. Fica preso, precisa recarregar.
**Evidência:** em 844x390 o botão está em `y=425` (viewport 390); o clique real do Playwright falha com "element is outside of the viewport". `GameOverModal.tsx:33` é `fixed inset-0 flex items-center` sem `overflow`; `:44` sem `max-h`. `LevelUpModal` e `ModalBase` têm `max-h-[9xvh] overflow-y-auto`; este não.
**Plano:** `max-h-[94dvh] overflow-y-auto` no painel; layout compacto em `max-height: 480px` (estatísticas em 4 colunas, botões lado a lado, sempre visíveis no rodapé); revisar `touch-action: none` de `index.html` para permitir rolagem dentro do painel (`touch-pan-y`).
**Aceite:** Playwright em 667x375, 844x390 e 1280x720: os dois botões dentro do viewport sem rolar.
**Esforço:** P. **Decisão:** não.

### TEC-04 — Modais não pausam o jogo
**Status:** confirmado (execução para inventário; código para os demais).
**O jogador sente:** abre o inventário, apanha e pode morrer lendo. Escolher upgrade de nível vira corrida às cegas com a tela 85% preta.
**Evidência:** `isPaused` só vem de `gameState === 'paused'` (`PhaserGame.tsx`, último effect). Com inventário aberto por 4 s: `paused:false`, HP **73 → 51**. `InventoryModal.tsx:112`, `TalentsModal.tsx:80`, `LevelUpModal.tsx:50`, `DialogueModal.tsx:167` cobrem a tela e nenhum altera `gameState`. `applyUpgradeChoice` comenta "game keeps running (no pause)".
**Plano:** seletor derivado `isSimulationBlocked` (inventário, talentos, prestígio, codex, conquistas, nível, diálogo, configurações, retrato, aba oculta); `PhaserGame` aplica em `isPaused` + `physics.pause()`, `time.paused`, `tweens.pauseAll()`, `anims.pauseAll()` (hoje o `isPaused` só corta o `update`; física, timers e tweens seguem). Zerar joystick ao bloquear (a spec de controles, CJG-8, cobre só o joystick).
**Aceite:** com qualquer modal aberto por 10 s, HP, posições dos inimigos e cooldowns não mudam.
**Esforço:** M. **Decisão:** sim. Recomendação: pausar todos; é ARPG solo. Se quiser nível sem pausa, trocar o modal por faixa não bloqueante.

---

## Altos

### TEC-05 — Árvore React inteira re-renderiza a cada frame
**Status:** confirmado (execução + código); custo em FPS no celular **não medido**.
**O jogador sente:** engasgos, bateria e aquecimento, sobretudo com HUD cheio.
**Evidência:** `GameScene.ts:1649-1650` envia `{...player.stats}` todo frame; `gameStore.ts:996` grava objeto novo. `App.tsx:63`, `PhaserGame.tsx:39`, `GameplayHUD.tsx:72` usam `useGameStore()` **sem seletor** (mais 14 componentes). Sonda: **1 commit React por frame** (razão 1:1).
**Plano:** (1) publicar stats só quando mudarem (comparar campos visíveis, HP/mana arredondados, no máximo 10 Hz); (2) seletores com `useShallow` em App, PhaserGame, HUD e filhos; (3) `React.memo` em Minimap, SkillsOverlay, PlayerStatus; (4) App não deve assinar `playerStats`. Cooldowns: o `setInterval` de 100 ms em `GameplayHUD.tsx:143-162` se recria a cada mudança de `activeCooldowns`; usar dependência estável.
**Aceite:** parado, sem dano: ≤ 2 commits/s; em combate: ≤ 15 commits/s; App e PhaserGame 0 commits.
**Esforço:** M. **Decisão:** não.

### TEC-06 — Camadas de áudio presas
**Status:** confirmado por código; BGM no menu confirmado por execução (39 osciladores criados em 3 s no menu). A audição dos drones presos não foi validada.
**O jogador sente:** zumbido, estática, drone grave e batimento de HP baixo continuam na pausa, na morte e no menu. A música fica muda na primeira visita ao menu e toca depois de sair de uma partida.
**Evidência:** `updateSpatialThreat`/`updateTinnitusState`/`updateTensionDrone` só são chamados de `updateThreatIndicator` (`GameScene.ts:1816-1832`), que para com `isPaused` (`:1046`). `stopBGM` (`soundEngine.ts:1075-1086`) não toca nesses nós. `setBGMLowHp(true)` nunca é revertido fora do `update`. Nada no teardown da cena chama `stopBGM`.
**Plano:** `soundEngine.silenceGameplayLayers()` (zera os três ganhos, `setLowHp(false)`) chamado ao bloquear a simulação, na morte e no teardown; definir um estado musical por tela (menu, jogo, pausa, morte).
**Aceite:** teste com `AudioContext` falso: após pausar/morrer/sair, os três ganhos vão a 0 em ≤ 1 s e `lowHp=false`.
**Esforço:** P. **Decisão:** sim, tema do menu. Recomendação: tocar `safe_house` no menu desde o primeiro gesto.

### TEC-07 — Segundo plano e retrato sem tratamento
**Status:** ausência confirmada por código; comportamento em aparelho é **hipótese**.
**O jogador sente:** atende uma ligação e volta direto no combate; no Android a música pode seguir tocando em segundo plano. Virar o celular para retrato cobre a tela, mas o jogo continua e pode matar.
**Evidência:** nenhum `visibilitychange` no jogo ou no áudio (só em `utils/logger.ts:290`). `RotateDeviceOverlay.tsx` não altera o store. `bgmSynthesizer.ts:345-350`: agendador em `setTimeout` com `while` de recuperação; com timer estrangulado e contexto ativo, agenda as notas atrasadas de uma vez (hipótese).
**Plano:** hook único `useAppLifecycle`: `hidden` ou retrato → `gameState='paused'` + `ctx.suspend()`; ao voltar, `ctx.resume()` mantendo a tela de pausa. No agendador, se `nextNoteTime < currentTime - 0.2`, saltar para `currentTime`.
**Aceite:** simular `visibilitychange`: estado vira `paused` e `ctx.state === 'suspended'`; retrato pausa; nenhum passo agendado no passado.
**Esforço:** P. **Decisão:** não.

### TEC-08 — Todo Blood Bolt dispara distorção de "medo"
**Status:** confirmado por código; efeito visual não observado.
**O jogador sente:** tela roxa, vinheta a 0,75 e distorção de 1,4 s a cada ataque básico, ou seja, quase o tempo todo. Cansa e esconde inimigos. Com o som mudo, o efeito some (comportamento incoerente).
**Evidência:** `soundEngine.ts:352-353` chama `window.__triggerFearDistortion(1400)` dentro de `playBloodBolt`; definido em `GameScene.ts:298`; `PostFXSystem.ts:291-311` aplica.
**Plano:** remover o acoplamento áudio→visual e o global em `window`; disparar "medo" só em evento de medo (chefe entra, HP crítico), a partir da cena.
**Aceite:** 20 tiros não chamam `triggerFearDistortion`; `soundEngine` não referencia `window.__*`.
**Esforço:** P. **Decisão:** sim, se o medo por disparo é intencional. Recomendação: não.

### TEC-09 — Partida não sobrevive a recarregar nem a SAIR
**Status:** confirmado por código.
**O jogador sente:** o navegador do celular descarta a aba, ou toca em SAIR, e perde nível, equipamento e andar. "Continuar" começa um personagem de nível 1.
**Evidência:** `Player.ts:116-130` sempre cria stats zerados; `localStorage.ts` não tem chave de stats nem equipamento da run; `App.tsx:358` SAIR vai ao menu sem confirmação.
**Plano:** curto: confirmar no SAIR dizendo o que se perde. Longo: snapshot versionado da run (stats, equipamento, andar, seed) em `localStorage.ts` com Zod, gravado ao mudar de andar, pausar e ocultar. Depende das decisões de `bug-persistencia-schemas-strict-e-migracao`.
**Aceite:** recarregar e "Continuar" restaura nível, XP, equipamento e andar.
**Esforço:** G. **Decisão:** sim. Recomendação: confirmação já; save da run na campanha; arcade sem save.

---

## Médios

### TEC-10 — Morte sem momento de morte
**Status:** confirmado por código.
**Sente:** a tela corta para o painel; flash, vinheta, tremor e glow de morte nunca são vistos.
**Evidência:** `CombatEffectsSystem.ts:286-313`: aplica efeitos e chama `onGameOver` no mesmo tick; `App.tsx:233` desmonta o jogo.
**Plano:** junto do TEC-02, atrasar o modal 1,2 a 1,5 s (animação + stinger de morte), com toque para pular.
**Aceite:** entre HP 0 e o modal há ≥ 1 s de cena renderizada. **Esforço:** P. **Decisão:** não (ajustar duração em playtest).

### TEC-11 — Listeners acumulam em projéteis reciclados
**Status:** confirmado por código; impacto não medido.
**Sente:** memória cresce em sessões longas.
**Evidência:** `PlayerSkillSystem.ts:254` chama `addSpellGlow(proj)` a cada tiro; `LightingPolish.ts:495-540` faz `sprite.once('destroy', …)` novo por chamada (retendo a luz); `:106-107` faz `off(removeBloom)` de uma closure recém-criada, que não remove a anterior. Se o sprite for reutilizado antes do próximo `update`, `glowLights.set` sobrescreve a luz sem remover (hipótese). `cleanup()` (`:543-562`) não remove os listeners de `update`.
**Plano:** um registro por sprite (`Map<sprite,{light,onUpdate,onDestroy}>`) com `releaseGlow(sprite)` no release do pool e no `cleanup`.
**Aceite:** após 500 tiros, `proj.listenerCount('destroy') <= 2` e `lights.lights.length` volta ao valor inicial.
**Esforço:** P. **Decisão:** não.

### TEC-12 — Alocações por frame e efeitos sem pool
**Status:** confirmado por código; pausas de GC **não medidas**.
**Sente:** microengasgos em hordas.
**Evidência:**
- `GameScene.ts:1103-1125`: array e objetos de todas as tochas recriados por frame para sombras.
- `:1649`: spread dos stats por frame.
- `update`: dois objetos de `updateConfig` de joystick por frame.
- `:1734+`: `offscreenThreats` e `sort` por frame; `isBossActive()` (`:1850`) chamado 3x por frame.
- `:965`: círculo + tween a cada 450 ms andando.
- `CombatEffectsSystem.ts:335` `add.text` por dano (cria textura de canvas e sobe para a GPU); `:370` `Graphics` por golpe.

**Plano:** cache das fontes de luz por mapa (só atualizar o item do jogador); `updateConfig` só quando `settings` mudar; `isBossActive` uma vez por frame; pool de textos (ou BitmapText) e de anéis/slashes.
**Aceite:** heap allocation profile de 30 s com 20 inimigos cai ≥ 50%; nenhum `add.text`/`add.graphics` após aquecimento.
**Esforço:** M. **Decisão:** não.

### TEC-13 — Mix de áudio
**Status:** código confirmado; qualidade sonora **não validada**.
**Sente:** estouro em combate denso, música quase inaudível contra os SFX, mute volta ligado após recarregar.
**Evidência:** todos os SFX conectam direto em `ctx.destination` (`soundEngine.ts`, ex.: `:347-372`); sem compressor, sem limite de vozes, sem intervalo mínimo por som. BGM = `0,3 × 0,22 = 0,066` (`bgmSynthesizer.ts` `setVolume`) contra `0,8 × 0,3–0,8` nos SFX. Buffers de ruído gerados por chamada em `playNova`, `playGoreExplosion`, `playSwing`, `playDash`. `isMuted` não é salvo (`gameStore.ts:585-589`).
**Plano:** barramentos `sfx`, `bgm`, `ui`, `ambience` → `DynamicsCompressor` → destino; máximo de vozes e cooldown por chave (~40 ms); ruído pré-gerado; persistir mute em `localStorage.ts`; recalibrar padrões ouvindo no celular. Fazer antes das specs `feature-audio-*`; `bug-audio-bgmgain-e-temas` cobre `bgmGain`, temas e sino.
**Aceite:** 30 SFX simultâneos: pico ≤ 0 dBFS em `OfflineAudioContext`; mute sobrevive a reload.
**Esforço:** M. **Decisão:** sim, volumes padrão. Recomendação: BGM percebida ~6 dB abaixo dos SFX.

### TEC-14 — Sem pausa por teclado ou gamepad
**Status:** confirmado por código.
**Sente:** ESC e Start não fazem nada no jogo.
**Evidência:** `Escape` só em `ModalBase.tsx:24` e `TitleScene.ts:647`; `buttons.start` é lido (`InputManager.ts:154`) e nunca consumido.
**Plano:** ESC/P/Start alternam pausa; ESC fecha o modal do topo. (`P` hoje abre Prestígio em `App.tsx`; usar ESC/Start.)
**Aceite:** ESC e Start pausam e retomam. **Esforço:** P. **Decisão:** não.

### TEC-15 — Peso de carregamento e precache
**Status:** confirmado (build).
**Sente:** menu lento em 4G; instalação/atualização baixa 15 MB.
**Evidência:** `dist/assets/ui/*.png` e `dist/assets/*-hash.png` são os **mesmos 10 arquivos duplicados** (~6,2 MB cada conjunto) e ambos entram no precache (`vite.config.ts:23`, `**/*.png`). Precache: 12,7 MB de PNG em 15,7 MB. WAVs (~3,9 MB, só para o Sound Test) vão no deploy. `globPatterns` não inclui `gif`, `jpg`: o retrato do HUD (`PlayerStatus.tsx:126`) e as texturas `jpg` ficam fora do offline (hipótese para o efeito offline).
**Plano:** uma única origem por imagem (só `public/` ou só import); converter para WebP no tamanho real de exibição; incluir `gif,jpg,webp`; tirar WAVs do build de produção; orçamento de tamanho verificado no `verify`. Manifest/SW: ver `bug-distribuicao-pwa-manifest-e-service-worker` (não repetido).
**Aceite:** menu ≤ 2,5 MB; precache ≤ 5 MB; offline sem 404.
**Esforço:** M. **Decisão:** não (binários via ferramenta de imagem, conforme CLAUDE.md).

### TEC-16 — Carregamento e falhas sem saída
**Status:** código confirmado; falha de chunk **não reproduzida**.
**Sente:** tela preta entre menu e jogo em rede lenta; se um chunk falhar, "ERRO CRÍTICO" sem botão.
**Evidência:** `App.tsx:327,370,381` `Suspense fallback={null}`; `main.tsx` `SentryErrorFallback` só texto; nenhum tratamento de `webglcontextlost`. A sonda de perda/restauração de contexto não gerou exceção, mas a restauração visual **não foi validada**.
**Plano:** fallback com barra de progresso; prefetch do chunk `PhaserGame` com o menu ocioso; botão "Recarregar" e retry de import; overlay React "Restaurando vídeo" nos eventos `contextlost`/`contextrestored`, com pausa.
**Aceite:** bloqueando o chunk na rede, aparece tela com "Tentar de novo".
**Esforço:** P. **Decisão:** não.

### TEC-17 — Testes não pegam o que quebra
**Status:** confirmado por código.
**Evidência:** nenhum teste monta `App`/`PhaserGame`/`GameOverModal` nem o ciclo morte→renascer; não há `.github/workflows`; o pre-commit não roda `test` (CLAUDE.md e `docs/testing`); e2e de FPS depende de `__PHASER_GAME__` inexistente (ADR 0009 decidida, não aplicada).
**Plano:** (1) 4 e2e de fumaça: morrer→renascer, morte em 844x390, modal pausa, 10 ciclos sem aviso WebGL; (2) `?perf=1` expondo contadores (commits, heap, objetos) para orçamento automatizado; (3) CI com `test` + `verify` + e2e; (4) aplicar a ADR 0009.
**Aceite:** os 4 e2e falham no HEAD atual e passam após TEC-01 a 04.
**Esforço:** M. **Decisão:** sim, criar CI. Recomendação: GitHub Actions em push na `main`.

---

## Menores
- `LevelUpModal` embaralha com `sort(() => 0.5 - Math.random())` (`CombatEffectsSystem.ts:~270`): distribuição enviesada. P, sem decisão.
- Captura do inventário em 844x390: quadro de ícone vazio no título e "Í" renderizado como minúscula na fonte pixel ("RELíQUIA", "HISTóRICO"). Fora desta frente; repassar à auditoria de UI.

## Ordem de implementação sugerida

| Onda | Itens | Por quê |
|---|---|---|
| 1 (dias) | TEC-01, 03, 02+10, 08 | jogo jogável do início ao fim |
| 2 | TEC-04+07+06+14 (um só conceito de "simulação bloqueada") | mesma peça de código |
| 3 | TEC-17 (e2e das ondas 1 e 2), 05, 11, 12 | travar regressão e ganhar FPS |
| 4 | TEC-13, 15, 16, 09 | polimento e retenção |

## Não validado
- FPS, memória e GC em celular real; game feel, áudio e touch (precisa de playtest humano).
- Comportamento em iOS Safari (segundo plano, contexto de áudio, limite de WebGL).
- Draw calls e custo dos filtros Glow/Light2D.
- Sonda usou estado forçado (`window.gameScene`, `takeDamage(99999)`) e service worker bloqueado.
