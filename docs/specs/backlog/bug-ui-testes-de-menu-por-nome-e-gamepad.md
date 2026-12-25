# UI-09: testes de menu por nome e por gamepad, antes da migração

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
Primeiro passo da migração do menu, Ajustes e Recordes para React. Os e2e clicam coordenadas do canvas (`tests/e2e/smoke.spec.ts:87`, `golden.spec.ts:29`, `gameplay.spec.ts:20`) e não há teste do gamepad no menu (`TitleScene.ts:740-763`).

Dois testes estão errados pela leitura (não executados): `gameplay.spec.ts` clica em (480, 478), onde não há botão (só o `onStartGame`, nunca registrado: `TitleScene.ts:157`); `golden.spec.ts` espera o texto `RITUAIS DE RECORDES`, que não existe (o título é desenhado no canvas, `RecordsScene.ts`).

## Objetivo
Os testes chamam cada ação do menu pelo nome e fixam o comportamento do gamepad, para a migração trocar só o auxiliar.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: testes antes da migração (e2e por nome; gamepad), uma tela por commit.

## Fatos técnicos verificados
No canvas não há nome acessível; o nome é resolvido por uma tabela no auxiliar. Coordenadas (960x540) lidas em `TitleScene.ts` `buildHud`/`buildMenu`, 2026-12-25.

## Escopo
1. Criar `tests/e2e/helpers/menu.ts` com `openMainMenu(page)` e `clickMenu(page, nome)`; `clickMenu` repete o clique com `expect(...).toPass` até o efeito aparecer.

| Nome | (x, y) | Nome (submenu; abrir com `OPÇÕES`) | (x, y) |
|---|---|---|---|
| CONTINUAR | 148, 478 | ÁRVORE DE TALENTOS | 480, 182 |
| CAMPANHA | 360, 478 | BESTIÁRIO & LORE | 480, 230 |
| ARCADE | 600, 478 | CONQUISTAS | 480, 278 |
| OPÇÕES | 812, 478 | AJUSTES | 480, 374 |
| RECORDES (troféu) | 884, 76 | VOLTAR | 480, 422 |

2. `smoke.spec.ts`, `golden.spec.ts`, `gameplay.spec.ts`: usar o auxiliar (sem coordenada fora dele); `gameplay` usa `ARCADE`; `golden` espera o diálogo `Salão de Recordes do Bloodmage 1995`.
3. Criar `tests/e2e/menu.spec.ts` (ME) e `tests/e2e/gamepad-menu.spec.ts` (GM), com o gamepad falso de `gamepad-pause.spec.ts` (`addInitScript`); observar o resultado pela store (`window.useGameStore`).
4. Atualizar `docs/testing/e2e-tests.md`.

## Fora de escopo
Qualquer mudança em `src/`. Testar comportamento defeituoso (`O` duplo, input sob modal, `onStartGame`).

## Arquivos e contratos
Só `tests/e2e/**` e `docs/testing/e2e-tests.md`. Índices de botão: A=0, B=1, X=2, Y=3, Select=8, Start=9, D-pad cima=12, baixo=13.

## Critérios de aceite
- **ME-1** Quando o teste chama `clickMenu` com CONTINUAR ou ARCADE, o `gameState` deve ficar `playing`.
- **ME-2** Quando o teste chama `clickMenu` com CAMPANHA sem progresso salvo, o `gameStore` deve ficar com `gameMode` `campaign`.
- **ME-3** Quando o teste chama `clickMenu` com AJUSTES ou RECORDES, o App React deve exibir o diálogo correspondente.
- **GM-1** Quando A ou Start é pressionado no menu, o menu principal deve iniciar a Campanha.
- **GM-2** Quando X é pressionado, o menu principal deve iniciar o Arcade.
- **GM-3** Quando Y e depois A são pressionados, o menu principal deve abrir os Talentos (primeiro item do submenu).
- **GM-4** Quando Select, B e X são pressionados em sequência, o menu principal deve iniciar o Arcade (B fechou o submenu).
- **GM-5** Se há progresso de Campanha salvo, então A deve abrir a confirmação "Recomeçar Campanha".

## Plano de verificação
`pnpm run e2e` nos arquivos acima. Se um teste revelar comportamento diferente do descrito, parar e relatar. Baseline de `golden` só existe para o menu em Linux: os de Ajustes e Recordes são gerados com `--update-snapshots` e conferidos a olho.
