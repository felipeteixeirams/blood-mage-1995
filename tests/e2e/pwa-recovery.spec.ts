/** Recuperação da abertura (DIS-03): versões quebradas de verdade, servidas com os cabeçalhos do `vercel.json`. */
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, devices, expect, test, type BrowserContext, type Frame, type Page } from '@playwright/test';
import { build, preview, type PreviewServer } from 'vite';
import { startScreen } from './helpers/menu';

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
const launchOptions =
  !existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM) ? { executablePath: SYSTEM_CHROMIUM } : {};

const PORT = 4184;
const MOUNT_LIMIT_MS = 15_000;
const ENTRY = '**/assets/index-*.js';

/** Trecho somado ao código: muda o nome do bundle e o `sw.js`, como numa publicação. */
const MAIN = { file: 'src/main.tsx', after: "import './index.css';" };
const VERSIONS = {
  boa: { ...MAIN, code: `document.documentElement.dataset.version = 'boa';` },
  corrigida: { ...MAIN, code: `document.documentElement.dataset.version = 'corrigida';` },
  /** Lança antes do `createRoot`. */
  quebrada: { ...MAIN, code: `throw new Error('versão quebrada');` },
  /** A hospedeira monta; o jogo lança ao renderizar. */
  quebradaNoJogo: {
    file: 'src/App.tsx',
    after: 'export default function App() {',
    code: `throw new Error('jogo quebrado');`,
  },
};
type Version = keyof typeof VERSIONS;

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const headers = Object.fromEntries(vercel.headers[0].headers.map(({ key, value }) => [key, value]));

let root: string;
let served: string;
let server: PreviewServer | undefined;

test.use({ launchOptions, baseURL: `http://localhost:${PORT}` });

test.beforeAll(async () => {
  test.setTimeout(300_000);
  root = mkdtempSync(path.join(tmpdir(), 'bloodmage-recovery-'));
  served = path.join(root, 'served');
  for (const [version, { file, after, code }] of Object.entries(VERSIONS)) {
    await build({
      logLevel: 'error',
      build: { outDir: path.join(root, version), emptyOutDir: true },
      plugins: [
        {
          name: 'bloodmage-test-version',
          enforce: 'pre',
          transform(source, id) {
            if (!id.endsWith(file)) return undefined;
            if (!source.includes(after)) throw new Error(`Trecho não encontrado em ${file}`);
            return source.replace(after, `${after}\n${code}`);
          },
        },
      ],
    });
  }
});

test.afterAll(() => rmSync(root, { recursive: true, force: true }));

test.afterEach(async () => {
  const running = server;
  server = undefined;
  await running?.close();
});

/** Os arquivos da versão anterior deixam de existir no servidor. */
function publish(version: Version): void {
  rmSync(served, { recursive: true, force: true });
  cpSync(path.join(root, version), served, { recursive: true });
}

async function serve(version: Version): Promise<void> {
  publish(version);
  server = await preview({
    logLevel: 'error',
    build: { outDir: served },
    preview: { port: PORT, strictPort: true, host: 'localhost', headers },
  });
}

type Root = Page | Frame;
const message = (target: Root) => target.getByText('Não foi possível abrir o jogo');
const updateButton = (target: Root) => target.getByRole('button', { name: 'Atualizar', exact: true });
const mountedVersion = (page: Page) => page.evaluate(() => document.documentElement.dataset.version);
const gameFrame = (page: Page): Frame => page.frames()[1];

async function expectRecovery(target: Root): Promise<void> {
  await expect(message(target)).toBeVisible({ timeout: 10_000 });
  await expect(updateButton(target)).toBeEnabled();
}

/** Baixa a versão publicada e espera ela ficar em espera. */
async function downloadPublished(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update();
  });
  const isWaiting = () =>
    page.evaluate(async () => {
      const { installing, waiting } = await navigator.serviceWorker.ready;
      return !installing && Boolean(waiting);
    });
  await expect.poll(isWaiting, { timeout: 30_000 }).toBe(true);
}

/** Instala a versão boa e depois a quebrada, que assume quando todas as janelas fecham. */
async function openInstalledBroken(context: BrowserContext, broken: Version): Promise<Page> {
  await serve('boa');
  const first = await context.newPage();
  await first.goto('/');
  await expect
    .poll(() => first.evaluate(async () => (await navigator.serviceWorker.ready).active?.state), { timeout: 30_000 })
    .toBe('activated');
  // Na primeira visita a página não é controlada, e a versão nova ativaria sem esperar.
  await first.reload();
  publish(broken);
  await downloadPublished(first);
  await first.close();
  const page = await context.newPage();
  await page.goto('/');
  return page;
}

