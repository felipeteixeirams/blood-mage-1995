# Especificações — Documento Mestre

**Contexto:** o que o jogo deve fazer (requisitos e contratos), organizado pelo **estágio** de cada spec.
**Leia quando:** for implementar, consumir ou definir uma spec.

## Estágios

| Pasta | Significado | Quando uma spec está aqui |
|---|---|---|
| [backlog/](backlog/README.md) | Prontas para implementar | Escopo definido, revisado e aprovado; ninguém está implementando ainda |
| [in-progress/](in-progress/README.md) | Em implementação | Há trabalho de implementação em andamento agora |
| [defining/](defining/README.md) | Em definição | Sem escopo definido ou escopo ainda sendo definido |

## Critérios de aceite (EARS)

Specs de `backlog/` e `in-progress/` têm critérios de aceite no formato **EARS** e cumprem a *Definition of Ready*: guia, padrões, regras e checklist em [ears.md](ears.md). Spec que não cumpre fica em `defining/` com as lacunas listadas.

## Aprovação e decisões

- Uma spec só entra em `backlog/` ou `in-progress/` com **aprovação do responsável registrada** no cabeçalho e com todas as decisões de que depende **aprovadas** em [decisions](../decisions/README.md).
- Comportamento de produto proposto por quem escreve a spec é **proposta**: fica em `defining/`, em *Decisões a confirmar*, até o responsável aprovar.
- Modelo de spec: [spec-template.md](spec-template.md).

## Ciclo de vida

`defining` → `backlog` (só se cumprir a Definition of Ready) → `in-progress` → (concluída: é removida de `specs/`)

- Mover uma spec de estágio = `git mv` para a pasta do novo estágio + atualizar a tabela dos dois mestres.
- Spec concluída é removida de `specs/`; o que continuar válido como contrato fica descrito em [architecture](../architecture/README.md), e as decisões em [decisions](../decisions/README.md). O histórico fica no Git (sem pasta `delivered/`).

## Satélites

| Documento | Papel |
|---|---|
| [ears.md](ears.md) | Padrões EARS, Definition of Ready e papéis |
| [spec-template.md](spec-template.md) | Modelo de spec |

## Índice de Specs por Arquivo

| Arquivo | Título / Resumo |
|---|---|
| [backlog/bug-combate-dano-por-contato-passivo.md](backlog/bug-combate-dano-por-contato-passivo.md) | Bug: dano por contato passivo de inimigos |
| [backlog/bug-ui-settingsscene-restaurar-e-opcoes.md](backlog/bug-ui-settingsscene-restaurar-e-opcoes.md) | Reset de opções pela SettingsScene e lacunas de opções |
| [backlog/bug-docs-smoke-de-partida.md](backlog/bug-docs-smoke-de-partida.md) | Testes de fumaça de uma partida |
| [backlog/bug-combate-ataque-basico.md](backlog/bug-combate-ataque-basico.md) | Ataque básico não dispara e drena vida |
| [backlog/bug-mundo-troca-de-andar.md](backlog/bug-mundo-troca-de-andar.md) | Congelamento e acúmulo na troca de andar |
| [backlog/bug-progressao-renascer.md](backlog/bug-progressao-renascer.md) | Renascer não faz nada |
| [backlog/bug-combate-desmaio-infectado.md](backlog/bug-combate-desmaio-infectado.md) | Desmaio infectado sem saída |
| [backlog/bug-combate-inimigo-zumbi.md](backlog/bug-combate-inimigo-zumbi.md) | Inimigo vivo com HP negativo |
| [backlog/bug-docs-phaser-nao-destruido.md](backlog/bug-docs-phaser-nao-destruido.md) | Cada partida deixa um jogo Phaser vivo |
| [backlog/bug-ui-pausa-real.md](backlog/bug-ui-pausa-real.md) | Pausa e janelas não pausam o jogo |
| [backlog/bug-ui-tela-de-morte-no-celular.md](backlog/bug-ui-tela-de-morte-no-celular.md) | Tela de morte fora da tela no celular |
| [backlog/feature-controles-esquiva-no-toque.md](backlog/feature-controles-esquiva-no-toque.md) | Botão de esquiva no toque |
| [backlog/bug-controles-gamepad-e-pausa.md](backlog/bug-controles-gamepad-e-pausa.md) | Gamepad não move e não há pausa por tecla |
| [backlog/bug-assets-fontes-corrompidas.md](backlog/bug-assets-fontes-corrompidas.md) | Quatro fontes corrompidas |

Relacionados: [decisions](../decisions/README.md), [architecture](../architecture/README.md), [testing](../testing/README.md).
