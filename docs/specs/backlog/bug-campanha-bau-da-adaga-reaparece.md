# Baú da adaga reaparece ao voltar à Vila

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
Depois de renascer na Safe House, o baú inicial da adaga é criado de novo e pode ser reaberto (relato da sessão de execução na entrega PRG-03, 2026-12-24).

## Objetivo
O baú da adaga é aberto uma vez por campanha, sem deixar o jogador sem ataque.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável em 2026-12-24: não reaparece; volta só quando o jogador ficaria sem nenhum ataque.

## Fatos técnicos verificados
O relato não foi reconfirmado aqui: reproduzir com teste que falha antes de corrigir.

## Escopo
- Registrar no `campaignState` persistido que o baú da adaga foi aberto e não criá-lo de novo.
- Criar o baú mesmo assim quando o jogador não tem arma, não há corpo pendente com arma e o ataque de sangue (`blood_bolt`) não está desbloqueado.
- Uma campanha nova zera o registro.

## Fora de escopo
Outros baús, conteúdo do baú e a porta da cabana.

## Arquivos e contratos
`src/game/systems/DungeonFlowController.ts`, `src/game/systems/CollisionHandlers.ts`, `src/store/gameStore.ts`, `src/utils/localStorage.ts` (campo opcional com padrão `false`, para saves antigos continuarem válidos) e os testes correspondentes.

## Critérios de aceite
- **BA-1** Quando o jogador volta à Safe House depois de abrir o baú da adaga, o DungeonFlowController deve deixar de criá-lo.
- **BA-2** Se o jogador não tem arma, corpo pendente com arma nem `blood_bolt`, então o DungeonFlowController deve criar o baú da adaga.
- **BA-3** Quando uma campanha nova começa, o DungeonFlowController deve criar o baú da adaga.
- **BA-4** Quando um save sem o campo é carregado, o localStorage deve mantê-lo válido.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| BA-1, BA-2, BA-3 | teste unitário |
| BA-4 | teste de `localStorage` |
