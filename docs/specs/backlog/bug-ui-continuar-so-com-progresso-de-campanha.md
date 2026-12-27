# Continuar marcado só com progresso de campanha

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-27
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
CONTINUAR nasce focado para quem só jogou Arcade, porque qualquer partida grava o estado de campanha.

## Objetivo
O foco inicial vai para CONTINUAR só quando há progresso real na campanha.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-27: seguir as recomendações.

## Fatos técnicos verificados
`hasSavedCampaign()` só valida a existência do estado salvo (`src/utils/localStorage.ts:799-807`). 2026-12-27.

## Escopo
`hasSavedCampaign()` passa a devolver `true` somente se o estado válido tiver alguma destas condições: zona diferente de `safe_house`, capítulo maior que 1, alguma `storyFlags`, alguma quest ou mais de uma zona descoberta.

## Fora de escopo
Comportamento do botão CONTINUAR e formato do salvamento.

## Arquivos e contratos
`src/utils/localStorage.ts` e teste.

## Critérios de aceite
- **CP-1** Se o estado salvo não tem progresso de campanha, então o menu deve focar CAMPANHA.\n- **CP-2** Quando há progresso de campanha, o menu deve focar CONTINUAR.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| CP-1, CP-2 | teste de `hasSavedCampaign` e do menu |
