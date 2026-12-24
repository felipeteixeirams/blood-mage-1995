# Quatro fontes corrompidas

**Mestre:** [specs](README.md)
**Estágio:** defining
**Aprovação do responsável:** pendente
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1 (sugerida)
**Esforço:** —

## Contexto
Os `.woff2` de `public/fonts/` têm bytes substituídos por `U+FFFD`. Evidência completa: [VIS-01](discovery-docs-auditoria-experiencia/01-visual-e-ux.md).

## Objetivo
O jogo exibe a tipografia projetada.

## Decisões de que depende
Nenhuma ADR. Decisões do responsável usadas aqui foram aceitas em 2026-12-24 (recomendações da auditoria).

## Fatos técnicos verificados
Os do achado citado (commit `615960f`, 2026-12-24). Reconfirmar com teste que falha antes de corrigir.

## Escopo
Repor a partir de `@fontsource` 5.3.1 (`cinzel`, `vt323`, `press-start-2p`, `unifrakturmaguntia`, subconjunto `latin`), copiando os bytes sem ferramenta de texto; `verify-assets` passa a reprovar binário com mais de 5 ocorrências de `U+FFFD`.

## Fora de escopo
Trocar famílias ou redesenhar telas.

## Arquivos e contratos
`public/fonts/*.woff2`, `scripts/verify-assets.cjs`, `package.json` se o pacote ficar como dependência de desenvolvimento.

## Critérios de aceite
- **FT-1** Quando o jogo carrega, o navegador deve decodificar as quatro fontes sem erro no console.
- **FT-2** Se um binário em `public/` está corrompido, então `verify-assets` deve falhar.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| FT-1 | smoke |
| FT-2 | teste com arquivo corrompido temporário |

Sempre: `pnpm run typecheck && pnpm run test && pnpm run build`.

## Questões em aberto
Só a aprovação do texto pelo responsável.

## Referências
[auditoria](discovery-docs-auditoria-experiencia/README.md), [arquivos de risco](../../engineering/risky-files.md).
