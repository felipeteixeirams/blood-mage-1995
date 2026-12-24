# Botão de esquiva no toque

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
A esquiva só existe em SHIFT e no gamepad, mas o tutorial manda usar "[DASH]" ou duplo-toque. Evidência completa: [CMB-05](discovery-docs-auditoria-experiencia/02-combate.md).

## Objetivo
Há como esquivar no celular.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Botão React de 64 px no grupo inferior direito, com anel de recarga, acionando `dash` pela store; dica do tutorial conforme o dispositivo. Sem duplo-toque.

## Fora de escopo
Duração, distância e recarga da esquiva; rearranjo do HUD (VIS-05).

## Arquivos e contratos
`src/components/hud/SkillsOverlay.tsx`, `src/store/gameStore.ts`, `GameScene.ts`, `Enemy.ts` e `DungeonFlowController.ts` (textos).

## Critérios de aceite
- **ET-1** Quando o jogador toca o botão de esquiva, o Player deve executar a esquiva.
- **ET-2** Enquanto a esquiva recarrega, o botão deve mostrar o progresso.
- **ET-3** Enquanto o joystick está pressionado, o botão de esquiva deve responder a um segundo dedo.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| ET-1 | teste do componente e smoke |
| ET-2 | teste do componente |
| ET-3 | playtest humano |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
