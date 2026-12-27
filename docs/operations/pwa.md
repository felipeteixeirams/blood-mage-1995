# PWA

**Mestre:** [operations](README.md)
**Status:** verificado
**Verificado em:** 2026-12-25
**Método:** executado
**Fonte:** `index.html`, `src/main.tsx`, `vite.config.ts`, `public/`, `public/manifest.webmanifest`, `src/App.tsx`, `src/components/ui/PWAInstallBanner.tsx`

Estado do PWA hoje. Service worker, atualização e precache conferidos com build e Chromium em 2026-12-25; ícones, banner e hook, por leitura estática.

## Plugin e Service Worker
| Item | Valor (fonte) |
|---|---|
| Plugin | `VitePWA` de `vite-plugin-pwa ^1.3.0` (`vite.config.ts`, `package.json`) |
| `registerType` / `strategies` | `prompt` / `generateSW` |
| `includeAssets` | `robots.txt`, `audio_samples/*.mp3` (hoje não há mp3 ali). Só entra o que o `globPatterns` não pega: arquivo nos dois sai duplicado no `sw.js` e, com revisões diferentes, o Workbox aborta o precache inteiro |
| Workbox `globPatterns` | `**/*.{js,css,html,woff2,ttf,png,svg}` (o ttf é a Press Start 2P, a que o `index.css` usa) |
| Limite por arquivo | 5 MB (`maximumFileSizeToCacheInBytes`) |
| `skipWaiting` / `clientsClaim` | não definidos: o SW novo espera a confirmação |
| Opção `manifest` do plugin | não definida em `vite.config.ts`: o plugin gera um manifest mínimo (`name` `@workspace/bloodmage`, sem ícones nem `orientation`) que **substitui** o de `public/` em `dist/` |
| Cache em runtime | nenhuma regra `runtimeCaching`; só precache do build |

## Registro e atualização
Um único registro: `registerSW` de `virtual:pwa-register`, num `useEffect` de `src/App.tsx`. Em aparelho de toque ele roda dentro do quadro (`?frame=0`); a hospedeira não registra nada.

| Etapa | Comportamento |
|---|---|
| Procurar versão nova | ao abrir (navegador), a cada 6 h e uma vez ao voltar da partida para o menu (`registration.update()`) |
| Versão nova baixada | o service worker novo fica em espera; o `sw.js` só chama `skipWaiting()` ao receber a mensagem `SKIP_WAITING` |
| Aviso | só no menu principal (sem splash, partida, pausa, morte ou fim de jogo); a pendência é lembrada até lá |
| "Depois" | esconde o aviso até a próxima abertura do app |
| "Atualizar agora" | ativa o service worker em espera e, quando ele fica `activated`, recarrega a página inteira, inclusive a hospedeira (`reloadWholePage`, em `LandscapeHost.tsx`) |
| Outra janela aberta | não recarrega sozinha: mostra o aviso no menu e "Atualizar agora" só recarrega |
| Falha no registro | `logger.warn('PWA', ...)`; o jogo segue. Falha em `update()` (ex.: sem rede) é `info` |

Regras do navegador, fora do controle do app:
- Fechadas todas as janelas do jogo, a versão em espera assume na abertura seguinte, sem aviso.
- Na primeira visita a página ainda não é controlada pelo service worker (sem `clientsClaim`): uma versão nova nessa sessão ativa sem esperar, mas a página aberta não muda até confirmar ou reabrir.

**Transição do service worker antigo** (`skipWaiting` e `clientsClaim`): quem decide esperar é o `sw.js` novo, então a primeira versão com esta regra já fica em espera; o aviso aparece e confirmar funciona.

Validado em Chromium com builds sucessivos servidos localmente (2026-12-25). Não validado no app instalado em Android e iPhone.

### Mudança só nos cabeçalhos
O service worker entrega o `index.html` com os cabeçalhos da publicação em que ele foi baixado. Por isso o build grava no HTML `<meta name="headers-revision">`, um hash do campo `headers` do `vercel.json` (`vercelHeadersRevision`, em `vite.config.ts`): mudar só um cabeçalho gera revisão nova do `index.html` no `sw.js` e o jogador recebe o aviso. O resto do `vercel.json` não conta.

## Recuperação da abertura
Script embutido no `index.html`, independente do bundle. Mostra "Não foi possível abrir o jogo" e o botão "Atualizar" quando a versão falha antes de montar.

