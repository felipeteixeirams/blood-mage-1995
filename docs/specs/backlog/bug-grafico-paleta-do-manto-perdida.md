# Cor do manto se perde

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P2
**Esforço:** —

## Contexto
O `Player` chama `clearTint()` ao acordar e renascer e a cada quadro sem efeito ativo, apagando a paleta escolhida. Anotado pela sessão de execução na entrega do renascer (2026-12-24).

## Objetivo
A cor escolhida volta depois de qualquer efeito temporário.

## Decisões de que depende
Nenhuma ADR. O responsável aprovou corrigir como erro, sem regra nova, em 2026-12-24.

## Fatos técnicos verificados
Lido no código da `main` em 2026-12-24; não executado. Reproduzir com teste que falha antes de corrigir.

## Escopo
Trocar os `clearTint()` que encerram efeitos do jogador (dano, desmaio, status, renascer) por `applyCosmeticTint()`, sem chamar a cada quadro quando nada mudou.

## Fora de escopo
Novas paletas e a precedência da cor por raridade do equipamento.

## Arquivos e contratos
`src/game/objects/Player.ts` (arquivo de risco), `src/game/scenes/GameScene.ts` e teste.

## Critérios de aceite
- **PM-1** Quando o jogador renasce, o Player deve exibir a paleta ativa.
- **PM-2** Quando um efeito temporário termina, o Player deve exibir a paleta ativa.
- **PM-3** Onde o equipamento é raro ou superior, o Player deve manter a cor da raridade.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PM-1 | teste unitário |
| PM-2 | teste unitário |
| PM-3 | teste unitário |
