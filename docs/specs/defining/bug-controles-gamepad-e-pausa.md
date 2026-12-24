# Gamepad não move e não há pausa por tecla

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
O `update` sobrescreve o analógico com a entrada de toque e teclado; ESC e Start não pausam. Evidência completa: [CMB-04, TEC-14](discovery-docs-auditoria-experiencia/02-combate.md).

## Objetivo
Gamepad anda e a pausa tem atalho.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
`PlayerInputSystem` escolhe a fonte de movimento de maior magnitude e chama `setMoveInput` uma vez por frame; ESC e Start alternam a pausa; ESC fecha antes a janela aberta.

## Fora de escopo
Outros botões do gamepad, remapeamento e `bug-controles-joysticks-e-gamepad`.

## Arquivos e contratos
`src/game/systems/PlayerInputSystem.ts` (novo), `GameScene.ts`, `PlayerSkillSystem.ts`, `InputManager.ts`, `src/App.tsx`.

## Critérios de aceite
- **GP-1** Quando o analógico esquerdo está inclinado e não há teclado nem toque, o Player deve se mover.
- **GP-2** Quando ESC ou Start é pressionado em jogo, o jogo deve alternar a pausa.
- **GP-3** Se há janela aberta, então ESC deve fechar apenas a janela.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| GP-1 | teste unitário com gamepad simulado |
| GP-2 | teste unitário |
| GP-3 | teste unitário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
