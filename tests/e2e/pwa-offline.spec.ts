/** Precache do PWA no build de produção: depois da primeira visita o servidor é desligado. */
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { build, preview, type PreviewServer } from 'vite';
import { openMainMenu, titleMenu } from './helpers/menu';

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
const launchOptions =
  !existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM) ? { executablePath: SYSTEM_CHROMIUM } : {};

const PORT = 4183;
let outDir: string;
let server: PreviewServer | undefined;

test.use({ launchOptions, baseURL: `http://localhost:${PORT}` });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  outDir = mkdtempSync(path.join(tmpdir(), 'bloodmage-pwa-'));
  await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
});

test.afterAll(() => rmSync(outDir, { recursive: true, force: true }));

test.beforeEach(async () => {
  server = await preview({
    logLevel: 'error',
    build: { outDir },
    preview: { port: PORT, strictPort: true, host: 'localhost' },
  });
});

test.afterEach(async () => {
  await stopServer();
});

async function stopServer(): Promise<void> {
  const running = server;
  server = undefined;
  await running?.close();
}

/** Primeira visita com rede, espera o service worker ativo e derruba rede, servidor e cache HTTP. */
async function visitThenGoOffline(context: BrowserContext, page: Page): Promise<void> {
  await page.goto('/');
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state), { timeout: 30_000 })
    .toBe('activated');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await stopServer();
  await context.setOffline(true);
}

test.describe('PWA sem rede', () => {
  test('PC-2 a segunda abertura sem rede chega ao menu', async ({ context, page }) => {
    await visitThenGoOffline(context, page);
    await page.close();

    const second = await context.newPage();
    await openMainMenu(second);
    await expect(titleMenu(second)).toBeVisible();
  });

  test('PC-3 as fontes do jogo carregam sem rede', async ({ context, page }) => {
    await visitThenGoOffline(context, page);
    await page.close();

    const second = await context.newPage();
    await second.goto('/');
    const faces = await second.evaluate(() =>
      Promise.all(
        [...document.fonts].map(async (face) => {
          const family = face.family.replace(/["']/g, '');
          return face.load().then(
            () => ({ family, loaded: true }),
            () => ({ family, loaded: false }),
          );
        }),
      ),
    );
    expect(faces.filter((face) => !face.loaded)).toEqual([]);
    expect(new Set(faces.map((face) => face.family))).toEqual(
      new Set(['Cinzel', 'Press Start 2P', 'UnifrakturMaguntia', 'VT323']),
    );
  });
});
