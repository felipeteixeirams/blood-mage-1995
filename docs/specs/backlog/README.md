# Specs — Backlog (prontas para implementar)

Specs com escopo definido e **aprovadas pelo responsável**, prontas para serem pegas por qualquer modelo (ver [Definition of Ready](../ears.md)). Ao iniciar a implementação, mova para [`../in-progress/`](../in-progress/README.md).

| Spec | Resumo |
|---|---|
| [Bug: dano por contato passivo de inimigos](bug-combate-dano-por-contato-passivo.md) | O overlay jogador×inimigos causa 40% do dano e status por contato, contra a regra de ataque só via FSM telegrafada; proposta de remover. |
| [Reset de opções pela SettingsScene e lacunas de opções (bug)](bug-ui-settingsscene-restaurar-e-opcoes.md) | RESTAURAR não restaura `defaultSettings` (14 campos, volumes e opacidade diferentes, omite `language` e outros), `floatingStick` com padrões conflitantes, sliders gravam a cada `pointermove`; opções sem UI, idioma binário e chaves i18n mortas. |
| [UI-01: ESC fecha "Skills no HUD"](bug-ui-esc-fecha-skills-no-hud.md) | O painel usa estado local; o ESC pausa em vez de fechá-lo. |
| [UI-03: Ajustes Rápidos sem rolagem](bug-ui-ajustes-rapidos-sem-rolagem.md) | Em 814x414 o título e "FECHAR CONFIGS" ficam fora da tela. |
| [UI-05: dica e conquista cobrem janelas](bug-ui-dica-e-conquista-cobrem-janelas.md) | Ocultar a dica e adiar o aviso enquanto há janela aberta. |
| [UI-06: pouco conteúdo em tela baixa](bug-ui-pouco-conteudo-em-tela-baixa.md) | Compactar Talentos, Prestígio, Áudio e Observabilidade até 500 px de altura. |
| [TEC-32: faixa preta no PWA do iPhone](bug-ui-pwa-iphone-faixa-preta.md) | Altura do quadro por `100lvh` no app instalado; validar em aparelho real. |

Visão geral e ciclo de vida: [specs](../README.md).
