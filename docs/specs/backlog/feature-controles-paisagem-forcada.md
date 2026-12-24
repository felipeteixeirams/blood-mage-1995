# Jogo sempre em paisagem

**Mestre:** [specs](README.md)
**Estágio:** backlog
**Aprovação do responsável:** aprovada por responsável em 2026-12-24
**Classe:** B
**Depende de:** ADR 0016
**Prioridade:** P2
**Esforço:** —

## Contexto
Em retrato o jogo cobre a tela com `RotateDeviceOverlay` pedindo para virar o aparelho. `tryLockLandscape()` não funciona no iPhone.

## Objetivo
Em celular ou tablet, o jogo aparece sempre em paisagem, ocupando a área visível, sem pedir nada.

## Decisões de que depende
[ADR 0016](../../decisions/0016-paisagem-forcada-por-quadro-girado.md), aprovada.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| Toque e medidas corretos em iframe girado | Playwright, Chromium emulando iPhone 13 | 2026-12-24 |

## Escopo
- Em aparelho com `(pointer: coarse)`, a janela principal vira hospedeira: não inicia o jogo e mostra um iframe da mesma origem com o jogo, fundo preto.
- O iframe existe sempre nesses aparelhos; girar o aparelho só muda o CSS, sem recarregar.
- Em retrato (`innerHeight > innerWidth`): largura = altura visível, altura = largura visível, `rotate(90deg)`. Em paisagem: sem rotação. Usar `dvh`/`dvw` e descontar as `safe-area` na hospedeira.
- iframe com `allow="autoplay; fullscreen; gamepad; screen-wake-lock"` e foco ao carregar.
- `?frame=0` desliga o quadro (usado pelos testes e2e).
- Remover `RotateDeviceOverlay` e textos que mandam virar o aparelho.
- `vercel.json`: `frame-ancestors 'self'` e `X-Frame-Options: SAMEORIGIN`.

## Fora de escopo
Desktop, rearranjo do HUD, manifest (segue `landscape`) e escolher o sentido do giro.

## Arquivos e contratos
`src/main.tsx`, `src/components/LandscapeHost.tsx` (novo), `src/App.tsx`, `src/components/RotateDeviceOverlay.tsx` (remover), `src/components/SplashScreen.tsx`, `src/index.css`, `vercel.json`, `docs/engineering/security.md`, `docs/ui/`, `tests/e2e/`.

## Critérios de aceite
- **PF-1** Enquanto um aparelho de toque está em retrato, o LandscapeHost deve exibir o jogo girado 90 graus ocupando a área visível.
- **PF-2** Quando o aparelho gira, o LandscapeHost deve manter a partida sem recarregar.
- **PF-3** Enquanto o jogo está girado, o toque deve acionar o elemento desenhado sob o dedo.
- **PF-4** Onde o aparelho não é de toque, o jogo deve abrir sem iframe.
- **PF-5** O jogo deve abrir sem nenhuma instrução para virar o aparelho.
- **PF-6** O servidor deve permitir enquadramento apenas pela própria origem.

## Plano de verificação
| Critério | Como verificar |
|---|---|
| PF-1, PF-2, PF-3, PF-5 | Playwright com iPhone 13 retrato e paisagem |
| PF-4 | Playwright desktop |
| PF-6 | leitura do `vercel.json` e preview |
| PF-1 a PF-3 no iPhone e no Android | playtest humano |
