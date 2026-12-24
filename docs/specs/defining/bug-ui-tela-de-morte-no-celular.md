# Tela de morte fora da tela no celular

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Em 844x390 os botões ficam fora da área visível, sem rolagem. Evidência completa: [TEC-03](discovery-docs-auditoria-experiencia/04-tecnica.md).

## Objetivo
A tela de morte cabe no celular deitado.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Painel com `max-h-[94dvh] overflow-y-auto touch-pan-y`; abaixo de 480 px de altura, estatísticas em 4 colunas e botões lado a lado.

## Fora de escopo
Conteúdo e textos da tela.

## Arquivos e contratos
`src/components/GameOverModal.tsx`.

## Critérios de aceite
- **TM-1** Onde a tela tem 667x375 ou 844x390, o GameOverModal deve exibir os dois botões sem rolagem.
- **TM-2** O GameOverModal deve manter o leiaute atual em 1280x720.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| TM-1 | captura Playwright |
| TM-2 | captura Playwright |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
