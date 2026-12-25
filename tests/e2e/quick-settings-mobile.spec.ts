/** Ajustes Rápidos em tela baixa (UI-03): o quadro cabe na janela e rola até o fim. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Locator, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { GameScene } from '../../src/game/scenes/GameScene';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const VIEWPORT = { width: 814, height: 414 };
test.use({ viewport: VIEWPORT, hasTouch: true });

async function openQuickSettings(page: Page) {
  await page.goto('/?frame=0');
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await page.evaluate(() => {
    const store = (window as unknown as GameWindow).useGameStore;
    store.getState().setGameMode('arcade');
    store.getState().setGameState('playing');
  });
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setQuickSettingsOpen(true));

  const heading = page.getByRole('heading', { name: 'AJUSTES RÁPIDOS' });
  await expect(heading).toBeVisible();
  return {
    heading,
    panel: heading.locator('xpath=../..'),
    close: page.getByRole('button', { name: 'FECHAR CONFIGS' }),
  };
}

/** Arrasta o dedo para cima sobre o quadro (toque real, respeita `touch-action`). */
async function swipeUp(page: Page) {
  const session = await page.context().newCDPSession(page);
  const x = VIEWPORT.width / 2;
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 330 }] });
  for (let y = 310; y >= 50; y -= 20) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(16);
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await session.detach();
}

/** Repete o arraste até o quadro chegar ao fim da rolagem. */
async function swipeToEnd(page: Page, panel: Locator) {
  await expect(async () => {
    await swipeUp(page);
    expect(await panel.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1);
  }).toPass({ timeout: 20_000 });
}

test('AR-1: o quadro fica inteiro dentro da janela', async ({ page }) => {
  const { heading, panel } = await openQuickSettings(page);
  const box = (await panel.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(VIEWPORT.width);
  expect(box.y + box.height).toBeLessThanOrEqual(VIEWPORT.height);
  await expect(heading).toBeInViewport({ ratio: 1 });
});

test('AR-2: rolando até o fim, "FECHAR CONFIGS" aparece dentro do quadro', async ({ page }) => {
  const { panel, close } = await openQuickSettings(page);
  await swipeToEnd(page, panel);

  const panelBox = (await panel.boundingBox())!;
  const closeBox = (await close.boundingBox())!;
  expect(closeBox.y).toBeGreaterThanOrEqual(panelBox.y);
  expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(panelBox.y + panelBox.height);
  await expect(close).toBeInViewport({ ratio: 1 });
});

test('AR-3: tocar em "FECHAR CONFIGS" fecha o painel', async ({ page }) => {
  const { heading, panel, close } = await openQuickSettings(page);
  await swipeToEnd(page, panel);
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.tap();
  await expect(heading).toBeHidden();
});
