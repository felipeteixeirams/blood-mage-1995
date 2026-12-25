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
Reproduzidos em Chromium em 2026-12-25, sem correção:
- **Outra janela em partida:** quando uma janela confirma a versão nova, o cache antigo é apagado. A janela que ficou na versão antiga cai em "ERRO CRÍTICO" e perde a partida ao abrir uma tela ainda não carregada (ex.: inventário), se o servidor já não tiver o arquivo antigo.
- **Versão que quebra antes de o app montar:** não há aviso, e recarregar mantém a versão quebrada mesmo com a correção publicada. A correção é baixada e fica em espera; só entra depois de fechar todas as janelas e reabrir.

## Onde fica no código
`vite.config.ts` (`VitePWA`), `public/manifest.webmanifest`, `index.html`, `src/App.tsx`, `src/components/LandscapeHost.tsx`, `src/virtual-pwa-register.d.ts`, `src/hooks/usePWA.ts`, `src/components/ui/PWAInstallBanner.tsx`.

Relacionados: [telemetria e logs](telemetry-and-logging.md), [persistência](../architecture/persistence.md), [build e deploy](build-and-deploy.md).
