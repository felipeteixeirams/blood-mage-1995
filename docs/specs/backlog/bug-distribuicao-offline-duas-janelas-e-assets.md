# Offline: duas janelas, textura de pedra e fontes

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** B
**Depende de:** precache do PWA corrigido (DIS-02)
**Prioridade:** P2
**Esforço:** —

## Contexto
Confirmar a atualização numa janela apaga o cache e a outra, em partida, cai em "ERRO CRÍTICO" ao carregar uma janela do jogo. Uma textura `.jpg` de pedra fica fora do precache e as fontes, de nome fixo, não se atualizam.

## Objetivo
A partida em andamento não depende de baixar nada, e os arquivos do jogo ficam corretos offline.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: corrigir.

## Fatos técnicos verificados
Reproduzido pela execução em Chromium (relato de 2026-12-25); não reproduzido nesta spec. Reproduzir antes de corrigir.

## Escopo
1. Ao iniciar uma partida, carregar todos os módulos carregados sob demanda usados nela (janelas e pausa).
2. Incluir `jpg` e `gif` (retrato animado) no `globPatterns`.
3. Tirar `woff2` de `dontCacheBustURLsMatching` para os arquivos de `fonts/`, mantendo o padrão para os assets com hash.

## Fora de escopo
Manifest, `runtimeCaching`, telemetria e redesenho da tela de erro.

## Arquivos e contratos
`src/App.tsx`, `vite.config.ts`, testes e `docs/operations/pwa.md`.

## Critérios de aceite
- **OF-1** Quando uma partida começa, o App deve carregar os módulos das janelas usadas nela.
- **OF-2** Enquanto a partida está em andamento e o cache foi apagado, o App deve abrir as janelas sem erro.
- **OF-3** O `sw.js` deve listar as texturas `.jpg` e o retrato `.gif` do jogo.
- **OF-4** Quando uma fonte muda, o `sw.js` deve registrar revisão nova para ela.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| OF-1, OF-2 | Playwright offline |
| OF-3, OF-4 | checagem do `sw.js` |
