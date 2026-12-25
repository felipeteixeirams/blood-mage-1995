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
| [backlog/bug-ui-esc-fecha-skills-no-hud.md](backlog/bug-ui-esc-fecha-skills-no-hud.md) | UI-01: ESC fecha "Skills no HUD" |
| [backlog/bug-ui-ajustes-rapidos-sem-rolagem.md](backlog/bug-ui-ajustes-rapidos-sem-rolagem.md) | UI-03: Ajustes Rápidos sem rolagem |
| [backlog/bug-ui-dica-e-conquista-cobrem-janelas.md](backlog/bug-ui-dica-e-conquista-cobrem-janelas.md) | UI-05: dica e conquista cobrem janelas |
| [backlog/bug-ui-pouco-conteudo-em-tela-baixa.md](backlog/bug-ui-pouco-conteudo-em-tela-baixa.md) | UI-06: pouco conteúdo em tela baixa |
| [backlog/bug-ui-pwa-iphone-faixa-preta.md](backlog/bug-ui-pwa-iphone-faixa-preta.md) | TEC-32: faixa preta no PWA do iPhone |

Relacionados: [decisions](../decisions/README.md), [architecture](../architecture/README.md), [testing](../testing/README.md).
