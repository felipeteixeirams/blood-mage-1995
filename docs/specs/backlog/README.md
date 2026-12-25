# Specs — Backlog (prontas para implementar)

Specs com escopo definido e **aprovadas pelo responsável**, prontas para serem pegas por qualquer modelo (ver [Definition of Ready](../ears.md)). Ao iniciar a implementação, mova para [`../in-progress/`](../in-progress/README.md).

| Spec | Resumo |
|---|---|
| [Bug: dano por contato passivo de inimigos](bug-combate-dano-por-contato-passivo.md) | O overlay jogador×inimigos causa 40% do dano e status por contato, contra a regra de ataque só via FSM telegrafada; proposta de remover. |
| [UI-01: ESC fecha "Skills no HUD"](bug-ui-esc-fecha-skills-no-hud.md) | O painel usa estado local; o ESC pausa em vez de fechá-lo. |
| [UI-03: Ajustes Rápidos sem rolagem](bug-ui-ajustes-rapidos-sem-rolagem.md) | Em 814x414 o título e "FECHAR CONFIGS" ficam fora da tela. |
| [UI-05: dica e conquista cobrem janelas](bug-ui-dica-e-conquista-cobrem-janelas.md) | Ocultar a dica e adiar o aviso enquanto há janela aberta. |
| [UI-06: pouco conteúdo em tela baixa](bug-ui-pouco-conteudo-em-tela-baixa.md) | Compactar Talentos, Prestígio, Áudio e Observabilidade até 500 px de altura. |
| [TEC-32: faixa preta no PWA do iPhone](bug-ui-pwa-iphone-faixa-preta.md) | Altura do quadro por `100lvh` no app instalado; validar em aparelho real. |
| [Vila: cura e armadura desfeitas](bug-mundo-servicos-da-vila-desfeitos.md) | A `GameScene` sobrescreve os serviços; reproduzir com teste e aplicar no Player vivo. |
| [HUD: máximo de HP efetivo](bug-ui-hud-hp-maximo-efetivo.md) | Exibir relíquia do catálogo e prestígio no máximo de HP. |
| [UI-09: testes de menu antes da migração](bug-ui-testes-de-menu-por-nome-e-gamepad.md) | E2E por nome e gamepad; 1º da migração. |
| [UI-07: tela inicial e menu em React (com UI-04)](feature-ui-tela-inicial-e-menu-react.md) | Estilo Doom 2; cena só com arte; 2º. |
| [UI-08: menu "Grimório & Opções"](feature-ui-grimorio-e-opcoes.md) | Duas colunas, alvos 48 px, contraste; 3º. |
| [UI-02: Ajustes em React](feature-ui-ajustes-em-react.md) | Rolagem, grupos, reset correto e opções sem UI; 4º. |
| [UI-10: Recordes em React](feature-ui-recordes-em-react.md) | Tabela e Voltar em React; 5º. |

Visão geral e ciclo de vida: [specs](../README.md).
