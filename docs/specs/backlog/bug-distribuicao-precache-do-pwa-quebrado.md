# Precache do PWA quebrado

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P1
**Esforço:** —

## Contexto
As fontes entram duas vezes no `sw.js` e o cache fica vazio (relato da execução ao implementar a atualização com confirmação): reabrir o app traz a versão nova sem confirmação e não há offline.

## Objetivo
O service worker guarda o jogo, para a confirmação de versão valer e o app abrir sem internet.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: corrigir, aceitando o offline e o download de cerca de 14 MB por aparelho.

## Fatos técnicos verificados
Relato da execução em 2026-12-25; não reproduzido nesta spec. Reproduzir inspecionando o `sw.js` do build antes de corrigir.

## Escopo
1. Tirar `fonts/*.woff2` de `includeAssets` em `vite.config.ts` (o `globPatterns` já inclui woff2).
2. Atualizar `docs/operations/pwa.md`.

## Fora de escopo
Manifest publicado diferente do de `public/` (spec em definição), `runtimeCaching` e tamanho dos assets.

## Arquivos e contratos
`vite.config.ts`, teste e `docs/operations/pwa.md`.

## Critérios de aceite
- **PC-1** Quando o build roda, o `sw.js` deve listar cada arquivo uma única vez.
- **PC-2** Quando o app é aberto pela segunda vez sem rede, o service worker deve carregar o jogo até o menu.
- **PC-3** As fontes devem continuar disponíveis sem rede.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PC-1 | checagem do `sw.js` gerado |
| PC-2, PC-3 | `vite preview` com Playwright offline |
| App instalado | playtest humano |
