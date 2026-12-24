# Auditoria de progressão, economia, campanha e save (PRG)

**Mestre:** [auditoria](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** D
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

Repositório `/home/user/blood-mage-1995`, commit `615960f`. Somente leitura: nada foi editado nem commitado.

## Veredito

**Hoje o jogo não tem loop.** Ele congela ao sair do andar 1, o ataque básico não dispara e o botão principal da tela de morte não faz nada. Nada de conteúdo, balance ou retenção pode ser avaliado por um jogador antes da Onda 0.

## Como foi verificado
- **[R] reproduzido em execução:** Chromium headless com WebGL SwiftShader, dirigido por script. O congelamento foi reproduzido em `vite dev` e em build de produção; os demais itens [R] em `vite dev`. Os cenários foram forçados por `window.gameScene`/`window.useGameStore` (limpar inimigos, teleportar). **Não validado em aparelho real: precisa de playtest humano.**
- **[C] confirmado por leitura de código** (cadeia de chamadas traçada).
- **[D] opinião de design**, não é bug.
- "Decisão?" = precisa de decisão do responsável antes de implementar.

## Plano por ondas

| Onda | Objetivo | Itens | Esforço |
|---|---|---|---|
| 0 | Dá para jogar | PRG-01 a 05 | 1M + 4P |
| 1 | Nada de progresso/economia falso | PRG-06 a 16 | maioria P |
| 2 | Promessas cumpridas (campanha, build, loot) | PRG-17 a 27 | M/G |
| 3 | Motivo para voltar | PRG-28 a 36 | M/G |

---

# Onda 0 — bloqueadores

### PRG-01 · Crítico · [R] O jogo congela ao passar do andar 1 (Arcade e Campanha)
- **Jogador sente:** atravessa o portal ou a porta da cabana e a imagem trava para sempre.
- **Evidência:** `TypeError: Cannot read properties of null (reading 'resolution')` no renderer; zero frames depois. `advanceToNextFloor` (`DungeonFlowController.ts:763-815`) limpa só grupos; piso, paredes decorativas, portas e decoração criados com `scene.add.image` (`DungeonGenerator.ts`) ficam na cena. O novo andar chama `bakeDetailTextures()` (`DungeonGenerator.ts:411`), que faz `textures.remove` (`DungeonDetailFactory.ts:59-63`) de texturas ainda em uso.
- **Prova da causa (Arcade):** neutralizando `textures.remove` em runtime, os andares 2 e 3 rodam sem erro. Na Campanha o mesmo stub quebra outro ponto, então lá a causa exata fica por isolar.
- Mesma família de `docs/troubleshooting/campanha-safe-house-rebake-crash-renderer.md`, cuja correção não cobre a troca de andar.
- **Plano:** (1) nas 3 factories (`Dungeon`, `SafeHouse`, `TerrainDetailFactory`), assar só se a chave não existir (ou chave por bioma); (2) ver PRG-05 (destruir o cenário anterior); (3) e2e Playwright que atravessa 5 andares nos dois modos e falha com `pageerror` ou `game.loop.frame` parado.
- **Aceite:** 10 trocas de andar em cada modo, zero `pageerror`, frames avançando.
- **Esforço:** M · **Decisão?** não.

### PRG-02 · Crítico · [R] O ataque básico (Blood Bolt) nunca dispara, mas cobra HP
- **Jogador sente:** o mago anima, perde vida e nada sai.
- **Evidência:** `GameScene.ts:1501-1512` só cria o projétil se a **mana** caiu; `castBloodBolt` (`Player.ts:918-927`) desconta **HP**. Teste: inimigo a 100 px por 3 s, `firePlayerBloodBolt` chamado 0 vezes, inimigo 40→40, HP do jogador caindo.
- **Agravante na Campanha:** descobrir o altar desliga a adaga (`Player.ts`, `isMeleePhase`) e liga o Bolt quebrado: o jogador fica **sem ataque básico**.
- **Plano:** trocar a inferência por sinal explícito (`player.pendingBoltShot`, como `pendingMeleeHitTarget`); definir se o auto-ataque custa HP.
- **Aceite:** teste unitário: 1 cast = 1 projétil; inimigo no alcance perde HP.
- **Esforço:** P · **Decisão?** sim (custo de HP no auto-ataque). Recomendação: custo 0; o auto-ataque contínuo drenando vida mata o jogador sozinho.

### PRG-03 · Crítico · [R] "RENASCER NA VILA" não faz nada
- **Jogador sente:** morre, toca no botão e a tela não sai. Só "Menu principal" funciona e a run se perde. Na Campanha, "Campanha" no menu oferece apagar o progresso.
- **Evidência:** `App.tsx:233` faz `setGameState('menu')` no game over, o que desmonta `PhaserGame`; o botão só seta `respawnRequested` (`GameOverModal.tsx:121`), consumido por um efeito que não existe mais. Teste: após o clique, `gameOverStats` presente e `respawnRequested=true`. `onRestart` é recebido e nunca usado. `respawnPlayer` (`GameScene.ts:758`) é inalcançável, logo cadáver e recuperação de equipamento também.
- **Plano:** não desmontar o Phaser no game over (estado `dead` que mantém `PhaserGame`); zerar `respawnRequested` ao montar; retomar física, BGM e `isPaused` em `respawnPlayer` (hoje `triggerGameOver` pausa a física e nada a retoma).
- **Aceite:** e2e: morrer, clicar, jogador na sala inicial, movendo-se, com cadáver no local da morte.
- **Esforço:** P/M · **Decisão?** não.

### PRG-04 · Crítico · [R] Softlock: desmaiar infectado é permanente
- **Jogador sente:** caído para sempre; apertar o antibiótico não faz nada.
- **Evidência:** inconsciente só regenera sem infecção (`Player.ts:327`) e retorna antes de sincronizar com a store. `useCurativeItem` copia um snapshot **antigo** (`ScavengingSystem.ts:100-104`), e `setPlayerStats({...this.stats})` regrava infecção e antibiótico. Teste com 1 antibiótico e tecla V: HP 0, inconsciente, infectado, antibiótico ainda 1. Sem antibiótico (padrão: 0) o softlock vale mesmo sem o bug do snapshot.
- **Plano:** ler `useGameStore.getState()` depois de `useCurative`; infecção reduz a regeneração em vez de zerar (ou o desmaio tem tempo máximo).
- **Aceite:** desmaiado, infectado e sem itens, o jogador levanta em até N s.
- **Esforço:** P · **Decisão?** sim. Recomendação: infecção corta a regeneração pela metade durante o desmaio.

### PRG-05 · Crítico · [R] Cada andar acumula o anterior (armadilhas, barris, milhares de sprites)
- **Jogador sente:** espinhos e barris "fantasmas" no meio de paredes, queda de FPS até travar.
- **Evidência:** espinhos 8→17→32→46, barris 4→10→16→23, objetos da cena 7.759→10.294→13.114→15.928. `spikeTrapsGroup`, `barrelsGroup`, piso, decoração e o altar não são limpos (`DungeonFlowController.ts:794-801`). As tochas são criadas só no `create()` (`GameScene.ts:343` em diante): do andar 2 em diante ficam nas posições do andar 1 e `clearTorchLights` remove as luzes reais [C].
- **Plano:** `FloorScope` que registra tudo que o andar cria e destrói na troca; mover as tochas para `buildDungeonMap`.
- **Aceite:** contagem de objetos no andar 10 ≤ 1,2× a do andar 1; tochas dentro das salas atuais.
- **Esforço:** M · **Decisão?** não.

---

# Onda 1 — progresso e economia falsos

### PRG-06 · Crítico · [C] Ancião dá +100 Cristais por clique, sem limite
- `GameplayHUD.tsx:837-848`: fala de um "Mini-Chefe" que não vira quest; reabrir com E repete. Quebra talentos, loja e conquistas.
- **Plano:** virar contrato real (matar o chefe do andar, 1x por andar) ou remover. **Aceite:** segunda conversa no mesmo andar não paga. **P** · **Decisão?** sim: contrato de chefe.

### PRG-07 · Crítico · [R] Ferreiro cobra 50 Cristais e não entrega nada; cura grátis do Clérigo não cura
- `GameplayHUD.tsx:697-830` altera só `playerStats` na store; o frame seguinte sobrescreve com `player.stats`. Teste: `maxHp+20` pela store volta a 100. Compra de curativos e purificar condições funcionam (são sincronizados).
- **Plano:** comandos tipados `npcAction` consumidos pela cena (padrão de `activeCurativeTrigger`); debitar só se aplicado. **Aceite:** +10% de dano persiste 60 s; HP cheio após o Clérigo. **P** · não.

### PRG-08 · Crítico · [R] Um baú paga várias vezes
- `CollisionHandlers.ts:87-90`: o baú segue `active` por 2 s e não há marca de aberto; o colisor dispara enquanto o jogador empurra. Teste: **195 Cristais de um baú** (esperado 15 a 30), com loot, XP e contrato "3 baús" repetidos.
- **Plano:** `setData('opened', true)` e `disableBody` antes da recompensa (inclui o baú da adaga). **Aceite:** 3 s empurrando = 1 recompensa. **P** · não.

### PRG-09 · Crítico · [C] Prestígio pode ser repetido até o nível 10 em segundos, sem sacrificar nada
- `gameStore.ts:814-897`: `canPrestige` aceita `kills >= 30`; `performPrestige` não zera `kills`, upgrades, dano, equipamento nem talentos. `applyPrestigeReset` (`GameScene.ts:831`) não zera `scene.currentFloorDepth`. Funciona até a partir do menu com os stats da última run.
- **Plano:** prestigiar só em run viva ou no fim dela; encerrar a run e recriar o Player; requisito medido desde o último prestígio. **Aceite:** segundo prestígio imediato é recusado; a run nova começa no andar 1, nível 1, sem upgrades. **M** · sim: recomendo que o prestígio encerre a run.

### PRG-10 · Crítico · [C] Pesadelo e Inferno não fazem nada
- `selectedDifficulty` é salvo e exibido (`PrestigeModal`), mas nenhum código de jogo o lê (grep). Promete +50%/+120% de HP e dano e +25%/+75% de Cristais.
- **Plano:** `getDifficultyModifiers()` aplicado em `Enemy` e `addBloodCrystals`, com indicador no HUD. **Aceite:** teste: inimigo no Inferno tem HP 2,2×. **M** · não (valores já anunciados).

### PRG-11 · Alto · [C] Talento que não faz nada e descrições falsas
- "Escudo de Ossos Aprimorado" grava `sacrificeDiscount`, nunca lido (`Player.ts:112,128`): 600 Cristais por zero efeito. "Vitalidade do Mártir" promete regeneração e só dá HP. "Vontade Abissal" promete velocidade e só dá recarga. Selo "Fortuna Macabra" anuncia +10%, aplica +6%.
- Sem respec: os pares exclusivos travam para sempre. Talento comprado no meio da run só vale na próxima, sem aviso.
- **Plano:** implementar ou corrigir texto; texto gerado dos dados; respec com reembolso; aviso "vale na próxima run". **Aceite:** teste por talento comprovando mudança em um stat. **M** · sim: respec grátis no menu.

### PRG-12 · Alto · [C] Level-up não pausa; upgrades se perdem
- `GameScene.ts:1042` ("keeps running"): o modal cobre a tela enquanto inimigos atacam. XP de baú, saque e quest ignora o retorno de `addXp`, então sobe nível **sem escolha**. `addXp` sobe 1 nível por chamada. Um segundo level-up sobrescreve as cartas abertas. Inventário, Talentos, Prestígio e Códice também não pausam.
- **Plano:** `addXp` em laço que enfileira escolhas num único ponto; pausar em qualquer modal. **Aceite:** 1.200 XP geram N escolhas; HP não muda com modal aberto. **M** · sim: recomendo pausar (é solo).

### PRG-13 · Alto · [C] Upgrades prometem mecânicas inexistentes
- `upgrades.json` + `applyUpgradeChoice` (`GameScene.ts:1016-1043`): só há efeitos genéricos. "Foice +50% alcance", "sangramento", "fragmentos de ossos", "nova rouba vida" e "só artes sacrificiais" não existem. "Reservatório de Almas" (+mana) é inútil porque nada custa mana (ver PRG-14). Sem flag de "já escolhido" nas evoluções; pode sair evolução de magia bloqueada.
- **Plano:** `upgradeId` em `player.evolutions` lido por `PlayerSkillSystem`; filtrar pool por magia possuída. **Aceite:** um teste por evolução. **G** · sim: implementar as 4 evoluções (é o que cria build).

### PRG-14 · Alto · [C]+[D] Mana é um recurso fantasma
- Todos os casts descontam `bloodCost` de HP (`Player.ts:918-1120`); a barra de MP, orbes, +MP e "Penúria Rúnica (2x mana)" não significam nada. O HUD ainda desconta mana/HP à parte (já em `bug-combate-custo-de-skill-duplicado`, insuficiente: não decide o destino da mana).
- **Plano/decisão:** (A) remover a mana e assumir "sangue é o recurso"; (B) mana como escudo do custo. **Recomendação: A**, é a identidade do jogo. **Aceite:** nenhum texto ou barra de mana sem efeito. **M** · sim.

### PRG-15 · Alto · [C] Loot equipa sozinho, rebaixa o item e **apaga relíquias escolhidas**
- Encostar troca a arma/armadura mesmo que pior (`gameStore.ts:930-950`). Item aleatório do tipo `relic` entra no slot das relíquias do catálogo, expulsa a mais antiga e **persiste** o id `loot_...`; ao recarregar ele some e a relíquia original também (`saveEquippedRelicIds`, `gameStore.ts:923-928`).
- Bônus acumulados e atributos sem efeito: já em `bug-progressao-bonus-de-equipamento-acumulam` (não cobre rebaixamento nem perda de relíquia).
- **Plano:** slot próprio para "talismã" de run; comparar e confirmar, ou só auto-equipar se melhor, desmontando o resto em Cristais. **Aceite:** pegar loot nunca altera relíquias; item pior não substitui sem confirmação. **M** · sim: botão "trocar" com comparação.

### PRG-16 · Alto · [C] Estado da run anterior vaza para a nova
- Store não é resetada em "Arcade/Campanha": `curatives`, `statusConditions` (copiados para o Player, `Player.ts:466-471`), `droppedCorpse` e `equipment.weapon/armor` persistem na sessão. A nova run começa envenenada ou sem curativos, mostra itens que não dão bônus, e na Campanha a arma fantasma libera a adaga.
- **Plano:** `startRun()` único que reseta tudo que é de run. **Aceite:** teste de store: após run suja, `startRun` devolve os padrões. **P** · não.

---

# Onda 2 — campanha, conteúdo e mundo

### PRG-17 · Crítico · [C] Dá para sair da cabana sem falar com Maelen e perder a campanha
- A porta fica aberta desde o início (`DungeonFlowController`, ramo `safe_house`). Sem `give_quest` a quest 1 nunca ativa e não há retorno. Sem abrir o baú, o jogador chega ao bosque **sem nenhum ataque** (teste: arma nula, magias `[]`, 4 batedores); como o portal exige matar todos, só escapa se achar o altar (e cai em PRG-02) ou um baú com arma.
- Não coberto por `bug-campanha-quests-dos-capitulos-2-a-4` (trata só ch2 a ch4).
- **Plano:** porta trancada até falar e pegar a adaga, com seta/objetivo. **Aceite:** não é possível sair sem quest ativa e arma. **P** · sim: trancar.

### PRG-18 · Crítico · [C] Metas dos capítulos 2 e 3 não cabem nos andares
- O pool de monstros vem da profundidade (`waves.json`), não do bioma, e cada zona é visitada uma vez.
- Ch3 (catacumbas = andar 4) pede 10 esqueletos e 6 acólitos; a onda 4 não tem esqueleto nem acólito (só 2 guardas do chefe). **Impossível.**
- Ch2 (fosso = andar 3) pede 10 zumbis; com 4 a 7 salas de 4 a 5 inimigos sorteados entre 4 tipos, o esperado é 4 a 9 (cálculo, não medido). Morcegos só saem de zumbis mortos.
- Complementa a spec das quests (que só conserta `discover_zone` e a entrega): **ela é insuficiente**.
- **Plano:** pool por zona na Campanha e spawn mínimo garantido por objetivo ativo. **Aceite:** teste: para cada objetivo `kill_enemy`, o andar gera ≥ alvo (100 seeds). **M** · não.

### PRG-19 · Alto · [C] "Continuar" não continua nada
- `handleContinueGame` (`App.tsx:217`) só liga o jogo: run nova. Nível, andar, HP, upgrades e equipamento nunca são salvos. Sem run salva o botão aparece igual. "SAIR" na pausa (`App.tsx:358`) descarta a run sem confirmação nem high score. Recarregar ou o celular matar a aba perde tudo. Na Campanha voltam zona e magias, mas com nível 1 e andar 1 (monstros da onda 1 nas catacumbas e sem adaga).
- `bug-persistencia-schemas-strict-e-migracao` não trata run em andamento.
- **Plano:** snapshot versionado `RunSave` (modo, andar, seed, player, upgrades, equipamento, contratos) gravado na troca de andar, ao pausar e em `visibilitychange`/`pagehide`; botão só com save válido; apagar na morte; confirmação no SAIR. **Aceite:** recarregar no andar 3 retoma andar 3 com mesmo nível e itens. **M** · sim: salvar por andar (simples, anti-abuso).

### PRG-20 · Alto · [C] Campanha sem fim
- A zona satura em `santuario_sangue` e o portal repete para sempre; matar o Senhor das Sombras não gera final, epílogo, créditos nem estado "campanha concluída". A família, motor da história, nunca é resolvida. `chapter` nunca muda.
- **Plano:** cena de desfecho em React ao concluir ch4, flag persistida, liberar Pesadelo/Arcade. **Aceite:** derrotar o chefe abre o final uma vez. **M** · sim: o roteiro é seu; recomendo um final curto com gancho.

### PRG-21 · Alto · [R]+[D] O chefe final está no andar 1 e em todos os outros
- `DungeonFlowController.ts:545`: fora da onda de chefe o padrão é o próprio `necro_lord_boss` (1.800 HP, 45 de dano). Teste: 1 no andar 1. Não há clímax, e o portal exige matá-lo com inimigos de 40 HP ao redor.
- **Plano:** minichefe por bioma (elite com afixo e nome) e Senhor das Sombras só no andar 7. **Aceite:** `necro_lord_boss` só onde `isBossWave`. **M** (G com chefes novos) · sim: 3 minichefes de monstros existentes.

### PRG-22 · Alto · [C] Proteção total na sala inicial
- `CollisionHandlers.ts:311-315` anula dano na sala 0. O "Cerco ao Altar" do andar 1, que ensina a esquiva, acontece lá: nada machuca. Dá para matar tudo que chega sem risco.
- **Plano:** imunidade só na cabana, ou por 3 s no início. **Aceite:** após 3 s, golpe na sala 0 causa dano. **P** · sim: 3 s.

### PRG-23 · Alto · [C] Magias ganhas que não se pode usar
- `corpse_burst` é recompensa do ch2 e `blood_tendrils` existe com efeito implementado, mas `triggerSkill`/`activeSkillTrigger` da ponte não os tipam, o HUD só consulta recarga de 6 magias (`GameplayHUD.tsx`, lista fixa) e não há tecla. Não verificado em execução se o toque no slot os dispara. `skillPreset` não é persistido e o preset inicial mostra 4 magias bloqueadas na Campanha.
- **Plano:** `SkillId` derivado de `spells.json` em toda a cadeia; persistir preset; auto-adicionar magia nova. **Aceite:** e2e: as 8 magias equipáveis e disparáveis. **P/M** · não.

### PRG-24 · Médio · [D] Geração sem identidade
- Sem seed (`Math.random` direto): não há "desafio diário" nem reprodução de bug. Todo andar não-cabana é o mesmo BSP com tinta e decoração; sem eventos, santuários ou salas especiais além de chefe e tesouro. `PathDrivenGenerator` é instanciado e nunca chamado, então lagos, ruínas e a lentidão na água não existem em jogo.
- **Plano:** RNG com seed por run; 4 tipos de sala (altar de sacrifício HP↔poder, mercador, arena trancada, sala amaldiçoada). **Aceite:** mesma seed = mesmo mapa; ≥1 sala especial por andar. **G** · sim: começar pelo altar de sacrifício, combina com o tema.

### PRG-25 · Médio · [C] Specs já existentes que seguem valendo (só citadas)
`bug-progressao-orbes-modificadores-e-reliquias` (orbes, modificadores sem UI, 5 das 8 relíquias sem desbloqueio), `bug-progressao-conquistas-e-codice-inalcancaveis`, `bug-mundo-chunks-sobre-safe-house-e-fosso`, `bug-combate-dano-por-contato-passivo`. Insuficiências: a de relíquias deve cobrir PRG-15; a de chunks deve ser testada junto de PRG-01; prioridade P2 é baixa para modificadores e relíquias, que são o principal motivo de rejogar.

### PRG-26 · Médio · [C] Recordes falsos e pouco úteis
- `defaultHighScores` (`localStorage.ts:283-300`) e nomes fictícios no `RecordsDisplay`/`RecordsScene` (98.450 pontos) misturam com os do jogador. Há duas telas de recordes. Só morte registra; `wave` fica sempre 1 e o andar não é gravado.
- **Plano:** tabela única "suas runs" com andar, modo, dificuldade, build; rivais rotulados se mantidos. **P** · sim: remover os falsos.

### PRG-27 · Médio · [C] Tela de morte não explica nada
- Causa fixa ("lesões violentas em combate") mesmo morrendo de veneno ou espinho; "pertences perdidos" omite antibióticos e equipamento; não mostra Cristais ganhos nem desbloqueios.
- **Plano:** guardar última fonte de dano; resumo da run (andar, chefe, loot, cristais, recorde batido, próximo desbloqueio). **M** · não.

---

# Onda 3 — motivo para voltar ([D] salvo indicação)

| ID | Sev. | Problema (o jogador sente) | Plano | Aceite | Esf. | Decisão? (recomendação) |
|---|---|---|---|---|---|---|
| PRG-28 | Alto [C] | **Sem objetivo no Arcade:** o HUD não diz o que fazer nem quantos inimigos faltam (`totalFloorMonsters` nunca chega à UI); o último inimigo parado fora da tela não tem seta | Objetivo no `GameStats` ("Chefe · 3 restantes"), seta para os últimos 3 | Com ≤3 vivos há seta para cada | P | não |
| PRG-29 | Alto | **Sem vitória:** após o andar 7 repete a mesma onda para sempre | Vitória no andar 7, tela de triunfo, depois "Abismo sem fim" com escala e recorde | Matar o chefe do 7 abre a vitória | M | sim (sim, 7 andares) |
| PRG-30 | Alto | **Gasto de Cristais acaba cedo** e não há o que perseguir depois | Loja meta: relíquias, magias iniciais, paletas; custo crescente | Haver compra disponível após 20 runs simuladas | M | sim (relíquias primeiro) |
| PRG-31 | Médio | **Contratos fracos:** 5 fixos, 3 sorteados por run e nunca renovados; "Predador" exige cães que só surgem no andar 3; "Disciplinado" é inerte antes disso; na Campanha só reiniciam no andar 1 | 1 contrato novo por andar, filtrado pelo pool do andar; 15+ modelos | Todo contrato sorteado é cumprível no andar | M | não |
| PRG-32 | Médio | **Sem variedade de build:** 9 talentos quase todos de stat, 13 upgrades repetíveis, 8 relíquias | Sinergias (sangramento, ossos, execução), 30+ upgrades com tags; ver `discovery-progressao-identidade-e-build` | 3 arquétipos jogáveis | G | sim |
| PRG-33 | Médio | **Sem desafio diário nem metas de sessão** | Seed do dia (depende de PRG-24), modificadores sorteados, recorde local, sem backend | Mesmo dia = mesmo mapa | M | sim (depois das ondas 0 a 2) |
| PRG-34 | Médio [C] | **Onboarding aponta para o lugar errado:** no level-up manda abrir Talentos "(T)", que usa Cristais e só vale na próxima run; no touch não há tecla T | Dicas por plataforma e no momento certo | Dicas condizem com o controle ativo | P | não |
| PRG-35 | Baixo [C] | `floor_depth_max` é sobrescrito pelo andar atual, não é máximo (`setRunStat`) | `Math.max` | Teste | P | não |
| PRG-36 | Baixo [C] | Persistência morta: `saveDeathState`/`loadDeathState` e `save/loadDroppedCorpseState` sem chamadores; morrer e recarregar apaga a morte | Usar no `RunSave` (PRG-19) ou remover | Sem exports órfãos | P | não |

## Definição de pronto recomendada
1. e2e de "caminho dourado" nos dois modos (andar 1→7, morte, renascer, recarregar, continuar). Teria pego PRG-01, 02, 03 e 19; os testes unitários atuais não pegaram.
2. Depois da Onda 0, playtest humano em celular real antes de priorizar balance.

## Não verificado
- Aparelho real, GPU real, toque e gamepad, balance e duração de run.
- Probabilidade de inimigo preso em geometria impedir o portal.
- Disparo de Tendrils/Corpse Burst pelo slot do HUD (PRG-23).
