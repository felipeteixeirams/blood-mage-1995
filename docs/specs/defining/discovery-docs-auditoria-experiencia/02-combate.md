# Auditoria de combate, game feel, IA e controles (CMB)

**Mestre:** [auditoria](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** D
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

Somente leitura: nada editado nem commitado no repositório. Data: 2026-12-24.

## 0. Resumo

**O jogo não está em estado de ser balanceado.** O ataque principal não sai, dois estados travam a partida, o gamepad não move (leitura de código) e o toque não tem dash. Corrigir a Onda 0 antes de mexer em números.

| Selo | Significado |
|---|---|
| **[BUG-EXEC]** | Bug reproduzido rodando o jogo (Chromium headless, Vite dev, Arcade andar 1, 10–16 fps; lógica vale, sensação não) |
| **[BUG-CÓD]** | Bug confirmado por leitura de código, não executado |
| **[DESIGN]** | Opinião de design / balance |
| **[PLAYTEST]** | Só se valida jogando |

### Ordem de implementação

| Onda | Itens | Meta |
|---|---|---|
| 0: jogo jogável | CMB-01, 02, 03, 04, 05, 06, 07 | atacar, não travar, mover, esquivar, pausar |
| 1: combate honesto | CMB-08 a 17 | o que se vê é o que acerta |
| 2: balance | CMB-18 a 25 | TTK e custo coerentes |
| 3: feel e controles | CMB-26 a 34 | polimento |

Cada onda: `pnpm run typecheck && pnpm run test && pnpm run build` + teste novo por critério de aceite. `Player.ts`, `Enemy.ts`, `GameScene.ts`: ler `docs/engineering/risky-files.md`; extrair para `src/game/systems/`.

### Specs existentes (não repetidas aqui)

| Spec | Suficiente? |
|---|---|
| `bug-combate-dano-por-contato-passivo` (backlog) | Sim para o contato; não cobre o golpe FSM sem direção (CMB-09) |
| `bug-combate-custo-de-skill-duplicado` | **Insuficiente**: não vê que o custo em HP do bolt quebrou o disparo (CMB-01). O HUD também mostra "-30MP/-25MP/-15MP" quando o custo real é HP |
| `bug-combate-status-duplicado` | Cobre status em dobro, dano de projétil sem escala e chefe sem `boss_slam`. **Insuficiente**: não cobre morte por DoT (CMB-02), KO infectado (CMB-03), chance de status (CMB-21) |
| `bug-controles-joysticks-e-gamepad` | **Insuficiente**: não vê gamepad sem movimento (CMB-04) nem falta de dash no toque (CMB-05); sobre pause só trata o joystick (CMB-06) |
| `feature-controles-mira-e-alvo-inteligente` | **Insuficiente**: falta linha de visão, mira do mouse roubada, lock eterno (CMB-12) |
| `feature-combate-ritmo-inicial` | Só discovery; usar as contas do anexo |
| `bug-progressao-bonus-de-equipamento-acumulam` | Cobre acúmulo; agrava CMB-24 |
| `bug-mundo-chunks-sobre-safe-house-e-fosso` | Visto em execução: 16 inimigos ativos para `totalFloorMonsters`=12 (consistente com a spec, causa não isolada aqui) |

---

## Onda 0: críticos

### CMB-01 · Crítico · [BUG-EXEC] O Blood Bolt nunca dispara; só drena vida
- **Sente:** toca o som, o mago anima, a vida cai e nada sai. Parado perto de inimigo, perde ~6 HP/s; 100 HP somem em ~17 s.
- **Evidência:** `Player.ts:924-927` cobra o bolt em **HP**; `GameScene.ts:1501-1511` só cria o projétil se a **mana** caiu (`mana < lastMana - 1`). Nada gasta mana. Execução (3 s, alvo a 120 px): 16 conjurações, **0 projéteis**, HP 100→84, alvo 330→330.
- **Alcance:** Arcade inteiro; Campanha depois de desbloquear o bolt (antes disso, adaga).
- **Plano:** (1) `castBloodBolt` sinaliza o disparo (`pendingBolt = true`, mesmo padrão de `pendingMeleeHitTarget`); (2) `GameScene.update` consome a flag e chama `firePlayerBloodBolt()`; remover o delta de mana; (3) custo do ataque básico = **0** até a decisão de balance (CMB-18); (4) teste unitário + e2e "inimigo à vista perde HP em 2 s". Fazer junto com CMB-07, senão o pool vaza a cada tiro.
- **Aceite:** com inimigo a 120 px sem parede, em 2 s há projétil e o HP dele cai; o HP do jogador não muda.
- **Esforço:** P · **Decisão:** sim, só o custo. Recomendo bolt grátis: ataque automático que mata o dono é armadilha.

### CMB-02 · Crítico · [BUG-EXEC] Morte por dano contínuo deixa inimigo "zumbi" e pode travar o andar
- **Sente:** o inimigo queima até zerar, continua atacando, a mira automática o ignora e o portal não abre.
- **Evidência:** `StatusEffectSystem.ts:199-222` ignora o retorno de `takeDamage` e depois só limpa o status; `CollisionHandlers.ts:505-508` faz o mesmo com armadilhas; `findBestTarget` pula `hp <= 0`. Execução: esqueleto com HP 5 queimando → `active: true, hp: -3`, sem alvo automático.
- **Atenuante:** um acerto direto (skill em área, adaga) ainda o mata; não é travamento garantido.
- **Plano:** criar `systems/EnemyDeath.ts` com `applyEnemyDamage({enemy, amount, source})` que chama `handleEnemyDeath` quando `takeDamage` devolve `true`; usar em DoT, armadilhas, barris e skills; DoT não deve chamar som/alerta/flash como um golpe (flag `isDot`).
- **Aceite:** inimigo com HP ≤ 0 por queimadura, maldição, sangramento ou espinhos morre no mesmo tick, dá XP e conta para o portal.
- **Esforço:** P/M · **Decisão:** não.

### CMB-03 · Crítico · [BUG-EXEC] Desmaiar infectado sem antibiótico = deitado para sempre
- **Sente:** o personagem cai e nunca levanta; a única saída é largar a partida.
- **Evidência:** `Player.ts:324-333` (infecção bloqueia a regeneração que acorda o jogador; o `return` impede qualquer outra lógica). Inventário inicial: 0 antibióticos (`Player.ts:159`). Execução: 6 s depois, `unconscious: true, hp: 0`.
- **Frequência:** infecção tem 10% por golpe recebido (`CollisionHandlers.ts:336`): ~60% de chance após 9 golpes.
- **Plano:** inconsciente e infectado regenera a 1%/s (metade), acordando em 5 s; alternativa: após 5 s, contar como próximo nocaute.
- **Aceite:** em qualquer combinação de status, o jogador desmaiado sai do estado em ≤ 6 s (acorda ou morre).
- **Esforço:** P · **Decisão:** sim (regra de sobrevivência). Recomendo 1%/s: mantém a punição sem travar.

### CMB-04 · Crítico · [BUG-CÓD] Gamepad não move o personagem
- **Sente:** analógico esquerdo sem efeito (menus funcionam).
- **Evidência:** `GameScene.ts:1341-1343` aplica o stick via `PlayerSkillSystem.ts:170`; depois `GameScene.ts:1468` sobrescreve com `setMoveInput(mx, my)`, montado só de toque e teclado.
- **Plano:** `systems/PlayerInputSystem.ts` que lê teclado, toque e gamepad, escolhe a fonte com maior magnitude e chama `setMoveInput` **uma vez** por frame. Adicionar no pad: pausa (Start), interagir, curativos, tendrils, corpse burst, inventário; deadzone radial reescalada (`InputManager.ts`).
- **Aceite:** com pad simulado em (1,0) e sem teclado/toque, `player.body.velocity.x > 0`.
- **Esforço:** M · **Decisão:** não (mapa de botões: validar em **[PLAYTEST]**).

### CMB-05 · Crítico · [BUG-CÓD + tela] Não existe dash no toque, e o tutorial manda usá-lo
- **Sente:** "Toque em [DASH] ou duplo-toque" e não há botão nem duplo-toque. No celular, a única esquiva não existe.
- **Evidência:** `triggerDash` só é chamado por SHIFT (`GameScene.ts:1446-1447`) e gamepad A (`PlayerSkillSystem.ts:194`). Dicas em `Enemy.ts:320` e `DungeonFlowController.ts:657`. HUD capturado em execução não tem botão de dash.
- **Plano:** botão DASH em React no cluster direito (≥ 64 px), com anel de cooldown, via store (`activeSkillTrigger: 'dash'`); texto da dica conforme o dispositivo; buffer de 120 ms se o dash estiver para sair.
- **Aceite:** em viewport touch há botão que dispara o dash, mostra cooldown e funciona com o outro dedo no joystick.
- **Esforço:** M · **Decisão:** sim (posição, e se há duplo-toque). Recomendo só botão: duplo-toque conflita com o joystick flutuante.

### CMB-06 · Crítico · [BUG-EXEC] Pausa não pausa; inventário e talentos nem tentam
- **Sente:** pausa, volta e levou dano.
- **Evidência:** `PhaserGame.tsx:243` só liga `scene.isPaused`; física, timers e tweens seguem. Execução: com o jogo pausado, HP 100→82 (projétil) e o esqueleto andou 29 px. `App.tsx:141-169` abre inventário/talentos/prestígio sem mudar `gameState`.
- **Plano:** `systems/PauseSystem.ts`: `physics.pause()`, `time.paused`, `tweens.pauseAll()`, `anims.pauseAll()`; acionado por pausa, modais e level-up (um contador, para um não retomar o outro); hit-stop (CMB-14) respeita o contador; pausar em `visibilitychange`.
- **Aceite:** 10 s pausado (menu ou modal): posições, HP, projéteis e cooldowns idênticos.
- **Esforço:** M · **Decisão:** sim (modais pausam?). Recomendo pausar todos: jogo solo.

### CMB-07 · Alto (Crítico após CMB-01) · [BUG-CÓD] Pool de projéteis não recicla
- **Sente:** queda progressiva de FPS em sessões longas.
- **Evidência:** `Projectile.ts:89-92` apaga `onExpired` no primeiro retorno e a factory só o define na criação (`GameScene.ts:274,282`). Também `GameScene.ts:577-584` faz `destroy()` em projétil de pool, e `DungeonFlowController.ts:798` `clear(true,true)` destrói os do inimigo na troca de andar.
- **Plano:** não anular `onExpired` (usar flag `released`); trocar `destroy()` por `releaseToPool()`; na troca de andar, liberar em vez de destruir, inclusive os do jogador.
- **Aceite:** 500 disparos sequenciais criam ≤ tamanho do pool; após trocar de andar, inimigos ranged ainda atiram.
- **Esforço:** P · **Decisão:** não.

---

## Onda 1: combate honesto

### CMB-08 · Alto · [BUG-CÓD] Esquiva de inimigo é quase 100%
- **Sente:** especter, cultista, morcego e chefe "desviam sempre".
- **Evidência:** `GameScene.ts:1566-1577` chama `tryDodgeProjectile` **todo frame** por bolt próximo; o sorteio em `Enemy.ts:355-397` repete até acertar (cooldown de 2 s). Com ~14 frames de janela a 60 fps: chance nominal 8%→69%, 35%→100%, 45%→100%. A esquiva também congela a FSM (`Enemy.ts:535`) e ignora paredes.
- **Plano:** sortear uma vez por par projétil/inimigo (`proj.dodgeRolled` com id do inimigo, zerado no `reset`); não esquivar em Windup/Strike; checar `isTraversable`.
- **Aceite:** 1.000 bolts contra inimigo com `dodgeChance` 0,35 → 30–40% de esquivas, independente do FPS.
- **Esforço:** P · **Decisão:** não (os percentuais sim: hoje nunca foram testados de verdade).

### CMB-09 · Alto · [BUG-CÓD] Golpe corpo a corpo só checa distância; o telégrafo mente
- **Sente:** sai da frente do cone e apanha mesmo assim.
- **Evidência:** `Enemy.ts:572` (`dist <= attackRange + 22`, sem ângulo); cone desenhado com `+16` (`Enemy.ts:1321`); o dano resolve no início do Strike.
- **Plano:** guardar ângulo no Windup; acertar só se distância ≤ raio desenhado **e** ângulo dentro do cone; mesma constante para desenho e hit; dano no meio do lunge.
- **Aceite:** jogador a 90° ou atrás no instante do golpe não sofre dano.
- **Esforço:** P/M · **Decisão:** não.

### CMB-10 · Alto · [BUG-CÓD] Projétil inimigo ignora o telégrafo e mira onde você está agora
- **Sente:** esquivou do círculo vermelho e o tiro foi atrás.
- **Evidência:** `GameScene.ts:1621-1623` recalcula o ângulo para a posição atual; o círculo ficou em `attackTargetPos`.
- **Plano:** atirar em `attackTargetPos`; telégrafo em linha (origem→alvo); não atirar se a LoS sumiu.
- **Aceite:** jogador que anda 80 px lateralmente durante o windup não é atingido.
- **Esforço:** P · **Decisão:** não (antecipação de movimento seria afixo de elite, outra decisão).

### CMB-11 · Alto · [BUG-EXEC] Investida do cão infernal não termina quando erra
- **Sente:** o cão passa reto, encosta na parede e fica ali.
- **Evidência:** `Enemy.ts:746-764`: `isCharging` só zera ao chegar no alcance. Execução: após o jogador desviar 150 px, 4 s depois ainda `isCharging: true`, parado a ~290 px.
- **Plano:** FSM de investida: telégrafo de linha 400 ms → dash com duração máxima 700 ms ou colisão → atordoado 600 ms (janela de punição) → reavaliar.
- **Aceite:** em ≤ 1,5 s após errar, o cão volta a mirar o jogador; a investida tem aviso visível antes de sair.
- **Esforço:** M · **Decisão:** sim (tempos). Valores acima recomendados.

### CMB-12 · Alto · [BUG-CÓD] Mira automática atira em parede, rouba o mouse e não solta o alvo
- **Sente:** mira "teimosa"; segura o clique num ponto e em 0,35 s o tiro vai para outro.
- **Evidência:** `Player.ts:776-851` (sem LoS; lock mantido até 1,2× o alcance); `Player.ts:259,593-595` (mouse parado perde prioridade após 350 ms); `Player.ts:585-608` (`activePointer.isDown` de **qualquer** dedo conta como atirar).
- **Plano:** LoS no `findBestTarget` (distância² antes do raycast); mouse pressionado = mira no cursor continuamente; reavaliar lock a cada 250 ms com histerese de 25%; ignorar ponteiro de joystick/HUD.
- **Aceite:** inimigo atrás de parede não é alvo; botão do mouse pressionado mantém a direção por 5 s.
- **Esforço:** M · **Decisão:** sim (auto-fire ligado no desktop?). Recomendo: toque e pad automático; mouse manual com opção "auto".

### CMB-13 · Alto · [BUG-CÓD] A sala inicial é imunidade total, inclusive no cerco do tutorial
- **Sente:** o primeiro combate não machuca; depois descobre-se que ficar na sala 0 e atirar vence tudo.
- **Evidência:** `CollisionHandlers.ts:311-315`; `spawnInitialSiege` (`DungeonFlowController.ts:613+`) nasce na própria sala.
- **Plano:** imunidade só em zona segura real (Safe House) ou por 3 s após entrar/renascer; inimigos não cruzam a porta da zona segura e o jogador não ataca de dentro.
- **Aceite:** o cerco inicial causa dano; inimigo fora da zona segura não pode ser morto por quem está dentro.
- **Esforço:** P · **Decisão:** sim. Recomendo imunidade só na Safe House.

### CMB-14 · Alto · [BUG-CÓD] Hit-stop engasga e tremor de tela desloca a câmera (BUG-EXEC no tremor)
- **Sente:** skills "travam" o jogo; após muitos golpes a imagem fica torta com faixa preta; desligar o tremor não desliga tudo.
- **Evidência:** `CombatFeel.ts:11-25` pausa só a física (IA e timers seguem) e todo acerto de skill é `isSpecial` (80 ms): o ritual, a cada 250 ms, congela ~32% do tempo. `ScreenShake.ts:29-44` recaptura `originalX` durante um tremor: execução com 30 tremores sobrepostos → câmera em **(51, 12)** e não volta. `Player.ts:1210-1212` treme sem consultar a configuração.
- **Plano:** remover `ScreenShake` e usar `cameras.main.shake` num único `FeedbackSystem` com orçamento (máx. 1 hit-stop/250 ms; nenhum em DoT, escudo e ticks), respeitando `screenShakeEnabled`; zerar `isFreezeActive` no `shutdown`.
- **Aceite:** após 100 golpes, `camera.x,y == 0,0`; com tremor desligado, zero deslocamento; ritual nunca pausa a física.
- **Esforço:** M · **Decisão:** não. Intensidades: **[PLAYTEST]**.

### CMB-15 · Alto · [BUG-CÓD] Dash apaga i-frames e a vida extra nunca é curada
- **Sente:** dá dash logo após apanhar e apanha de novo; relíquia de vida parece não funcionar.
- **Evidência:** `Player.ts:892-893` sobrescreve 800/1500 ms por 200 ms. `Player.ts:1246-1253` cura até `stats.maxHp`, não `getEffectiveMaxHp()`; respawn idem (`GameScene.ts:773`).
- **Plano:** `invulnerableTimer = Math.max(atual, 200)`; `heal` e respawn usam o máximo efetivo.
- **Aceite:** dash com 700 ms restantes mantém ≥ 500 ms; com bônus de vida, cura chega ao máximo exibido.
- **Esforço:** P · **Decisão:** não.

### CMB-16 · Alto · [DESIGN] Chefe é um cultista com 1.800 de HP, e aparece em todo andar, inclusive no 1
- **Sente:** esponja de dano sem fases; nada muda entre andares.
- **Evidência:** `DungeonFlowController.ts:543-546` (fallback `necro_lord_boss` em qualquer sala de chefe); `monsters.json`: HP 1800, dano 45, windup 400 ms, 1 projétil; `boss_slam` é código morto (spec de status). Câmera afasta e tensão fica ligada enquanto houver chefe vivo **no andar** (`GameScene.ts:1073-1074,1850-1856`).
- **Plano:** chefe só nos andares 3, 6, 9… (mini-elite nos outros); 3 ataques telegrafados (leque de 5 bolts 600 ms; slam raio 110, 800 ms; invocar 4 morcegos 1 s); fase 2 a 50% (sequência dupla); janela de punição 1,2 s após o slam; barra de chefe e zoom só quando engajado (mesma sala). HP alvo: 900 no andar 3, TTK 45–75 s.
- **Aceite:** 3 padrões distintos com telégrafo ≥ 600 ms; fase 2 observável; andar 1 sem chefe.
- **Esforço:** G · **Decisão:** sim (frequência, padrões). Recomendo a proposta.

### CMB-17 · Médio · [BUG-CÓD] Explosões e nascimentos sem aviso; teletransporte sem checar parede
- **Sente:** dano "do nada"; elite dentro da parede.
- **Evidência:** `CombatEffectsSystem.ts:159` (abominação explode, 28, raio 110, instantâneo); morcegos do zumbi sem escala de andar (`:169`); `Enemy.ts:996+` teleporta em ângulo aleatório. Portal nasce no último abate e avança a < 35 px (pode levar o jogador sem querer, antes de pegar loot).
- **Plano:** explosão com 700 ms de círculo crescente; validar destino com `isTraversable`; portal no centro da sala, armado após 1 s.
- **Aceite:** nenhum dano sem ≥ 500 ms de aviso; 1.000 teleportes, zero em parede.
- **Esforço:** M · **Decisão:** sim (portal). Recomendo centro da sala.

---

## Onda 2: balance numérico

### CMB-18 · Alto · [DESIGN] Sangue é vida e mana ao mesmo tempo, e a mana é enfeite
- **Evidência:** `Player.ts:918-1110`: tudo custa HP; mana 100 regenera 4/s (`:541-544`) e nada a gasta. Upgrades/curas de mana são escolhas mortas. Custo: nova 12, syphon 20, escudo 24, foice 11, ritual 14, raio 30, tendrils 23, corpse burst 30. Syphon cura só 8 por alvo: precisa de **3 alvos** para se pagar (com bolt quebrado, a única cura ativa).
- **Plano (recomendação):** modelo "sangue como risco": bolt grátis; skills custam HP mas **não matam** (mínimo 1) e devolvem parte ao acertar (30% do custo por cast, teto 100%); remover a barra e os upgrades de mana **ou** dar a ela função (dash/defensivas). Syphon: 12 por alvo, teto 40.
- **Aceite:** planilha em `docs/gameplay/combat.md`; nenhum cast leva a HP 0; toda opção de upgrade altera algo mensurável.
- **Esforço:** M · **Decisão:** **sim** (núcleo do design).
- Bug associado **[BUG-CÓD]**: `hp < bloodCost` permite HP exatamente 0 sem nocaute. Corrigir com `hp <= bloodCost`.

### CMB-19 · Alto · [DESIGN] Bolt projetado para 100 DPS: trivializa o jogo assim que for consertado
- **Conta:** 15 de dano, crítico 15%×1,75 (média 16,7), cadência real 10 frames (166 ms) = **~100 DPS**; TTK: comum 0,5–1,2 s, golem 3,3 s, chefe 18 s; grátis de mira.
- **Plano:** dano 16, cooldown 320 ms (**~55 DPS** com crítico). TTK: batedor 0,96 s, esqueleto 1,9 s, golem 6,7 s. Teto de `cooldownReduction` no básico 30%.
- **Aceite:** teste de fórmula com TTK comum 1–2,5 s no andar 1; **[PLAYTEST]**.
- **Esforço:** P · **Decisão:** sim.

### CMB-20 · Alto · [BUG-CÓD] Escudo de Ossos causa dano por tick de 30 ms sem cooldown
- **Evidência:** `PlayerSkillSystem.ts:366-400`: 12 por osso a cada tick (o `baseDamage` 18 do JSON é ignorado). Alvo colado (30 px) leva ~130 por passagem; **~1.000 por conjuração** de 4,8 s (estimativa geométrica): mata o golem 3×.
- **Plano:** cooldown por par osso/inimigo de 400 ms; ler `baseDamage`; movimento no `update` (sem timer que ignora pausa).
- **Aceite:** um alvo recebe ≤ 3×18×(4,8/0,4) no pior caso e ~150–250 no caso típico.
- **Esforço:** P · **Decisão:** não o bug; sim o valor alvo.

### CMB-21 · Alto · [DESIGN] Um em cada três golpes aplica status aleatório
- **Evidência:** `CollisionHandlers.ts:322-340`: 18% + 12% + 10% por golpe físico, além do status do monstro → **35%** de pelo menos um. Curativos começam em 0.
- **Plano:** status só do monstro que o declara (`statusEffectOnHit`), com ícone no telégrafo; duração finita (8–12 s); curativo cura mais cedo.
- **Aceite:** golpe de esqueleto sem efeito declarado nunca aplica status.
- **Esforço:** P · **Decisão:** sim. Recomendo remover o sorteio genérico.

### CMB-22 · Médio · [BUG-CÓD] Upgrades e skills prometem o que não fazem
- **Evidência:** `GameScene.ts:1016-1040` só aplica efeitos numéricos: evoluções que descrevem estilhaços, sangramento ou alcance não fazem isso; "pacto sacrificial" cita só algumas magias e aplica dano global. Tendrils descreve enraizar e não enraíza. `frozen` existe no sistema e não encontrei quem o aplique. Skills ignoram paredes; nova/foice empurram com `x +=` (atravessam parede); hitbox da foice ±72° vs prévia ±60°; ritual mostra raio 80 e acerta 110.
- **Plano:** por upgrade, implementar (flags lidas pelo `PlayerSkillSystem`) ou reescrever o texto; empurrão via velocidade/knockback com colisão; LoS; prévia = hitbox.
- **Aceite:** teste por upgrade provando o efeito descrito.
- **Esforço:** G (implementar) / P (textos) · **Decisão:** sim. Recomendo textos já, evoluções depois.

### CMB-23 · Médio · [DESIGN] Inimigos sem peso: nada interrompe, nada reage
- **Evidência:** windup não é interrompido por acerto; não há poise/stagger; o telégrafo chega a 180 ms (morcego/especter, `Enemy.ts:724`), abaixo da reação humana (~250 ms) e inviável no toque.
- **Plano:** windup mínimo 300 ms; barra de poise (comum quebra com 2 golpes, golem com skill); separação e flanqueamento; limite de 3 atacantes simultâneos (tokens).
- **Aceite:** nenhum ataque com windup < 300 ms; ≤ 3 inimigos em Windup/Strike ao mesmo tempo.
- **Esforço:** M · **Decisão:** sim. **[PLAYTEST]**.

### CMB-24 · Médio · [DESIGN] Curva de andar fraca contra crescimento do jogador
- **Conta:** inimigos +6% HP e +4% dano por andar (`Enemy.ts:85-86`): andar 10 = +54%/+36%. Jogador: upgrades multiplicativos (`×=`), talentos, relíquias e loot acumulativo. XP por nível ×1,4 (50, 120, 218, 355, 546, 813, 1186, 1708 acumulado).
- **Plano:** depois de CMB-18/19, HP `×1,12^(andar-1)`, dano `+7%`/andar; composição de sala muda por andar (ranged + tanque, investida + enxame) em vez de só mais HP; telemetria de TTK e dano recebido.
- **Aceite:** teste de fórmula; TTK comum do andar 1 ao 10 entre 1 e 3 s com build mediana.
- **Esforço:** M · **Decisão:** sim.

### CMB-25 · Médio · [BUG-CÓD] Vários níveis de uma vez se perdem
- **Evidência:** `Player.ts:1255-1269` sobe no máximo 1 nível por chamada. A spec de custo cobre o modal que não abre, não este caso.
- **Plano:** `while` + fila de escolhas. Sorteio sem `sort(() => 0.5 - random)` (`CombatEffectsSystem.ts:280`), usar Fisher-Yates.
- **Aceite:** XP para 2 níveis abre 2 escolhas.
- **Esforço:** P · **Decisão:** não.

---

## Onda 3: feel e controles

| ID | Sev. | Tipo | O que o jogador sente / evidência | Plano | Aceite | Esf. | Decisão (recomendação) |
|---|---|---|---|---|---|---|---|
| CMB-26 | Médio | BUG-CÓD | Skills do HUD sem cooldown visível para tendrils e corpse burst; sem tecla nem botão no pad (`GameScene.ts:539`, `PlayerSkillSystem.ts:164+`) | Lista de skills única (dados) para HUD, teclado, pad | Toda magia do preset é acionável e mostra cooldown nos 3 esquemas | M | não |
| CMB-27 | Médio | DESIGN | Teclas sem remapeamento; `E` faz 3 coisas (interagir, vasculhar, syphon); Espaço é escudo, não dash | Espaço = dash; E só interagir; tela de atalhos | Remap persiste via `localStorage.ts` | M | sim (sim, Espaço = dash) |
| CMB-28 | Médio | BUG-CÓD | Teclas `O` e `M` abrem observabilidade e teste de som durante o jogo (`App.tsx:144-151`) | Só em dev | Build de produção ignora | P | não |
| CMB-29 | Médio | DESIGN | Câmera salta quando o auto-alvo troca (look-ahead 80 px na mira, lerp por frame, `GameScene.ts:1054-1061`) | Look-ahead pela direção do movimento + mouse; lerp `1-exp(-k*dt)` | Trocar de alvo parado não move a câmera | P | não; **[PLAYTEST]** |
| CMB-30 | Médio | DESIGN | Entrada seca: sem buffer nem fila para dash/skill; castAnim 600 ms > cadência, a pose nunca termina (`Player.ts:932`) | Buffer 120 ms; anim de cast = cadência | Tecla 100 ms antes do fim do cooldown dispara | P | não |
| CMB-31 | Médio | DESIGN | Sem número de dano útil ao levar golpe: texto mostra valor antes de escudo/infecção (`CollisionHandlers.ts`); sem indicador de direção fora da tela | Mostrar valor aplicado; seta de ameaça na borda | Número = queda de HP | P | não |
| CMB-32 | Baixo | BUG-CÓD | Tint de status é apagado todo frame (`Player.ts:531-535`) | Uma função decide o tint por prioridade | Envenenado fica verde continuamente | P | não |
| CMB-33 | Baixo | DESIGN | Custo de performance no combate: `emitSound` cria círculo+tween a cada passo e tiro (`GameScene.ts:965`); texto novo por acerto; `getRelicModifiers` aloca várias vezes por frame; `updateConfig` do joystick por frame | Pool de texto/onda; cache por versão | Zero `add.*` por frame em combate estável; 60 fps no aparelho-alvo | M | não |
| CMB-34 | Baixo | BUG-CÓD | Barris causam 100 de dano (nocaute instantâneo) (`Traps.ts`) sem pavio | Pavio 800 ms; 40 no jogador | Barril nunca nocauteia de vida cheia | P | sim (sim) |

---

## Só playtest humano valida

| Tema | O que medir |
|---|---|
| Toque | polegar direito alcança dash + 4 skills; joystick não dispara ataque sem querer |
| Feel | intensidade de tremor/hit-stop após CMB-14; aceleração 1400/1000; dash 800 px/s por 150 ms, cooldown 3 s (parece longo: testar 1,5 s) |
| Dificuldade | TTK e mortes por andar após CMB-18/19/21 |
| Legibilidade | a captura em execução está muito escura e os inimigos se confundem com o chão: testar telégrafos em cada bioma |
| Gamepad | mapa de botões em controle físico |

## Anexo: contas (dados de `monsters.json`, andar 1)

Bolt pretendido: 16,7 médio a cada 0,167 s. Ciclo = windup + 110 + 220 + cooldown. "Golpes" = acertos para zerar 100 HP, sem cura, escudo ou infecção.

| Inimigo | HP | Bolts | TTK | Ciclo (ms) | DPS no jogador | Golpes | Esquiva efetiva hoje |
|---|---|---|---|---|---|---|---|
| Batedor | 40 | 3 | 0,50 s | 1650 | 4,8 | 13 | 69% |
| Esqueleto | 85 | 6 | 1,00 s | 1730 | 6,9 | 9 | 90% |
| Cultista | 75 | 5 | 0,83 s | 2830 | 6,4 | 6 | ~100% |
| Cão | 90 | 6 | 1,00 s | 1650 | 9,7 | 7 | 77% |
| Golem | 330 | 20 | 3,33 s | 1730 | 20,2 | 3 | 0% |
| Espectro | 150 | 9 | 1,50 s | 1410 | 15,6 | 5 | ~100% |
| Zumbi | 110 | 7 | 1,17 s | 1730 | 8,1 | 8 | 0% |
| Vampiro | 165 | 10 | 1,67 s | 1730 | 12,7 | 5 | 99% |
| Lobisomem | 140 | 9 | 1,50 s | 1650 | 13,3 | 5 | 90% |
| Morcegos | 38 | 3 | 0,50 s | 1410 | 6,4 | 12 | ~100% |
| Abominação | 200 | 12 | 2,00 s | 1730 | 16,2 | 4 | 0% |
| Chefe | 1800 | 108 | 18 s | 2830 | 15,9 | 3 | 96% |

TTK sem contar esquiva; com a esquiva atual seria várias vezes maior. Andar 1 medido em execução: 2.749 HP somados nos inimigos ativos.

## Não verificado
Nenhum teste do repositório foi rodado (nada mudou). Gamepad e toque não foram exercitados em execução. Campanha não foi executada.
