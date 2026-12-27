# Atualizar agora: retorno, recarga só no menu e cache

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-27
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
"Atualizar agora" falhou 1 vez em 34 sem retorno; ativação lenta pode recarregar no meio da partida; janela antiga parada no menu ainda pode cair em "ERRO CRÍTICO"; duas texturas entram duas vezes no cache (relato da execução).

## Objetivo
A atualização dá retorno, nunca interrompe a partida e não quebra janelas antigas.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-27: seguir as recomendações.

## Fatos técnicos verificados
Módulos sob demanda em `src/App.tsx:31-43`; o código importa as texturas de `src/assets/ui/` (cenas); há cópia em `public/assets/ui/`. 2026-12-27.

## Escopo
1. Ao acionar, o botão mostra "Atualizando..." e fica desabilitado; sem ativação em 30 s, volta ao normal.\n2. A recarga só acontece se o jogador ainda estiver no menu; senão, na próxima volta ao menu.\n3. Carregar, ainda no menu, os módulos abertos a partir dele e os da primeira partida.\n4. Apagar `public/assets/ui/rock-tile.jpg` e `stone-tile.jpg`, depois de confirmar com `git grep` que nada os usa.

## Fora de escopo
Estratégia offline e recuperação de versão quebrada.

## Arquivos e contratos
`src/App.tsx`, `public/assets/ui/`, testes e `docs/operations/pwa.md`.

## Critérios de aceite
- **AG-1** Quando o jogador aciona "Atualizar agora", o App deve exibir "Atualizando..." e desabilitar o botão.\n- **AG-2** Se a ativação não ocorre em 30 segundos, então o App deve reabilitar o botão.\n- **AG-3** Enquanto há partida em andamento, o App não deve recarregar a página.\n- **AG-4** Quando o jogador volta ao menu com a ativação concluída, o App deve recarregar.\n- **AG-5** Enquanto o cache antigo foi apagado, o App deve abrir as janelas do menu e iniciar a partida sem erro.\n- **AG-6** O `sw.js` deve listar cada textura uma única vez.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AG-1 a AG-4 | teste do `App` com service worker simulado |\n| AG-5 | Playwright offline |\n| AG-6 | checagem do `sw.js` |
