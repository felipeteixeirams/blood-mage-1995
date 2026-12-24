# Specs — Backlog (prontas para implementar)

Specs com escopo definido e **aprovadas pelo responsável**, prontas para serem pegas por qualquer modelo (ver [Definition of Ready](../ears.md)). Ao iniciar a implementação, mova para [`../in-progress/`](../in-progress/README.md).

| Spec | Resumo |
|---|---|
| [Bug: dano por contato passivo de inimigos](bug-combate-dano-por-contato-passivo.md) | O overlay jogador×inimigos causa 40% do dano e status por contato, contra a regra de ataque só via FSM telegrafada; proposta de remover. |
| [Reset de opções pela SettingsScene e lacunas de opções (bug)](bug-ui-settingsscene-restaurar-e-opcoes.md) | RESTAURAR não restaura `defaultSettings` (14 campos, volumes e opacidade diferentes, omite `language` e outros), `floatingStick` com padrões conflitantes, sliders gravam a cada `pointermove`; opções sem UI, idioma binário e chaves i18n mortas. |
| [Testes de fumaça de uma partida](bug-docs-smoke-de-partida.md) | Onda 0 da auditoria: TEC-17. |
| [Ataque básico não dispara e drena vida](bug-combate-ataque-basico.md) | Onda 0 da auditoria: CMB-01, CMB-07, PRG-02. |
| [Congelamento e acúmulo na troca de andar](bug-mundo-troca-de-andar.md) | Onda 0 da auditoria: PRG-01, PRG-05. |
| [Renascer não faz nada](bug-progressao-renascer.md) | Onda 0 da auditoria: PRG-03, TEC-02. |
| [Desmaio infectado sem saída](bug-combate-desmaio-infectado.md) | Onda 0 da auditoria: CMB-03, PRG-04. |
| [Inimigo vivo com HP negativo](bug-combate-inimigo-zumbi.md) | Onda 0 da auditoria: CMB-02. |
| [Cada partida deixa um jogo Phaser vivo](bug-docs-phaser-nao-destruido.md) | Onda 0 da auditoria: TEC-01. |
| [Pausa e janelas não pausam o jogo](bug-ui-pausa-real.md) | Onda 0 da auditoria: CMB-06, TEC-04, PRG-12, CMB-25. |
| [Tela de morte fora da tela no celular](bug-ui-tela-de-morte-no-celular.md) | Onda 0 da auditoria: TEC-03. |
| [Botão de esquiva no toque](feature-controles-esquiva-no-toque.md) | Onda 0 da auditoria: CMB-05. |
| [Gamepad não move e não há pausa por tecla](bug-controles-gamepad-e-pausa.md) | Onda 0 da auditoria: CMB-04, TEC-14. |
| [Quatro fontes corrompidas](bug-assets-fontes-corrompidas.md) | Onda 0 da auditoria: VIS-01. |

Visão geral e ciclo de vida: [specs](../README.md).