| Etapa | Comportamento |
|---|---|
| Aparece | erro ou promessa rejeitada sem tratamento, script que não carrega ou erro ao renderizar, antes de montar; ou 15 s sem montar |
| App montou | `main.tsx` chama `window.bootRecovery.mounted()`; daí em diante nenhum erro traz a tela |
| Aparelho ou rede lentos | aos 15 s a tela aparece, mas a abertura continua por trás: se o app montar depois, a tela some sozinha |
| "Atualizar" | procura versão nova (até 10 s), espera baixar (até 120 s), ativa a que está em espera (até 10 s) e recarrega; sem versão nova ou sem rede, só recarrega |
| App monta durante o "Atualizar" | não recarrega, salvo se a versão nova já estiver ativando |
| Loop de recarga | não há: só o toque no botão recarrega, uma vez |
| Aparelho de toque | a hospedeira e o quadro têm cada um o seu script; no quadro, "Atualizar" recarrega a página inteira |

**CSP:** o script embutido depende do `'unsafe-inline'` de `script-src` no `vercel.json` ([ADR 0007](../decisions/0007-csp-vercel.md)); se um dia ele sair, o script precisa de hash. Não foi para `public/` porque arquivo `.js` entra no precache sem revisão (`dontCacheBustURLsMatching`): com nome fixo, quem já instalou ficaria com a cópia antiga.

Limites: não cobre erro depois de montar ("ERRO CRÍTICO" segue sem botão) nem um laço infinito na abertura, que trava também esta tela. Versão instalada antes desta mudança não tem o script.

Testes: `tests/e2e/pwa-recovery.spec.ts` (versões quebradas com os cabeçalhos do `vercel.json`) e `src/pwaPrecache.test.ts` (revisão do `index.html` e CSP). Não validado no app instalado em Android e iPhone.

## Manifest
Arquivo estático `public/manifest.webmanifest`, referenciado em `index.html` (`<link rel="manifest">`), junto de `theme-color #0d0709` e metas `apple-mobile-web-app-*`.
- Campos: `display: standalone`, `orientation: landscape`, `start_url` e `scope` `/`, `shortcuts` (Jogar, Recordes `/?view=records`), `share_target` (`POST /share`).
- Não há rota `/share` em `api/` (só existe `api/log.ts`). Suspeito.

## Ícones e screenshots
| Referenciado no manifest | Existe em `public/` |
|---|---|
| `icon-192.png` | sim |
| `icon-512.png` | sim |
| `icon-512-maskable.png` | sim |
| `icon-192-maskable.png` | sim |
| `icon-96.png` | sim |
| `icon-96-trophy.png` (shortcut) | não |
| `screenshot-1.png`, `screenshot-2.png` | não |

Os ícones vêm de `scripts/generate-icons.cjs`. `index.html` usa `favicon.png` e `apple-touch-icon.png`.

## Banner de instalação e hook
- `src/hooks/usePWA.ts` (`beforeinstallprompt`, `appinstalled`, standalone, iOS, online/offline, fullscreen, dispensa por 3 dias) e `src/components/ui/PWAInstallBanner.tsx` existem.
- Nenhum arquivo, fora testes e eles mesmos, importa `usePWA` ou `PWAInstallBanner` (grep): não estão montados e o banner não aparece.

## Offline
O precache guarda 72 arquivos do build, cerca de 14 MB por aparelho: JS, CSS, HTML, fontes, PNG, SVG, `robots.txt` e o manifest. Depois da primeira visita completa, o jogo abre sem rede até o menu e inicia uma partida no modo Arcade.

| Fica fora do precache | Efeito sem rede |
|---|---|
| `rock-tile` e `stone-tile` (`.jpg`) | menu, recordes e ajustes sem a textura de pedra |
| retrato animado do HUD e do inventário (`.gif`) | imagem quebrada |
| `audio_samples/*.wav` | amostras da tela de teste de áudio não tocam |
| `/api/log` | falha em silêncio; o logger reenfileira (ver [telemetria e logs](telemetry-and-logging.md)) |

**Fontes:** woff2 entra sem revisão (`dontCacheBustURLsMatching`). Trocar o conteúdo de uma fonte exige mudar o nome do arquivo; com o mesmo nome, quem já instalou continua com a antiga.

Testes: `src/pwaPrecache.test.ts` (build e `sw.js` sem duplicata) e `tests/e2e/pwa-offline.spec.ts` (menu e fontes com o servidor desligado).

### Limites conhecidos
Reproduzido em Chromium em 2026-12-25, sem correção:
- **Outra janela em partida:** quando uma janela confirma a versão nova, o cache antigo é apagado. A janela que ficou na versão antiga cai em "ERRO CRÍTICO" e perde a partida ao abrir uma tela ainda não carregada (ex.: inventário), se o servidor já não tiver o arquivo antigo.

## Onde fica no código
`vite.config.ts` (`VitePWA`), `public/manifest.webmanifest`, `index.html`, `src/App.tsx`, `src/components/LandscapeHost.tsx`, `src/virtual-pwa-register.d.ts`, `src/hooks/usePWA.ts`, `src/components/ui/PWAInstallBanner.tsx`.

Relacionados: [telemetria e logs](telemetry-and-logging.md), [persistência](../architecture/persistence.md), [build e deploy](build-and-deploy.md).
