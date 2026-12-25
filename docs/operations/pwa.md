# PWA

**Mestre:** [operations](README.md)
**Status:** verificado
**Verificado em:** 2026-12-25
**Método:** executado
**Fonte:** `public/`, `public/manifest.webmanifest`, `src/App.tsx`, `src/components/ui/PWAInstallBanner.tsx`

Estado do PWA hoje. Service worker, atualização e precache conferidos com build e Chromium em 2026-12-25; ícones, banner e hook, por leitura estática.

## Plugin e Service Worker
| Item | Valor (fonte) |
|---|---|
| Plugin | `VitePWA` de `vite-plugin-pwa ^1.3.0` (`vite.config.ts`, `package.json`) |
| `registerType` / `strategies` | `prompt` / `generateSW` |
| `includeAssets` | `favicon.png`, `apple-touch-icon.png`, `icon-*.png`, `robots.txt`, `fonts/*.woff2`, `audio_samples/*.mp3` |
| Workbox `globPatterns` | `**/*.{js,css,html,woff2,png,svg}` (mp3 só entra via `includeAssets`) |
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
**O precache não funciona hoje** (verificado em 2026-12-25: nenhum arquivo em cache). As fontes entram duas vezes no `sw.js`, com revisões diferentes (`includeAssets` e `globPatterns`), e o Workbox aborta com `add-to-cache-list-conflicting-entries`. O service worker instala, mas tudo vem da rede: o app não abre offline, e recarregar ou reabrir já traz a versão publicada, mesmo sem confirmar.

Pela configuração, o precache cobriria JS, CSS, HTML, fontes, PNG e SVG do build. Não verificado: se o áudio de `audio_samples/` e os sprites de `public/assets/` ficam em cache offline, e como o jogo se comporta sem rede. `/api/log` falha em silêncio offline (o logger reenfileira, ver [telemetria e logs](telemetry-and-logging.md)).

## Onde fica no código
`vite.config.ts` (`VitePWA`), `public/manifest.webmanifest`, `index.html`, `src/App.tsx`, `src/components/LandscapeHost.tsx`, `src/virtual-pwa-register.d.ts`, `src/hooks/usePWA.ts`, `src/components/ui/PWAInstallBanner.tsx`.

Relacionados: [telemetria e logs](telemetry-and-logging.md), [persistência](../architecture/persistence.md), [build e deploy](build-and-deploy.md).
