/** Dica e janelas (UI-05): a dica não cobre janela aberta. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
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

test.use({ viewport: { width: 814, height: 414 }, hasTouch: true });

const TIP = 'Dica de teste do ritual';

async function startWithTip(page: Page) {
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
  await page.evaluate((tip) => (window as unknown as GameWindow).useGameStore.getState().setActiveTip(tip), TIP);
  await expect(page.getByText(TIP)).toBeVisible();
}

const setQuickSettings = (page: Page, open: boolean) =>
  page.evaluate((value) => (window as unknown as GameWindow).useGameStore.getState().setQuickSettingsOpen(value), open);

test('AV-1: com os Ajustes Rápidos abertos, a dica fica oculta', async ({ page }) => {
  await startWithTip(page);
  await setQuickSettings(page, true);
  await expect(page.getByRole('heading', { name: 'AJUSTES RÁPIDOS' })).toBeVisible();
  await expect(page.getByText(TIP)).toBeHidden();
});

test('AV-2: ao fechar a última janela, a dica volta', async ({ page }) => {
  await startWithTip(page);
  await setQuickSettings(page, true);
  await expect(page.getByText(TIP)).toBeHidden();
  await setQuickSettings(page, false);
  await expect(page.getByText(TIP)).toBeVisible();
});
