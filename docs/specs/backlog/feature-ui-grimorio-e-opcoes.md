# UI-08: menu "Grimório & Opções" em duas colunas

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** [UI-07](feature-ui-tela-inicial-e-menu-react.md)
**Prioridade:** P2 (sugerida)
**Esforço:** —

## Contexto
Após a UI-07, `src/components/menu/TitleMenu.tsx` é um menu de coluna única.

## Objetivo
Um só menu em tela cheia, com jogar em destaque à esquerda e o resto à direita.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: um só menu em React, duas colunas, Continuar/Campanha/Arcade em destaque, alvos >=48pt, contraste >=4,5:1, áudio dentro, sem Recordes duplicado, fechar por X, nada aceso acima do véu.

## Fatos técnicos verificados
48pt = 48 px CSS (ponto lógico). O vermelho atual `#8F2B2B` sobre `#0E0B10` fica abaixo de 4,5:1 (`TitleScene.ts` `buildMenu`, 2026-12-25).

## Escopo
1. Cabeçalho "GRIMÓRIO & OPÇÕES" (`#E8C25E`) com o X no canto superior direito (48x48); respeitar `safe-area-*`.
2. Grade de 2 colunas em qualquer largura (não há retrato).
3. Esquerda: CONTINUAR, CAMPANHA, ARCADE; altura mínima 56 px, fundo `#8C1F22`, texto `#FFF1D6`, borda `#D4AF37`.
4. Direita: os outros sete itens da UI-07, na mesma ordem; altura mínima 48 px, fundo `#17131A`, texto `#E8E2D4`; só esta coluna rola.
5. Foco (teclado, gamepad e hover): contorno de 2 px `#F0D8A8`.
6. Ordem no DOM, entradas e foco inicial: iguais aos da UI-07.
7. Docs: `docs/ui/modals-and-screens.md`.

## Fora de escopo
Novos itens, ícones ou textos; tela inicial; janelas abertas pelo menu.

## Arquivos e contratos
Alterar só `TitleMenu.tsx`, `TitleMenu.test.tsx`, `tests/e2e/menu.spec.ts`, golden e o doc.

## Critérios de aceite
- **GO-1** Enquanto o menu está aberto, o TitleMenu deve cobrir toda a tela com fundo opaco.
- **GO-2** Enquanto o menu está aberto, nenhum elemento do MainMenu fora dele deve ficar visível ou clicável.
- **GO-3** O TitleMenu deve exibir CONTINUAR, CAMPANHA e ARCADE na coluna esquerda.
- **GO-4** O TitleMenu deve exibir Recordes uma única vez.
- **GO-5** Cada botão do TitleMenu deve medir pelo menos 48x48 px.
- **GO-6** Cada texto do TitleMenu deve ter contraste de pelo menos 4,5:1 com o fundo.
- **GO-7** Enquanto a tela mede 568x320 ou mais, o TitleMenu deve exibir sem rolagem os três botões de jogar e o X.
- **GO-8** Quando o X é acionado, o TitleMenu deve voltar à tela inicial.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| GO-1 a GO-5, GO-7, GO-8 | `menu.spec.ts` em 568x320, 844x390, 1280x720: `boundingBox` e `elementFromPoint` |
| GO-6 | `menu.spec.ts`: razão WCAG calculada das cores computadas de cada botão e do título |
| Aparência e toque | **não validado: precisa de playtest humano** |
