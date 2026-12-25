# Alarme de vida baixa (HUD, rodada 1)

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
Com vida baixa só a barra de 16 px brilha (`PlayerStatus.tsx:99`, `:151-166`); na captura de um iPhone (3/150) quase não se vê. Já existe um pulso grave na música (`bgmSynthesizer.ts:393-396`, `:543-561`), pelo volume de música e calculado sobre `stats.maxHp`, não o máximo efetivo (`GameScene.ts:1188-1192`).

## Objetivo
Com 25% de vida ou menos, o jogador percebe sem olhar para a barra: borda vermelha, batimento, vibração e número grande.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: alarme abaixo de 25% com borda pulsando, batimento, vibração onde houver e número grande, respeitando as opções existentes.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Máximo efetivo: `selectEffectiveMaxHp` (store) e `Player.getEffectiveMaxHp()` | `PlayerStatus.tsx:96`, `Player.ts:305-309` | 2026-12-25 |
| `isSimulationBlocked(store)` é verdadeiro na pausa e com janela aberta | `gameStore.ts:1439-1461` | 2026-12-25 |
| Opções que existem: `sfxVolume`, mudo, `flashesEnabled`. Não há opção de vibração | `types/game.ts:261`, `:272`; `soundEngine.ts:557` | 2026-12-25 |
| Vibração: `navigator.vibrate` via `CombatFeel`; onde a API não existe (Safari do iPhone) nada acontece | `CombatFeel.ts:75-116` | 2026-12-25 |

## Escopo
1. `components/hud/LowHpAlarm.tsx` (novo), montado em `GameplayHUD` junto das vinhetas (`GameplayHUD.tsx:221`).
   - **Ativo** quando `hp > 0 && hp / selectEffectiveMaxHp <= 0.25 && !isUnconscious && !isDefinitivelyDead && !isSimulationBlocked(store)`.
   - **Borda:** `<div data-testid="low-hp-border">`, `fixed inset-0 pointer-events-none z-[90]`, `border: 3px solid #ef4444`, `box-shadow: inset 0 0 48px 12px rgba(220,38,38,0.85)`; opacidade 0,35 → 1 → 0,35 a cada 1000 ms (`@keyframes lowHpPulse` em `index.css`).
   - Com `flashesEnabled === false`: sem animação, opacidade fixa 0,7.
   - **Batimento e vibração:** ao ativar e a cada 1000 ms, `soundEngine.playHeartbeat()` e `CombatFeel.triggerVibration('low_hp')`; `clearInterval` ao desativar ou desmontar.
2. `soundEngine.playHeartbeat()` (novo, mesmo guarda de `playButtonClick`: mudo ou `sfxVolume <= 0` não toca): dois senos em `ctx.destination`; em t, 130→55 Hz em 0,12 s, ganho `sfxVolume*0.6`; em t+0,18 s, 110→50 Hz em 0,12 s, ganho `sfxVolume*0.4`.
3. `CombatFeel.triggerVibration`: tipo novo `'low_hp'`, padrão `[60, 80, 60]`.
4. Número grande em `PlayerStatus`: se `isCriticalHp && !stats.isUnconscious`, abaixo da faixa de vitais, `<span data-testid="low-hp-number">` com `Math.ceil(hp)`, `font-pixel text-[22px] leading-none text-[#ff6b6b] self-start pl-1 [text-shadow:0_0_6px_#000,0_2px_0_#000]`.
5. `PlayerStatus`: com `flashesEnabled === false`, a barra de HP crítica fica sem `animate-pulse` (linhas 154 e 163); o brilho estático continua.
6. Para não haver dois batimentos: remover a chamada e o método `playHeartbeat` de `bgmSynthesizer.ts` (o andamento +12% fica, linha 354) e ajustar o título do teste em `bgmSynthesizer.test.ts:139`.
7. `GameScene.ts:1190`: usar `this.player.getEffectiveMaxHp()`.
8. Docs: `docs/ui/hud.md`, `docs/gameplay/audio.md`.

## Fora de escopo
Opção nova de vibração ou de alarme; mana (spec em [defining](../defining/bug-ui-hud-mana-ausente-e-custo-em-sangue.md)); vinhetas de status; `PostFXSystem`.

## Arquivos e contratos
Criar `LowHpAlarm.tsx` e `LowHpAlarm.test.tsx`. Alterar `GameplayHUD.tsx`, `PlayerStatus.tsx`, `index.css`, `soundEngine.ts`, `CombatFeel.ts`, `bgmSynthesizer.ts` e teste, `GameScene.ts` (arquivo de risco, só a linha do item 7). Sem estado novo na store nem em `localStorage`.

## Critérios de aceite
- **VB-1** Enquanto o alarme está ativo, o LowHpAlarm deve exibir a borda vermelha.
- **VB-2** Enquanto o alarme está ativo, o LowHpAlarm deve tocar o batimento a cada 1000 ms.
- **VB-3** Onde `navigator.vibrate` existe, o LowHpAlarm deve vibrar `[60, 80, 60]` a cada batimento.
- **VB-4** Enquanto a vida está em 25% ou menos do máximo efetivo, o PlayerStatus deve exibir o HP em 22 px.
- **VB-5** Quando a vida passa de 25%, o jogador desmaia ou uma janela abre, o LowHpAlarm deve parar a borda e o batimento.
- **VB-6** Onde `flashesEnabled` é `false`, o LowHpAlarm deve exibir a borda sem animação.
- **VB-7** Se o áudio está mudo ou `sfxVolume` é 0, então o soundEngine não deve tocar o batimento.
- **VB-8** Se `navigator.vibrate` não existe, então o LowHpAlarm deve seguir sem erro.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| VB-1 a VB-3, VB-5, VB-6, VB-8 | `LowHpAlarm.test.tsx` (timers falsos, `soundEngine` e `CombatFeel` simulados) |
| VB-4 | `PlayerStatus.test.tsx` |
| VB-7 | `soundEngine.test.ts` |
| Volume, leitura e vibração no aparelho | **não validado: precisa de playtest humano** |
