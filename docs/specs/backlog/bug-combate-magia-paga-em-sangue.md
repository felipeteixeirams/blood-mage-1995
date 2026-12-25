# Magia custa só sangue: cobrança única e rótulo correto

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1
**Esforço:** —

## Contexto
As magias cobram HP (`bloodCost`) em `Player.cast*`, mas os botões mostram "-NMP", exigem mana e o `GameplayHUD` desconta um custo próprio só na store.

## Objetivo
O botão mostra e respeita o custo real em sangue, cobrado uma vez.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: magia custa sangue; sem barra de mana.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Custo = `(bloodCost \|\| manaCost)`, dobrado em `rune_famine`, menos `spellCostDiscount` | `Player.ts:941-945`, `:989-995` | 2026-12-25 |
| O HUD calcula e desconta custo próprio | `GameplayHUD.tsx:170-192` | 2026-12-25 |
| O botão exige mana e mostra "MP" | `SkillsOverlay.tsx:88`, `:335-342` | 2026-12-25 |

## Escopo
1. Extrair a fórmula acima para `src/utils/spellCost.ts`, usada por `Player.cast*` e pelo `SkillsOverlay`.
2. `GameplayHUD.handleSkillAction`: só chamar `onSkillClick`; sem custo, checagem de recurso ou `setPlayerStats`.
3. `SkillsOverlay`: rótulo "-N HP" em vermelho com o custo calculado (nada se for 0); botão apagado quando `hp < custo`; remover a checagem e o rótulo de mana.

## Fora de escopo
Valores de `spells.json`, regra de falha da conjuração, barra de mana, remoção do atributo `mana` e textos de talentos.

## Arquivos e contratos
`utils/spellCost.ts` (novo), `GameplayHUD.tsx`, `hud/SkillsOverlay.tsx`, `objects/Player.ts` (arquivo de risco) e testes.

## Critérios de aceite
- **SG-1** Quando o jogador usa uma magia com sucesso, o Player deve descontar o custo em HP uma única vez.
- **SG-2** Se a conjuração falha, então o HUD não deve descontar recurso algum.
- **SG-3** O SkillsOverlay deve exibir em cada botão o custo em HP que o Player vai cobrar.
- **SG-4** Enquanto o HP é menor que o custo, o SkillsOverlay deve exibir o botão apagado.
- **SG-5** Enquanto a mana é zero, o SkillsOverlay deve manter disponível a magia que o HP permite.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| SG-1, SG-2 | teste unitário do custo por magia |
| SG-3 a SG-5 | teste do `SkillsOverlay` |
| Leitura do botão no celular | playtest humano |
