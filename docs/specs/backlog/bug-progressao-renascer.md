# Renascer não faz nada

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
A morte muda `gameState` para `menu`, desmonta o Phaser e o pedido de renascer nunca é consumido. Evidência completa: [PRG-03, TEC-02](../defining/discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
Morrer leva a uma continuação que funciona.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria). Regras de renascimento (responsável, 2026-12-24): voltar à Safe House, o corpo fica guardado, a porta da cabana leva à zona da morte, uma segunda morte junta os corpos e, no conflito de espaço, fica o item mais recente.

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
- Na morte o Phaser continua montado (`gameState: 'dead'`).
- Campanha: "Renascer na Vila" leva à Safe House (`campaignState.currentZone = 'safe_house'`) e retoma física, música e pausa. HP cheio é o máximo efetivo (com relíquias e prestígio).
- O corpo guarda a zona da morte, o equipamento e os curativos; `respawnPlayer()` não o apaga. O sprite do corpo não aparece na Safe House.
- Com corpo pendente, a saída da Safe House leva à zona gravada no corpo, em vez da primeira zona. Na zona, o corpo aparece no ponto da morte; se o ponto não for transitável no mapa gerado, no ponto transitável mais próximo.
- Morte com corpo pendente: os conteúdos se juntam num único corpo, no local da nova morte. Curativos somam; relíquias completam até 3, as mais recentes primeiro; arma e armadura, a mais recente.
- Recuperação: mesma regra de junção entre o corpo e o que o jogador tem; o item em uso é o mais recente. Não apaga item de espaço que o corpo não preenche.
- A regra atual de perda continua só para a zona do corpo: sair dela sem recolher descarta o corpo. Sair de qualquer outra zona, inclusive a Safe House, não o descarta.
- Arcade: o botão vira "Nova partida".
- Menu e início zeram `gameOverStats`, `respawnRequested` e o corpo pendente.

## Fora de escopo
Salvar a partida ou o corpo entre recarregamentos, animação de morte e mudar a penalidade de XP.

## Arquivos e contratos
`src/App.tsx`, `src/store/gameStore.ts`, `src/game/PhaserGame.tsx`, `src/components/GameOverModal.tsx`, `src/game/scenes/GameScene.ts`, `src/game/systems/DungeonFlowController.ts`, `tests/e2e/game-over-mobile.spec.ts` (só o rótulo do Arcade; liberado pelo responsável). O critério UI-2 da spec `bug-ui-fora-do-react-e-codigo-morto` deve ser ajustado.

## Critérios de aceite
- **RN-1** Quando o jogador toca "Renascer na Vila" na Campanha, o GameScene deve colocá-lo na Safe House com o HP máximo efetivo.
- **RN-2** Onde o modo é Arcade, a tela de morte deve oferecer "Nova partida" no lugar de renascer.
- **RN-3** Quando uma partida nova começa, a tela de morte anterior deve estar fechada.
- **RN-4** Quando o jogador sai da Safe House com corpo pendente, o DungeonFlowController deve carregar a zona gravada no corpo.
- **RN-5** Quando o jogador chega à zona do corpo, o GameScene deve criar o corpo em ponto transitável.
- **RN-6** Se o jogador morre com corpo pendente, então o gameStore deve juntar os dois conteúdos num único corpo.
- **RN-7** Se dois itens disputam o espaço de arma ou armadura, então o gameStore deve manter o mais recente.
- **RN-8** Quando o jogador recupera o corpo, o gameStore deve preservar os itens dos espaços que o corpo não preenche.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RN-1 | teste de integração e smoke |
| RN-2 | teste do componente |
| RN-3 | smoke |
| RN-4 | teste unitário |
| RN-5 | teste unitário |
| RN-6 | teste do store |
| RN-7 | teste do store |
| RN-8 | teste do store |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Referências
[auditoria](../defining/discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
