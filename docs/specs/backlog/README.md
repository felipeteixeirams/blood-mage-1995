# Specs — Backlog (prontas para implementar)

Specs com escopo definido e **aprovadas pelo responsável**, prontas para serem pegas por qualquer modelo (ver [Definition of Ready](../ears.md)). Ao iniciar a implementação, mova para [`../in-progress/`](../in-progress/README.md).

| Spec | Resumo |
|---|---|
| [Bug: dano por contato passivo de inimigos](bug-combate-dano-por-contato-passivo.md) | O overlay jogador×inimigos causa 40% do dano e status por contato, contra a regra de ataque só via FSM telegrafada; proposta de remover. |
| [Reset de opções pela SettingsScene e lacunas de opções (bug)](bug-ui-settingsscene-restaurar-e-opcoes.md) | RESTAURAR não restaura `defaultSettings` (14 campos, volumes e opacidade diferentes, omite `language` e outros), `floatingStick` com padrões conflitantes, sliders gravam a cada `pointermove`; opções sem UI, idioma binário e chaves i18n mortas. |
| [Pausa e janelas não pausam o jogo](bug-ui-pausa-real.md) | Onda 0 da auditoria: CMB-06, TEC-04, PRG-12, CMB-25. |
| [Baú da adaga reaparece](bug-campanha-bau-da-adaga-reaparece.md) | Abre uma vez por campanha, sem deixar o jogador desarmado. |
| [Relíquia duplicada](bug-progressao-reliquia-duplicada.md) | A mesma relíquia nunca ocupa dois espaços. |
| [Cor do manto se perde](bug-grafico-paleta-do-manto-perdida.md) | A cor escolhida volta depois de qualquer efeito temporário. |
| [Partida nova herda o estado da anterior](bug-progressao-partida-nova-herda-estado.md) | Toda partida nova começa limpa. |

Visão geral e ciclo de vida: [specs](../README.md).
