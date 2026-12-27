/** PWA no build de produção: abertura com o servidor desligado e partida cujo cache foi apagado. */
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { build, preview, type PreviewServer } from 'vite';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openMainMenu, titleMenu } from './helpers/menu';

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
const launchOptions =
  !existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM) ? { executablePath: SYSTEM_CHROMIUM } : {};

type GameWindow = Window & { useGameStore: typeof useGameStore };

const PORT = 4183;
/** `nova` só muda o conteúdo do bundle: nome e `sw.js` diferentes, como numa publicação. */
const VERSIONS = ['atual', 'nova'] as const;
type Version = (typeof VERSIONS)[number];

let root: string;
let served: string;
let server: PreviewServer | undefined;

test.use({ launchOptions, baseURL: `http://localhost:${PORT}` });

test.beforeAll(async () => {
  test.setTimeout(180_000);
  root = mkdtempSync(path.join(tmpdir(), 'bloodmage-pwa-'));
  served = path.join(root, 'served');
  for (const version of VERSIONS) {
    await build({
      logLevel: 'error',
      build: { outDir: path.join(root, version), emptyOutDir: true },
      plugins: [
        {
          name: 'bloodmage-test-version',
          enforce: 'pre',
          transform(source, id) {
            // Todo componente e o App: as janelas também mudam de nome de arquivo.
            if (!/\/src\/(main|App|components\/\w+)\.tsx$/.test(id)) return undefined;
            return `${source}\ndocument.documentElement.dataset.version = '${version}';`;
          },
        },
      ],
    });
  }
});

test.afterAll(() => rmSync(root, { recursive: true, force: true }));

/** Os arquivos da versão anterior deixam de existir no servidor. */
function publish(version: Version): void {
  rmSync(served, { recursive: true, force: true });
  cpSync(path.join(root, version), served, { recursive: true });
}

