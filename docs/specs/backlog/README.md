# Specs — Backlog (prontas para implementar)

Specs com escopo definido e **aprovadas pelo responsável**, prontas para serem pegas por qualquer modelo (ver [Definition of Ready](../ears.md)). Ao iniciar a implementação, mova para [`../in-progress/`](../in-progress/README.md).

| Spec | Resumo |
|---|---|
| [Bug: dano por contato passivo de inimigos](bug-combate-dano-por-contato-passivo.md) | O overlay jogador×inimigos causa 40% do dano e status por contato, contra a regra de ataque só via FSM telegrafada; proposta de remover. |
| [UI-09: testes de menu antes da migração](bug-ui-testes-de-menu-por-nome-e-gamepad.md) | E2E por nome e gamepad; 1º da migração. |
| [UI-07: tela inicial e menu em React (com UI-04)](feature-ui-tela-inicial-e-menu-react.md) | Estilo Doom 2; cena só com arte; 2º. |
| [UI-08: menu "Grimório & Opções"](feature-ui-grimorio-e-opcoes.md) | Duas colunas, alvos 48 px, contraste; 3º. |
| [UI-02: Ajustes em React](feature-ui-ajustes-em-react.md) | Rolagem, grupos, reset correto e opções sem UI; 4º. |
| [UI-10: Recordes em React](feature-ui-recordes-em-react.md) | Tabela e Voltar em React; 5º. |
| [Menu: clique precoce e A segurado na confirmação](bug-ui-menu-clique-precoce-e-a-segurado.md) | Dois defeitos achados pelos testes de menu. |
| [Purificar, curativos e custo de magia desfeitos](bug-mundo-outros-servicos-desfeitos.md) | Demais ações que o jogo desfaz e teto da infecção. |
| [Alarme de vida baixa](feature-ui-hud-alarme-vida-baixa.md) | Borda, batimento, vibração e número grande abaixo de 25%. |
| [Topo do HUD e botão único de pausa](feature-ui-hud-menu-de-pausa-unico.md) | Contratos, abates e seis botões vão para a pausa. |
| [Minimapa compacto e arco de skills](feature-ui-hud-minimapa-e-arco-de-skills.md) | Minimapa que amplia; ataque principal maior em arco. |

Visão geral e ciclo de vida: [specs](../README.md).
