/** Jogo sempre em paisagem (TEC-30, ADR 0016): quadro girado em aparelho de toque. */
import { devices, expect, test, type Frame, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { ensureMenuOpen } from './helpers/menu';
import type { GameScene } from '../../src/game/scenes/GameScene';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
  sameDocument?: boolean;
  sameScene?: GameScene | null;
};

const { defaultBrowserType: _portraitBrowser, ...portrait } = devices['iPhone 13'];
const { defaultBrowserType: _landscapeBrowser, ...landscape } = devices['iPhone 13 landscape'];
const ROTATE_TEXT = /rotacione|vire o|gire o|modo retrato|modo paisagem/i;

async function openGame(page: Page): Promise<Frame> {
  await page.goto('/');
  const handle = await page.locator('iframe').elementHandle();
  const frame = (await handle!.contentFrame())!;
  await expect(frame.getByText('BLOODMAGE 1995')).toBeVisible({ timeout: 30_000 });
  return frame;
}

/** O quadro cobre a área visível e o jogo se mede em paisagem. */
async function expectFillsScreen(page: Page, frame: Frame, rotated: boolean): Promise<void> {
  const screen = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  await expect
    .poll(() => frame.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight })))
    .toEqual(rotated ? { width: screen.height, height: screen.width } : screen);
  const box = (await page.locator('iframe').boundingBox())!;
  expect(box.x).toBeCloseTo(0, 0);
  expect(box.y).toBeCloseTo(0, 0);
  expect(box.width).toBeCloseTo(screen.width, 0);
  expect(box.height).toBeCloseTo(screen.height, 0);
  const transform = await page.locator('iframe').evaluate((element) => getComputedStyle(element).transform);
  if (rotated) expect(transform).toMatch(/^matrix\(0, 1, -1, 0, /);
  else expect(transform).toBe('none');
}

test.describe('iPhone 13 em retrato', () => {
  test.use(portrait);

  test('PF-1 PF-5 jogo girado ocupa a tela, sem pedir para virar', async ({ page }) => {
    const frame = await openGame(page);
    await expectFillsScreen(page, frame, true);
    await expect(frame.getByText(ROTATE_TEXT)).toHaveCount(0);
    await expect(page.getByText(ROTATE_TEXT)).toHaveCount(0);
    // A hospedeira não inicia o jogo; o quadro recebe o foco.
    expect(await page.evaluate(() => 'useGameStore' in window)).toBe(false);
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
    await page.screenshot({ path: test.info().outputPath('retrato.png') });
  });

  test('PF-2 girar o aparelho mantém a partida', async ({ page }) => {
    const frame = await openGame(page);
    await frame.evaluate(() => {
      const store = (window as unknown as GameWindow).useGameStore.getState();
      store.setGameMode('arcade');
      store.setGameState('playing');
    });
    await frame.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
      timeout: 60_000,
    });
    await frame.evaluate(() => {
      const game = window as unknown as GameWindow;
      game.sameDocument = true;
      game.sameScene = game.gameScene;
    });

    const { width, height } = page.viewportSize()!;
    for (const rotated of [false, true]) {
      await page.setViewportSize(rotated ? { width, height } : { width: height, height: width });
      await expectFillsScreen(page, frame, rotated);
      expect(
        await frame.evaluate(() => {
          const game = window as unknown as GameWindow;
          return {
            sameDocument: game.sameDocument,
            sameScene: Boolean(game.gameScene?.player) && game.sameScene === game.gameScene,
            gameState: game.useGameStore.getState().gameState,
          };
        }),
      ).toEqual({ sameDocument: true, sameScene: true, gameState: 'playing' });
      await page.screenshot({ path: test.info().outputPath(`partida-${rotated ? 'retrato' : 'paisagem'}.png`) });
    }
  });

  test('PF-3 o toque aciona o elemento desenhado sob o dedo', async ({ page }) => {
    const frame = await openGame(page);
    const isMuted = () => frame.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().isMuted);
    const before = await isMuted();
    await ensureMenuOpen(frame);
    const inner = await frame.getByRole('button', { name: 'Alternar Áudio' }).evaluate((element) => {
      element.scrollIntoView();
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    });
    // Giro de 90 graus horário: o x interno desce a tela, o y interno vai para a esquerda.
    const screenWidth = await page.evaluate(() => window.innerWidth);
    await page.touchscreen.tap(screenWidth - inner.y, inner.x);
    await expect.poll(isMuted).toBe(!before);
  });
});

test.describe('iPhone 13 em paisagem', () => {
  test.use(landscape);

  test('PF-1 PF-5 jogo sem rotação ocupa a tela, sem pedir para virar', async ({ page }) => {
    const frame = await openGame(page);
    await expectFillsScreen(page, frame, false);
    await expect(frame.getByText(ROTATE_TEXT)).toHaveCount(0);
  });
});

test.describe('desktop', () => {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 600, height: 900 },
  ]) {
    test(`PF-4 PF-5 abre sem iframe (${viewport.width}x${viewport.height})`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      await expect(page.getByText('BLOODMAGE 1995')).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('iframe')).toHaveCount(0);
      await expect(page.getByText(ROTATE_TEXT)).toHaveCount(0);
    });
  }
});