test.beforeEach(async () => {
  publish('atual');
  server = await preview({
    logLevel: 'error',
    build: { outDir: served },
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

async function visit(page: Page): Promise<void> {
  await page.goto('/');
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state), { timeout: 30_000 })
    .toBe('activated');
}

/** Derruba rede, servidor e cache HTTP. */
async function goOffline(context: BrowserContext, page: Page): Promise<void> {
  await clearHttpCache(context, page);
  await stopServer();
  await context.setOffline(true);
}

async function clearHttpCache(context: BrowserContext, page: Page): Promise<void> {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
}

/** Primeira visita com rede, espera o service worker ativo e fica sem rede. */
async function visitThenGoOffline(context: BrowserContext, page: Page): Promise<void> {
  await visit(page);
  await goOffline(context, page);
}

/** O jogo e as janelas do menu e da partida. */
const MODULES = [
  'PhaserGame',
  'GameplayHUD',
  'CodexModal',
  'HighScoresModal',
  'AchievementsModal',
  'InventoryModal',
  'TalentsModal',
  'PrestigeModal',
  'SettingsModal',
  'ObservabilityModal',
  'SoundTestModal',
  'LevelUpModal',
  'GameOverModal',
];

const missingModules = (page: Page): Promise<string[]> =>
  page.evaluate((names) => {
    const loaded = performance.getEntriesByType('resource').map((entry) => entry.name);
    return names.filter((name) => !loaded.some((url) => url.includes(`/assets/${name}-`)));
  }, MODULES);

/** Apaga o cache do service worker, como faz a ativação de outra versão. */
async function clearPrecache(page: Page): Promise<void> {
  await page.evaluate(async () => {
    for (const name of await caches.keys()) await caches.delete(name);
  });
}

/** Menu com os módulos já carregados, numa página controlada pelo service worker. */
async function openLoadedMenu(page: Page): Promise<void> {
  await visit(page);
  await openMainMenu(page);
  await expect.poll(() => missingModules(page), { timeout: 30_000 }).toEqual([]);
}

/** Partida Arcade numa página já controlada pelo service worker. */
async function startMatch(page: Page): Promise<void> {
  await visit(page);
  await openMainMenu(page);
  await clickMenu(page, 'ARCADE');
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible({ timeout: 30_000 });
}

/** Abre a pausa e todas as janelas da partida. */
async function openEveryWindow(page: Page): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const pause = page.getByRole('heading', { name: 'JOGO PAUSADO' });
  const opensAndCloses = async (title: string, open: () => Promise<void>) => {
    await expect(pause).toBeVisible();
    await open();
    await expect(page.getByRole('heading', { name: title }), title).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
  };

  await page.keyboard.press('Escape');
  for (const [label, title] of [
    ['INVENTÁRIO', 'INVENTÁRIO & RELÍQUIAS MÍSTICAS'],
    ['TALENTOS', 'ÁRVORE DE TALENTOS'],
    ['PRESTÍGIO', 'SELO DE SANGUE & PRESTÍGIO'],
    ['CONFIG', 'CONFIGURAÇÕES DO JOGO'],
  ]) {
    await opensAndCloses(title, () => page.getByRole('button', { name: label, exact: true }).click());
  }
  await opensAndCloses('PAINEL DE OBSERVABILIDADE', () => page.keyboard.press('o'));
  await opensAndCloses('TESTE DE ÁUDIO', () => page.keyboard.press('m'));

  await page.evaluate(() => {
    const { useGameStore: store } = window as unknown as GameWindow;
    store.getState().setLevelUpData({ level: 2, choices: [] });
  });
  await expect(page.getByRole('heading', { name: 'RITUAL DE EVOLUÇÃO' })).toBeVisible();
  await page.evaluate(() => {
    const { useGameStore: store } = window as unknown as GameWindow;
    store.setState({ levelUpData: null, gameState: 'dead', gameOverStats: store.getState().playerStats });
  });
  await expect(page.getByRole('heading', { name: 'SUA JORNADA TERMINOU' })).toBeVisible();
  await expect(page.getByText('ERRO CRÍTICO')).toHaveCount(0);
  expect(errors).toEqual([]);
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

test.describe('Partida em andamento com o cache apagado', () => {
  test('OF-1 começar a partida carrega a janela que falhou no menu', async ({ page }) => {
    // Sem `visit`: na primeira abertura o service worker não responde pela página, e o bloqueio vale.
    const inventory = '**/assets/InventoryModal-*.js';
    let failures = 0;
    await page.route(inventory, (route) => {
      failures++;
      return route.abort();
    });
    await openMainMenu(page);
    await expect.poll(() => failures).toBeGreaterThan(0);
    await page.unroute(inventory);
    const retried = page.waitForResponse(inventory);
    await clickMenu(page, 'ARCADE');
    expect((await retried).ok()).toBe(true);
  });

  test('OF-2 sem cache e sem rede, a pausa e as janelas abrem', async ({ context, page }) => {
    await startMatch(page);
    await page.waitForLoadState('networkidle');
    await clearPrecache(page);
    await goOffline(context, page);
    await openEveryWindow(page);
  });

  test('OF-2 outra janela confirma a versão nova: a partida segue e as janelas abrem', async ({ context, page }) => {
    test.setTimeout(180_000);
    await visit(page);
    // Na primeira visita a página não é controlada, e a versão nova ativaria sem esperar.
    await startMatch(page);
    await page.waitForLoadState('networkidle');

    publish('nova');
    const other = await context.newPage();
    await openMainMenu(other);
    await other.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await other.getByRole('button', { name: 'Atualizar agora' }).click({ timeout: 30_000 });
    // O Chromium só ativa a versão nova quando a antiga, que serve a partida, fica ociosa.
    await expect
      .poll(() => other.evaluate(() => document.documentElement.dataset.version).catch(() => undefined), {
        timeout: 90_000,
      })
      .toBe('nova');
    await other.close();
    await clearHttpCache(context, page);

    expect(await page.evaluate(() => document.documentElement.dataset.version)).toBe('atual');
    await openEveryWindow(page);
  });
});

test.describe('Menu com o cache apagado', () => {
  test('AG-5 sem cache e sem rede, as janelas do menu abrem e a partida começa', async ({ context, page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await openLoadedMenu(page);
    await clearPrecache(page);
    await goOffline(context, page);

    for (const [name, role, title] of [
      ['TALENTOS', 'heading', 'ÁRVORE DE TALENTOS'],
      ['BESTIÁRIO', 'heading', 'CÓDEX & BESTIÁRIO'],
      ['CONQUISTAS', 'heading', 'CONQUISTAS'],
      ['RECORDES', 'dialog', 'Salão de Recordes do Bloodmage 1995'],
      ['AJUSTES', 'dialog', 'Configurações do Bloodmage 1995'],
    ] as const) {
      await clickMenu(page, name);
      const window = page.getByRole(role, { name: title });
      await expect(window, title).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(window, title).toHaveCount(0);
      const back = titleMenu(page).getByRole('button', { name: 'VOLTAR' });
      if (await back.isVisible()) await clickMenu(page, 'VOLTAR');
    }

    await clickMenu(page, 'ARCADE');
    await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('#phaser-container canvas')).toBeVisible();
    await openEveryWindow(page);
    expect(errors).toEqual([]);
  });
});