test.describe('Recuperação da abertura', () => {
  test('RC-1 erro antes de montar oferece Atualizar, sob a CSP do vercel.json e sem recarregar sozinho', async ({
    page,
  }) => {
    await serve('quebrada');
    let loads = 0;
    page.on('load', () => loads++);
    const response = await page.goto('/');
    expect(response?.headers()['content-security-policy']).toBe(headers['Content-Security-Policy']);
    await expectRecovery(page);
    await page.waitForTimeout(2_000);
    expect(loads).toBe(1);
  });

  for (const [name, url] of [
    ['bundle', ENTRY],
    ['chunk importado por ele', '**/assets/vendor-*.js'],
  ]) {
    test(`RC-1 ${name} que não carrega oferece Atualizar`, async ({ page }) => {
      await serve('boa');
      await page.route(url, (route) => route.fulfill({ status: 404, body: '' }));
      await page.goto('/');
      await expectRecovery(page);
    });
  }

  test('RC-1 erro ao renderizar o app oferece Atualizar', async ({ page }) => {
    await serve('quebradaNoJogo');
    await page.goto('/');
    await expectRecovery(page);
  });

  test('RC-2 app que não monta oferece Atualizar aos 15 segundos', async ({ page }) => {
    await serve('boa');
    await page.clock.install({ time: 0 });
    await page.route(ENTRY, () => {});
    await page.goto('/', { waitUntil: 'commit' });
    await expect(page.locator('#root')).toBeAttached();
    await page.clock.fastForward(MOUNT_LIMIT_MS - 5_000);
    await expect(message(page)).toHaveCount(0);
    await page.clock.fastForward(5_000);
    await expectRecovery(page);
  });

  test('RC-2 RC-4 aparelho lento: o app que monta depois dos 15 segundos tira o aviso e abre', async ({ page }) => {
    await serve('boa');
    let release = (): void => undefined;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(ENTRY, async (route) => {
      await slow;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await expect(message(page)).toBeVisible({ timeout: MOUNT_LIMIT_MS + 5_000 });
    release();
    await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
    await expect(message(page)).toHaveCount(0);
  });

  test('RC-4 app que monta durante o Atualizar segue aberto, sem recarregar', async ({ page }) => {
    await serve('boa');
    await page.addInitScript(() => {
      // Procura de versão que só termina quando o teste manda.
      navigator.serviceWorker.getRegistration = () =>
        new Promise((resolve) => window.addEventListener('test-checked', () => resolve(undefined)));
    });
    let release = (): void => undefined;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(ENTRY, async (route) => {
      await slow;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    await updateButton(page).click({ timeout: MOUNT_LIMIT_MS + 5_000 });
    release();
    await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
    let reloads = 0;
    page.on('framenavigated', () => reloads++);
    await page.evaluate(() => void window.dispatchEvent(new Event('test-checked')));
    await page.waitForTimeout(1_000);
    expect(reloads).toBe(0);
  });

  test('RC-3 Atualizar baixa a versão corrigida, ativa e recarrega nela', async ({ context }) => {
    const page = await openInstalledBroken(context, 'quebrada');
    await expectRecovery(page);
    publish('corrigida');
    await updateButton(page).click();
    await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
    expect(await mountedVersion(page)).toBe('corrigida');
    await expect(message(page)).toHaveCount(0);
  });

  test('RC-3 versão já em espera: recarregar não resolve, Atualizar sim', async ({ context }) => {
    const page = await openInstalledBroken(context, 'quebrada');
    publish('corrigida');
    await downloadPublished(page);
    await page.reload();
    await expectRecovery(page);
    await updateButton(page).click();
    await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
    expect(await mountedVersion(page)).toBe('corrigida');
  });

  for (const offline of [false, true]) {
    test(`RC-3 ${offline ? 'sem rede' : 'sem versão nova'}, Atualizar recarrega uma vez e o aviso volta`, async ({
      context,
    }) => {
      const page = await openInstalledBroken(context, 'quebrada');
      await expectRecovery(page);
      await context.setOffline(offline);
      let loads = 0;
      page.on('load', () => loads++);
      await updateButton(page).click();
      await expect.poll(() => loads, { timeout: 15_000 }).toBe(1);
      await expectRecovery(page);
      await page.waitForTimeout(2_000);
      expect(loads).toBe(1);
    });
  }

  test('RC-4 app que monta não mostra a recuperação, nem depois dos 15 segundos', async ({ page }) => {
    await serve('boa');
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector('[data-boot-recovery]')) sessionStorage.setItem('recovery', 'shown');
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/');
    await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(MOUNT_LIMIT_MS + 1_000);
    expect(await page.evaluate(() => sessionStorage.getItem('recovery'))).toBeNull();
    // Já em uso, um erro qualquer não traz a tela de volta.
    await page.evaluate(() => void setTimeout(() => { throw new Error('erro em uso'); }));
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => sessionStorage.getItem('recovery'))).toBeNull();
  });
});

test.describe('Recuperação na hospedeira em paisagem', () => {
  const { defaultBrowserType: _browser, ...portrait } = devices['iPhone 13'];
  test.use(portrait);

  test('RC-1 RC-3 versão que quebra na hospedeira', async ({ context }) => {
    const page = await openInstalledBroken(context, 'quebrada');
    await expectRecovery(page);
    await page.screenshot({ path: test.info().outputPath('hospedeira.png') });
    publish('corrigida');
    await updateButton(page).tap();
    await expect.poll(() => page.frames().length, { timeout: 30_000 }).toBe(2);
    await expect(startScreen(gameFrame(page))).toBeVisible({ timeout: 30_000 });
    expect(await mountedVersion(page)).toBe('corrigida');
  });

  test('RC-1 RC-3 versão que quebra só no quadro: Atualizar recarrega a página inteira', async ({ context }) => {
    const page = await openInstalledBroken(context, 'quebradaNoJogo');
    await expect.poll(() => page.frames().length).toBe(2);
    await expectRecovery(gameFrame(page));
    await expect(message(page)).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('quadro.png') });
    publish('corrigida');
    await updateButton(gameFrame(page)).tap();
    await expect.poll(() => mountedVersion(page).catch(() => undefined), { timeout: 30_000 }).toBe('corrigida');
    await expect.poll(() => page.frames().length).toBe(2);
    await expect(startScreen(gameFrame(page))).toBeVisible({ timeout: 30_000 });
  });
});
