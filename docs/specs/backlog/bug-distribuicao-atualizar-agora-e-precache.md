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
1. Ao acionar, o botão mostra "Atualizando..." e fica desabilitado, assim como "Depois"; sem ativação em 30 s, volta ao normal.
2. A recarga só acontece se o jogador ainda estiver no menu; senão, na próxima volta ao menu.
3. Carregar, ainda no menu, os módulos abertos a partir dele e os da primeira partida.
4. Apagar de `public/assets/ui/`: `rock-tile.jpg`, `stone-tile.jpg`, `altar`, `gargoyle-top`, `gargoyle-bottom`, `rune-arch`, `title-logo`, `torch`, `ui-corner` e `ui-plaque` (PNG), depois de confirmar um a um (`git grep`, inclusive `assetManifest.json` e caminhos em string) que nada os usa. Arquivo em uso não se apaga: relatar.

## Fora de escopo
Estratégia offline e recuperação de versão quebrada.

## Arquivos e contratos
`src/App.tsx`, `public/assets/ui/`, testes e `docs/operations/pwa.md`.

## Critérios de aceite
- **AG-1** Quando o jogador aciona "Atualizar agora", o App deve exibir "Atualizando..." e desabilitar o botão.
- **AG-7** Enquanto exibe "Atualizando...", o App deve desabilitar o botão "Depois".
- **AG-2** Se a ativação não ocorre em 30 segundos, então o App deve reabilitar o botão.
- **AG-3** Enquanto há partida em andamento, o App não deve recarregar a página.
- **AG-4** Quando o jogador volta ao menu com a ativação concluída, o App deve recarregar.
- **AG-5** Enquanto o cache antigo foi apagado, o App deve abrir as janelas do menu e iniciar a partida sem erro.
- **AG-6** O `sw.js` deve listar cada textura uma única vez.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AG-1 a AG-4, AG-7 | teste do `App` com service worker simulado |
| AG-5 | Playwright offline |
| AG-6 | checagem do `sw.js` |
