# Testes de fumaça de uma partida

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Os 553 testes passam e nenhum percorre uma partida; `tests/e2e` cita `__PHASER_GAME__`, que não existe. Evidência completa: [TEC-17](discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
Existe um teste automatizado que percorre uma partida e pega os travamentos.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Criar `tests/e2e/smoke.spec.ts` (Playwright, Chromium) com quatro roteiros: Arcade abre e o jogador se move; troca de andar; morte; abrir inventário.

## Fora de escopo
CI, cobertura, FPS e reescrita dos e2e antigos.

## Arquivos e contratos
`tests/e2e/smoke.spec.ts` (novo). Pode usar `window.useGameStore` e `window.gameScene`, já expostos. Não alterar código do jogo.

## Critérios de aceite
- **SM-1** Quando o roteiro abre o Arcade, o teste deve falhar se houver `pageerror`.
- **SM-2** O teste de troca de andar deve falhar se `game.loop.frame` parar de avançar.
- **SM-3** Se o roteiro falhar no código atual por um defeito já especificado, então o caso deve ficar marcado com `test.fail` citando a spec.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| SM-1 | `smoke.spec.ts` |
| SM-2 | `smoke.spec.ts` |
| SM-3 | saída do `playwright test` |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
