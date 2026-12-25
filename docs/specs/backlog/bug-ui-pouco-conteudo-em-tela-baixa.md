# UI-06: pouco conteúdo visível em tela baixa

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** nenhum
**Prioridade:** P3
**Esforço:** —

## Contexto
Em 814x414, cabeçalho, margens e rodapé consomem quase toda a altura de Talentos (`src/components/TalentsModal.tsx:87-161`), Prestígio (`src/components/ui/ModalBase.tsx:46-106`), Teste de Áudio (`src/components/SoundTestModal.tsx:159-224` e rodapé final) e Observabilidade (`src/components/ObservabilityModal.tsx`, faixa de métricas, abas, filtro e rodapé). Medido: área rolável de 263 px no Prestígio, 195 px no Áudio e 24 px na lista de logs; em Talentos só a primeira linha de cartões aparece.

## Objetivo
Em tela com até 500 px de altura, essas janelas compactam a moldura e mostram mais conteúdo, sem remover controles.

## Decisões de que depende
Nenhuma ADR.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Com as classes abaixo: os botões EVOLUIR da 1ª linha terminam em y=219; área rolável de 324 px no Prestígio e 313 px no Áudio; a Observabilidade mostra a primeira entrada de log inteira | protótipo em cópia do projeto (Tailwind 4 instalado), Chromium 814x414 | 2026-12-25 |

## Escopo
Em `src/index.css`, logo após `@import "tailwindcss";`: `@custom-variant short (@media (max-height: 500px));`. Acrescentar (sem remover classes) aos elementos identificados pelas classes atuais. `H` = `short:max-h-[calc(100dvh-16px)]`.

| Arquivo | Elemento (classes atuais) | Acrescentar |
|---|---|---|
| ModalBase | overlay `p-2 sm:p-4` | `short:p-2` |
| ModalBase | quadro `max-h-[92vh]` | `short:p-2 short:gap-2 H` |
| ModalBase | cabeçalho `pb-2.5` / `h2` / subtítulo | `short:pb-1` / `short:text-sm` / `short:hidden` |
| Talentos | overlay / quadro `max-h-[92vh]` | `short:p-2` / `short:p-2 short:gap-2 H` |
| Talentos | cabeçalho `pb-2.5 mb-1` / `h2` / subtítulo | `short:pb-1 short:mb-0` / `short:text-sm` / `short:hidden` |
| Talentos | cristais `p-3 mb-2` / grade `gap-4` | `short:p-1 short:mb-0` / `short:gap-2` |
| Talentos | cartão `p-4` / título `mb-2` / descrição `mb-3` | `short:p-2` / `short:mb-1` / `short:mb-1` |
| Talentos | bloco `space-y-2 pt-2` / botão `py-2 px-3` | `short:space-y-1 short:pt-1` / `short:py-1.5` |
| Áudio | overlay / quadro `max-h-[90vh]` | `short:p-2` / `H` |
| Áudio | cabeçalho `px-5 py-3.5` / `h2` / subtítulo | `short:py-1` / `short:text-sm` / `short:hidden` |
| Áudio | barra de abas `px-4 pt-2` / as duas abas `py-2` | `short:pt-1` / `short:py-1` |
| Áudio | corpo `p-4 sm:p-6 space-y-6` / rodapé `px-5 py-3` | `short:p-2 short:space-y-2` / `short:hidden` |
| Observabilidade | overlay / quadro `max-h-[92vh]` | `short:p-2` / `short:p-2 short:overflow-y-auto H` |
| Observabilidade | cabeçalho `pb-3 mb-4` / `h2` / sessão `text-xs` | `short:pb-1 short:mb-1` / `short:text-sm` / `short:hidden` |
| Observabilidade | faixa `gap-2.5 mb-4` / cada um dos 5 cartões `p-2.5` | `short:gap-1 short:mb-1` / `short:p-1` |
| Observabilidade | abas `pb-2 mb-3` / filtro `mb-3` / rodapé `pt-3 mt-3` | `short:pb-1 short:mb-1` / `short:mb-1` / `short:hidden` |
| Observabilidade | invólucro da aba logs `flex-1 flex flex-col min-h-0` | `short:flex-none` |
| Observabilidade | os 3 contêineres `flex-1 overflow-y-auto bg-slate-950` | `short:flex-none short:overflow-visible` |

Rodapés ocultos: o X do cabeçalho continua fechando as janelas.

## Fora de escopo
Telas com mais de 500 px de altura, textos, cores, Inventário e Ajustes. `ModalBase` também afeta Conquistas, Códex, Prestígio e a confirmação de campanha: intencional.

## Arquivos e contratos
`src/index.css`, `src/components/ui/ModalBase.tsx`, `src/components/TalentsModal.tsx`, `src/components/SoundTestModal.tsx`, `src/components/ObservabilityModal.tsx`, `tests/e2e/` (novo `short-screen-modals.spec.ts`), `docs/ui/modals-and-screens.md`.

## Critérios de aceite
Todos em 814x414.
- **TB-1** Quando a Árvore de Talentos abre, o TalentsModal deve exibir inteiros os botões dos dois primeiros talentos.
- **TB-2** Quando o Prestígio abre, o ModalBase deve oferecer área rolável de pelo menos 300 px de altura.
- **TB-3** Quando o Teste de Áudio abre, o SoundTestModal deve oferecer área rolável de pelo menos 280 px de altura.
- **TB-4** Quando a Observabilidade abre com uma entrada de log sem rolar, o ObservabilityModal deve exibir o início dessa entrada dentro da janela.
- **TB-5** Enquanto a altura é maior que 500 px, as quatro janelas devem manter o leiaute atual.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| TB-1 a TB-4 | Playwright, 814x414, `?frame=0` |
| TB-5 | comparar capturas em 1280x720 antes e depois |
| Legibilidade no aparelho | não validado sem playtest humano |
