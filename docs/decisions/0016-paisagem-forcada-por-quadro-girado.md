# 0016 — Paisagem forçada por quadro girado

**Mestre:** [decisions](README.md)
**Status:** Aprovada
**Proposta por:** Claude, 2026-12-24
**Aprovada por:** responsável, 2026-12-24
**Specs afetadas:** [paisagem forçada](../specs/backlog/feature-controles-paisagem-forcada.md)

## Contexto
O responsável quer o jogo sempre em paisagem no celular, sem pedir para virar o aparelho. O ADR [0007](0007-csp-vercel.md) e o `vercel.json` proíbem qualquer enquadramento.

## Opções
| Opção | Prós | Contras |
|---|---|---|
| A. Iframe da própria origem, girado | Toque, medidas e media queries corretos sem adaptação | Permite enquadrar pela própria origem |
| B. Girar a página por CSS | Não muda a segurança | Toque, medidas e media queries corrigidos à mão |

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Em iframe girado 90°, o toque chega nas coordenadas internas e o conteúdo se vê como paisagem | Teste Playwright, Chromium emulando iPhone 13 | 2026-12-24 |
| O `vercel.json` envia `frame-ancestors 'none'` e `X-Frame-Options: DENY` | `vercel.json` | 2026-12-24 |

## Suposições (não verificadas)
- Que o Safari no iPhone mapeia o toque igual ao Chromium: exige aparelho real.

## Recomendação
Opção A: menos código frágil.

## Decisão
Opção A. `frame-ancestors 'self'` e `X-Frame-Options: SAMEORIGIN`; outros sites seguem bloqueados.

## Consequências
- Altera `vercel.json` e `docs/engineering/security.md`; o restante do ADR 0007 não muda.
