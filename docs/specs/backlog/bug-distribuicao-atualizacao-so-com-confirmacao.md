# Atualização do jogo só com confirmação

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** B
**Depende de:** nenhum
**Prioridade:** P1
**Esforço:** —

## Contexto
A versão nova pode assumir sem confirmação, inclusive durante a partida: `vite.config.ts` usa `registerType: 'prompt'` junto com `skipWaiting` e `clientsClaim`, e há dois registros de service worker.

## Objetivo
A versão nova só entra quando o jogador confirma, no menu principal.

## Decisões de que depende
Nenhuma ADR. Responsável, 2026-12-25: confirmação obrigatória, aviso só no menu principal, um único registro.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| `skipWaiting` e `clientsClaim` ligados | `vite.config.ts:31-32` | 2026-12-25 |
| Registro próprio com `update()` a cada 6 h | `src/main.tsx:54-90` | 2026-12-25 |
| `registerSW` e aviso fixo `z-[130]` | `src/App.tsx:130-148`, `:283-300` | 2026-12-25 |
| Comportamento em execução | não reproduzido | — |

## Escopo
1. Remover `skipWaiting` e `clientsClaim` de `vite.config.ts`.
2. Remover o registro de `main.tsx`; manter o `registerSW` do `App.tsx`, com `onRegisteredSW` chamando `registration.update()` a cada 6 h e, ao voltar ao menu principal, uma vez.
3. Exibir o aviso só com `gameState === 'menu'`, sem splash nem tela de fim de jogo. A atualização pendente é lembrada; "depois" esconde até a próxima abertura do app.
4. "Atualizar agora" ativa o novo service worker e recarrega a página inteira, inclusive a hospedeira em paisagem.
5. Docs: `docs/operations/pwa.md`.

## Fora de escopo
Estratégia offline, manifest, banner de instalação, telemetria e versão exportada (seguem na spec em definição).

## Arquivos e contratos
`vite.config.ts`, `src/main.tsx`, `src/App.tsx`, `src/components/LandscapeHost.tsx` se necessário, testes e `docs/operations/pwa.md`.

## Critérios de aceite
- **AT-1** Quando há versão nova, o service worker deve permanecer em espera até a confirmação do jogador.
- **AT-2** Enquanto a partida está em andamento, o App não deve exibir o aviso de atualização.
- **AT-3** Enquanto o menu principal está aberto e há versão em espera, o App deve exibir o aviso.
- **AT-4** Quando o jogador confirma, o App deve recarregar a página inteira na versão nova.
- **AT-5** O app deve registrar o service worker uma única vez.
- **AT-6** Se o registro falha, então o App deve registrar o erro no `logger` e continuar funcionando.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| AT-2, AT-3, AT-6 | teste do `App` com `registerSW` simulado |
| AT-1, AT-5 | build e inspeção do `sw.js` gerado e do código |
| AT-1, AT-4 no app instalado | playtest humano em duas publicações seguidas |
