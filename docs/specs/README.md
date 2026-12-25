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
| [in-progress/bug-ui-pwa-iphone-faixa-preta.md](in-progress/bug-ui-pwa-iphone-faixa-preta.md) | TEC-32: faixa preta no PWA do iPhone |
| [backlog/bug-ui-testes-de-menu-por-nome-e-gamepad.md](backlog/bug-ui-testes-de-menu-por-nome-e-gamepad.md) | UI-09: testes de menu antes da migração |
| [backlog/feature-ui-tela-inicial-e-menu-react.md](backlog/feature-ui-tela-inicial-e-menu-react.md) | UI-07: tela inicial e menu em React (com UI-04) |
| [backlog/feature-ui-grimorio-e-opcoes.md](backlog/feature-ui-grimorio-e-opcoes.md) | UI-08: menu "Grimório & Opções" |
| [backlog/feature-ui-ajustes-em-react.md](backlog/feature-ui-ajustes-em-react.md) | UI-02: Ajustes em React |
| [backlog/feature-ui-recordes-em-react.md](backlog/feature-ui-recordes-em-react.md) | UI-10: Recordes em React |
| [backlog/bug-ui-menu-clique-precoce-e-a-segurado.md](backlog/bug-ui-menu-clique-precoce-e-a-segurado.md) | Menu: clique precoce e A segurado na confirmação |
| [in-progress/bug-mundo-outros-servicos-desfeitos.md](in-progress/bug-mundo-outros-servicos-desfeitos.md) | Purificar, curativos e custo de magia desfeitos |
| [backlog/feature-ui-hud-alarme-vida-baixa.md](backlog/feature-ui-hud-alarme-vida-baixa.md) | HUD: alarme de vida baixa (rodada 1) |
| [backlog/feature-ui-hud-menu-de-pausa-unico.md](backlog/feature-ui-hud-menu-de-pausa-unico.md) | HUD: topo limpo e botão único de pausa (rodada 2A) |
| [backlog/feature-ui-hud-minimapa-e-arco-de-skills.md](backlog/feature-ui-hud-minimapa-e-arco-de-skills.md) | HUD: minimapa compacto e arco de skills (rodada 2B) |

Relacionados: [decisions](../decisions/README.md), [architecture](../architecture/README.md), [testing](../testing/README.md).
