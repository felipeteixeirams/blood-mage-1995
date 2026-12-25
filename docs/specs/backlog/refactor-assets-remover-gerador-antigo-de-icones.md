# Remover o gerador antigo de ícones

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
`scripts/generate_pwa_icons.cjs` sobrescreve `icon-192.png`, `icon-512.png` e `icon-512-maskable.png` com a arte antiga.

## Objetivo
Nenhum script do repositório sobrescreve o ícone atual com a arte antiga.

## Decisões de que depende
Nenhuma ADR. O responsável aprovou a remoção em 2026-12-25.

## Fatos técnicos verificados
`git grep` em 2026-12-25: referências só em `docs/operations/asset-scripts.md` e no histórico `.esteira/fila-inicial.json`.

## Escopo
Apagar o script e suas menções em `docs/operations/asset-scripts.md`.

## Fora de escopo
`scripts/generate-icons.cjs`, os ícones e `.esteira/`.

## Arquivos e contratos
`scripts/generate_pwa_icons.cjs` e `docs/operations/asset-scripts.md`.

## Critérios de aceite
- **GI-1** O repositório deve deixar de conter `scripts/generate_pwa_icons.cjs`.
- **GI-2** O `asset-scripts.md` deve deixar de citar `generate_pwa_icons.cjs`.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| GI-1 | `ls scripts/` |
| GI-2 | busca no arquivo e `pnpm run docs:check` |
