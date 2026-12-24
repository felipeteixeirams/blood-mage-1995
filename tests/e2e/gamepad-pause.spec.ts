/** CMB-04: gamepad move (GP-1), ESC/Start pausam (GP-2) e ESC fecha a janela antes (GP-3). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { GameScene } from '../../src/game/scenes/GameScene';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
  __pad: { axes: number[]; buttons: { pressed: boolean }[] };
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const gameState = (page: Page) =>
  page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().gameState);

async function startGame(page: Page): Promise<void> {
  // Gamepad falso: o Chromium headless não tem nenhum.
  await page.addInitScript(() => {
    const pad = {
      id: 'pad-falso',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    (window as unknown as GameWindow).__pad = pad;
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  await page.goto('/');
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await page.evaluate(() => {
    const store = (window as unknown as GameWindow).useGameStore.getState();
    store.setGameMode('arcade');
    store.setGameState('playing');
  });
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
}

async function tapStart(page: Page): Promise<void> {
  const set = (pressed: boolean) =>
    page.evaluate((value) => ((window as unknown as GameWindow).__pad.buttons[9].pressed = value), pressed);
  await set(true);
  await page.waitForTimeout(300);
  await set(false);
  await page.waitForTimeout(300);
}

test('GP-1 analógico esquerdo move o jogador', async ({ page }) => {
  await startGame(page);
  const position = () =>
    page.evaluate(() => {
      const { x, y } = (window as unknown as GameWindow).gameScene!.player;
      return { x, y };
    });

  // Uma parede pode bloquear um lado: basta uma das quatro direções.
  let moved = 0;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const start = await position();
    await page.evaluate((axes) => (window as unknown as GameWindow).__pad.axes.splice(0, 2, ...axes), [x, y]);
    await page.waitForTimeout(1000);
    const end = await position();
    moved = Math.hypot(end.x - start.x, end.y - start.y);
    if (moved > 20) break;
  }
  expect(moved).toBeGreaterThan(20);
});

test('GP-2 GP-3 ESC e Start alternam a pausa; ESC fecha a janela antes', async ({ page }) => {
  await startGame(page);
  const paused = page.getByRole('heading', { name: 'JOGO PAUSADO' });
  await page.waitForTimeout(1000);

  await page.keyboard.press('Escape');
  await expect(paused).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(paused).toBeHidden();

  await tapStart(page);
  await expect(paused).toBeVisible();
  await tapStart(page);
  await expect(paused).toBeHidden();

  await page.getByTitle('Ajustes Rápidos').click();
  const quickSettings = page.getByRole('heading', { name: 'AJUSTES RÁPIDOS' });
  await expect(quickSettings).toBeVisible();
  await tapStart(page);
  await expect(paused).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(quickSettings).toBeHidden();
  expect(await gameState(page)).toBe('playing');

  await page.keyboard.press('i');
  const inventory = page.getByRole('heading', { name: 'INVENTÁRIO & RELÍQUIAS MÍSTICAS' });
  await expect(inventory).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(inventory).toBeHidden();
  expect(await gameState(page)).toBe('playing');
});
