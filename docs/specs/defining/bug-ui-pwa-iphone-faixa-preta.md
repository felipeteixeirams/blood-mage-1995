# TEC-32: faixa preta embaixo no PWA do iPhone

**Mestre:** [specs](README.md)
**Estágio:** defining (FP-3 reprovado; correção revertida)
**Aprovação do responsável:** aprovada por responsável em 2026-12-25
**Classe:** A
**Depende de:** ADR 0016
**Prioridade:** P2
**Esforço:** —

## Contexto
No app instalado no iPhone, em pé, sobra uma faixa preta de cerca de 82 pt embaixo (teste do responsável, 2026-12-24). Surgiu com a hospedeira em paisagem (commit `32f8c82`, `src/components/LandscapeHost.tsx`). O tamanho vem de `.landscape-host` em `src/index.css` (regra `.landscape-host`: `height: 100dvh` e `--host-height: 100dvh - safe-area-top - safe-area-bottom`). `index.html:9-11` usa `viewport-fit=cover` e `black-translucent`.

**Causa provável (hipótese, não reproduzida):** no iOS em modo standalone, `100dvh` já vem sem o recuo superior; o CSS o desconta de novo. A faixa fica igual a topo + base (48 + 34 = 82 pt num iPhone 414x896).

## Objetivo
No app instalado, a área do jogo vai até o recuo inferior do aparelho.

## Decisões de que depende
[ADR 0016](../../decisions/0016-paisagem-forcada-por-quadro-girado.md), aprovada. As áreas seguras continuam descontadas.

## Fatos técnicos verificados
| Afirmação | Fonte | Verificado em |
|---|---|---|
| A altura do quadro depende de `100dvh` | `src/index.css`, regras `.landscape-host*` | 2026-12-25 |
| Há relatos de `dvh` menor que a tela em PWA iOS e de `lvh` dar a altura total. Fonte secundária: o bug não foi conferido no WebKit (host bloqueado) | [relato e correção](https://livingsparks10.github.io/ios-pwa-status-bar-gap/), [PR de outro projeto](https://github.com/ulsklyc/yuvomi/pull/2546), via busca web | 2026-12-25 |

## Escopo
Em `src/index.css`, depois da regra `.landscape-host`:

```css
/* iOS instalado: 100dvh vem sem o recuo superior; lvh dá a tela toda. */
@media (display-mode: standalone) {
  .landscape-host {
    height: 100lvh;
    --host-height: calc(100lvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));
  }
}
```

## Fora de escopo
Desenhar o jogo sob a barra de status ou o indicador de início, mudar o `status-bar-style`, o manifest, o giro, o Safari em aba e outras tentativas de correção.

## Arquivos e contratos
`src/index.css`, `src/components/LandscapeHost.test.tsx`, `docs/ui/modals-and-screens.md` (linha do `LandscapeHost`).

## Critérios de aceite
- **FP-1** Enquanto o `display-mode` é `standalone`, o `.landscape-host` deve calcular a altura a partir de `100lvh`.
- **FP-2** Enquanto o jogo roda em aba do navegador, o `.landscape-host` deve continuar usando `100dvh`.
- **FP-3** Enquanto o app instalado está em pé no iPhone, a faixa preta inferior deve ter no máximo a altura do recuo inferior (34 pt nos iPhones com indicador de início).

## Plano de verificação
| Critério | Como verificar |
|---|---|
| FP-1, FP-2 | teste que lê `src/index.css` em `LandscapeHost.test.tsx`; `pnpm run e2e landscape-host` sem regressão |
| FP-3 | **só em aparelho real** (abaixo) |

Validação de FP-3, após o deploy:
1. No iPhone, apagar o ícone, abrir o site no Safari e "Adicionar à Tela de Início"; abrir, fechar e abrir de novo (atualiza o service worker).
2. Com o aparelho em pé e travado em retrato, tirar captura de tela e medir a faixa inferior (pixels ÷ 3, ou ÷ 2 em iPhone XR/11).
3. Repetir deitado; o toque no joystick e nos botões deve acertar o desenho.
4. Conferir no Android instalado que nada mudou.
5. Se a faixa passar do recuo inferior, a hipótese está errada: reverter, registrar modelo, versão do iOS e captura, e devolver a spec a `defining/`. Não tentar outra correção.

## Resultado em aparelho (2026-12-25)
Teste do responsável, relatado pela sessão Manual.

| Item | Valor |
|---|---|
| Aparelho | tela 828x1792 @2x (iPhone XR ou 11); modelo exato não informado |
| Versão do iOS | não informada |
| Capturas | duas, 15:02 local; não estão no repositório |
| FP-3 | **reprovado**: faixa inferior de 96 px = 48 pt (limite 34 pt; antes cerca de 82 pt) |
| Efeito colateral | o X do menu ficou cortado pela borda da faixa |
| Não testado | deitado, toque, Android; não se sabe se o ícone foi reinstalado |

Pelo passo 5 acima, `044ba13` foi revertido e a spec voltou a `defining/`, sem outra tentativa de correção.

