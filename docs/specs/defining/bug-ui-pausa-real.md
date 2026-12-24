# Pausa e janelas não pausam o jogo

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
`isPaused` só corta o `update`; física, timers e tweens seguem, e janelas nem mudam o estado. XP alta perde escolhas de nível. Evidência completa: [CMB-06, TEC-04, PRG-12, CMB-25](discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
Parar para ler nunca custa vida nem escolha.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Seletor `isSimulationBlocked` (pausa, inventário, talentos, prestígio, códice, conquistas, nível, diálogo, ajustes) aplicado a física, tempo, tweens, animações e joystick; `addXp` sobe quantos níveis couberem e enfileira uma escolha por nível.

## Fora de escopo
Pausa por segundo plano ou retrato (TEC-07) e textos de melhorias.

## Arquivos e contratos
`src/store/gameStore.ts`, `src/game/PhaserGame.tsx`, `src/game/systems/PauseSystem.ts` (novo), `Player.ts`, `CombatEffectsSystem.ts`, `LevelUpModal.tsx`.

## Critérios de aceite
- **PA-1** Enquanto uma janela ou a pausa está aberta, o jogo deve manter HP, posições e recargas inalterados.
- **PA-2** Quando a última janela fecha, o jogo deve retomar a simulação.
- **PA-3** Quando a XP recebida vale dois níveis, o jogo deve apresentar duas escolhas em sequência.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PA-1 | smoke |
| PA-2 | teste unitário |
| PA-3 | teste unitário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
