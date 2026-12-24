# Tochas soltas na floresta

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
Com as tochas criadas por andar (entrega PRG-01), a zona `gloomy_woods` passou a mostrar 8 tochas sem parede, segundo a sessão de execução em 2026-12-24.

## Objetivo
A floresta não tem tochas.

## Decisões de que depende
Nenhuma ADR. Decisão do responsável em 2026-12-24: floresta sem tochas.

## Fatos técnicos verificados
A contagem de 8 vem da sessão de execução; reconfirmar com teste que falha antes de corrigir.

## Escopo
Não criar sprites de tocha nem as luzes delas quando o bioma do andar é `gloomy_woods`.

## Fora de escopo
Outros biomas, luz ambiente e calibração de iluminação.

## Arquivos e contratos
O arquivo que passou a criar as tochas por andar na correção PRG-01b (`buildDungeonMap`, `src/game/systems/DungeonFlowController.ts`) e o teste correspondente.

## Critérios de aceite
- **TF-1** Quando o andar é `gloomy_woods`, o DungeonFlowController deve criar zero tochas.
- **TF-2** Quando o andar é de outro bioma, o DungeonFlowController deve criar as tochas como antes.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| TF-1 | teste unitário |
| TF-2 | teste unitário |
