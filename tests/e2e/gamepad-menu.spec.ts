/** UI-09: gamepad no menu principal (GM-1 a GM-5). A=0, B=1, X=2, Y=3, Select=8, Start=9. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openMainMenu } from './helpers/menu';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  __pad: { buttons: { pressed: boolean }[] };
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const BUTTON = { A: 0, B: 1, X: 2, Y: 3, SELECT: 8, START: 9 } as const;

const readRun = (page: Page) =>
  page.evaluate(() => {
    const { gameState, gameMode, isTalentsOpen } = (window as unknown as GameWindow).useGameStore.getState();
    return { gameState, gameMode, isTalentsOpen };
  });

/** Abre o menu com o gamepad falso e espera a TitleScene pronta. */
async function openMenuWithPad(page: Page): Promise<void> {
  // O Chromium headless não tem gamepad.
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
  await openMainMenu(page);

  // Um toque antes do `create()` da cena se perde: abrir um diálogo prova que ela está pronta.
  await clickMenu(page, 'RECORDES');
  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setHighScoresOpen(false));
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

const setButton = (page: Page, button: keyof typeof BUTTON, pressed: boolean) =>
  page.evaluate(
    ({ index, value }) => ((window as unknown as GameWindow).__pad.buttons[index].pressed = value),
    { index: BUTTON[button], value: pressed },
  );

async function tap(page: Page, button: keyof typeof BUTTON): Promise<void> {
  await setButton(page, button, true);
  await page.waitForTimeout(300);
  await setButton(page, button, false);
  await page.waitForTimeout(300);
}

for (const button of ['A', 'START'] as const) {
  test(`GM-1 ${button} inicia a Campanha`, async ({ page }) => {
    await openMenuWithPad(page);

    await tap(page, button);

    await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'campaign' });
  });
}

test('GM-2 X inicia o Arcade', async ({ page }) => {
  await openMenuWithPad(page);

  await tap(page, 'X');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'arcade' });
});

test('GM-3 Y e depois A abrem os Talentos', async ({ page }) => {
  await openMenuWithPad(page);

  await tap(page, 'Y');
  // Solta A no mesmo instante em que os Talentos entram no DOM: segurado, o próprio A os fecha.
  // Soltar pelo Node chega tarde, então quem solta é um observador dentro da página.
  await page.evaluate((index) => {
    const observer = new MutationObserver(() => {
      const titles = [...document.querySelectorAll('h2')].map((h2) => h2.textContent);
      if (!titles.includes('ÁRVORE DE TALENTOS')) return;
      (window as unknown as GameWindow).__pad.buttons[index].pressed = false;
      observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, BUTTON.A);
  await setButton(page, 'A', true);
  await expect(page.getByRole('heading', { name: 'Árvore de Talentos' })).toBeVisible();
  await page.waitForTimeout(300);

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'menu', isTalentsOpen: true });
});

test('GM-4 Select, B e X: B fecha o submenu e o Arcade começa', async ({ page }) => {
  await openMenuWithPad(page);

  await tap(page, 'SELECT');
  // Controle: com o submenu aberto, X não inicia nada.
  await tap(page, 'X');
  expect((await readRun(page)).gameState).toBe('menu');
  await tap(page, 'B');
  await tap(page, 'X');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'arcade' });
});

test('GM-5 com progresso de Campanha, A pede confirmação', async ({ page }) => {
  await openMenuWithPad(page);
  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setCampaignZone('gloomy_woods'));

  // Solta A assim que a janela aparece: segurado, o próprio A a fecha (defeito fora do UI-09).
  await setButton(page, 'A', true);
  await expect(page.getByRole('heading', { name: 'Recomeçar Campanha' })).toBeVisible();
  await setButton(page, 'A', false);
  expect((await readRun(page)).gameState).toBe('menu');
});
