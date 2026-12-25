# Painel rápido mostra o stick flutuante como está

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
Sem `floatingStick` salvo, o painel rápido do HUD mostra a chave desligada, mas o jogo usa o stick flutuante.

## Objetivo
A chave mostra o que o jogo usa.

## Decisões de que depende
Nenhuma ADR. Complementa a decisão do responsável de 2026-12-25 (sem valor salvo vale `true`, na tela e no jogo).

## Fatos técnicos verificados
`GameplayHUD.tsx` lê `settings.floatingStick` sem padrão (relato da execução; o botão estava em `:468-471` em 2026-12-25).

## Escopo
No painel rápido, exibir e alternar a partir de `settings.floatingStick ?? true`.

## Fora de escopo
Áudios de exemplo.

## Arquivos e contratos
`src/components/GameplayHUD.tsx` e teste.

## Critérios de aceite
- **SF-1** Se `floatingStick` está ausente, então o painel rápido deve exibir a chave ligada.
- **SF-2** Quando o jogador toca a chave ligada por padrão, o painel rápido deve gravar `false`.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| SF-1, SF-2 | teste de componente |
