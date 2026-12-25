# UI-10: Recordes em React

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** [UI-09](bug-ui-testes-de-menu-por-nome-e-gamepad.md), [UI-07](feature-ui-tela-inicial-e-menu-react.md)
**Prioridade:** P3 (sugerida)
**Esforço:** —

## Contexto
`RecordsScene.ts` desenha título, tabela (`buildList` `:183`) e VOLTAR (`buildButtons` `:265`) no canvas; `HighScoresModal.tsx` a hospeda.

## Objetivo
Textos e botão dos Recordes em React; a cena fica com a arte. Mesmo conteúdo de hoje.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: arte na cena, textos, botões e input em React; um commit por tela.

## Fatos técnicos verificados
`loadRecords` (`RecordsScene.ts:40`): usa os scores do registry, senão `loadHighScores()`, senão `DEMO` (`:21`); nome `BRUXO #<posição original+1>` sem `name`; nível `levelReached || wave || 1`; ordena por pontos, máximo 8. Lido em 2026-12-25.

## Escopo
1. Mover essa regra e `DEMO`, sem mudar, para `src/utils/recordEntries.ts` (`buildRecordEntries(scores)`).
2. `RecordsScene`: manter fundo, moldura, cantoneiras, placa, troféus do cabeçalho, brilho e scanline; remover título, cabeçalhos, linhas, brilhos de linha, VOLTAR e o registry.
3. `HighScoresModal`: caixa 16:9 como a dos Ajustes (`width: min(100vw - 16px, (100dvh - 16px) * 16 / 9)`), canvas com `pointer-events: none`, camada React: título "SALÃO DOS RECORDES" centrado em 12% da altura; `<table>` com `#`, `BRUXO`, `NÍVEL`, `PONTOS` (`toLocaleString('pt-BR')`) entre 25% e 80%, rolável; três primeiros destacados (`#F0D8A8`, borda `#7A1420`); VOLTAR centrado embaixo (>=48 px).
4. Gamepad: `useGamepadUINavigation` (A e B). Esc segue pelo `PlayerInputSystem`.
5. Docs: `docs/ui/modals-and-screens.md`, `docs/architecture/persistence.md` (quem lê os recordes).

## Fora de escopo
Remover os dados `DEMO`, novas colunas, i18n.

## Arquivos e contratos
Criar `recordEntries.ts` e `recordEntries.test.ts`, `HighScoresModal.test.tsx`. Alterar `RecordsScene.ts`, `HighScoresModal.tsx` (props iguais; `role="dialog"` e `aria-label` mantidos), golden.

## Critérios de aceite
- **RC-1** Quando os Recordes abrem, o HighScoresModal deve listar as entradas de `buildRecordEntries`.
- **RC-2** Se não há recorde, então o HighScoresModal deve exibir o mesmo conteúdo que a cena exibia.
- **RC-3** Quando VOLTAR ou B é acionado, o HighScoresModal deve fechar.
- **RC-4** Enquanto a tela mede 568x320 ou mais, o HighScoresModal deve exibir VOLTAR sem rolagem.
- **RC-5** A RecordsScene não deve chamar `add.text` nem `setInteractive`.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| RC-1, RC-2 | `recordEntries.test.ts` |
| RC-1, RC-3 | `HighScoresModal.test.tsx` (Phaser simulado) |
| RC-4 | e2e em 568x320 |
| RC-5 | `grep`; `pnpm run verify` |
