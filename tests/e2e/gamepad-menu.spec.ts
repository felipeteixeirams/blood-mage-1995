/** UI-09 e UI-07: gamepad na tela inicial e no menu (GM-1 a GM-5). A=0, B=1, X=2, Y=3, Select=8, Start=9, D-pad baixo=13. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openStartScreen, startScreen, titleMenu } from './helpers/menu';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  __pad: { buttons: { pressed: boolean }[] };
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const BUTTON = { A: 0, B: 1, X: 2, Y: 3, SELECT: 8, START: 9, DOWN: 13 } as const;

const readRun = (page: Page) =>
  page.evaluate(() => {
    const { gameState, gameMode, isTalentsOpen } = (window as unknown as GameWindow).useGameStore.getState();
    return { gameState, gameMode, isTalentsOpen };
  });

/** Carrega o jogo com o gamepad falso, até a tela inicial. */
async function openStartWithPad(page: Page): Promise<void> {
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
  await openStartScreen(page);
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

test('GM-1 A abre o menu, segurado não aciona nada, e outro A inicia a Campanha', async ({ page }) => {
  await openStartWithPad(page);

  await setButton(page, 'A', true);
  await expect(titleMenu(page)).toBeVisible();
  await page.waitForTimeout(500);
  expect((await readRun(page)).gameState).toBe('menu');
  await setButton(page, 'A', false);
  await page.waitForTimeout(300);
  await tap(page, 'A');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'campaign' });
});

test('GM-1 START na tela inicial inicia a Campanha', async ({ page }) => {
  await openStartWithPad(page);

  await tap(page, 'START');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'campaign' });
});

test('GM-2 X na tela inicial inicia o Arcade', async ({ page }) => {
  await openStartWithPad(page);

  await tap(page, 'X');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'arcade' });
});

test('GM-3 Y e depois A acionam CAMPANHA', async ({ page }) => {
  await openStartWithPad(page);

  await tap(page, 'Y');
  await expect(titleMenu(page).getByRole('button', { name: 'CAMPANHA' })).toBeFocused();
  await tap(page, 'A');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'campaign' });
});

test('GM-3 A segurado abre os Talentos e não os fecha', async ({ page }) => {
  await openStartWithPad(page);

  await tap(page, 'Y');
  await tap(page, 'DOWN');
  await tap(page, 'DOWN');
  await expect(titleMenu(page).getByRole('button', { name: 'GRIMÓRIO' })).toBeFocused();
  await tap(page, 'A');
  await expect(titleMenu(page).getByRole('button', { name: 'TALENTOS' })).toBeFocused();
  await setButton(page, 'A', true);
  await expect(page.getByRole('heading', { name: 'Árvore de Talentos' })).toBeVisible();
  await page.waitForTimeout(1_000);

  expect(await readRun(page)).toMatchObject({ gameState: 'menu', isTalentsOpen: true });
  await expect(page.getByRole('heading', { name: 'Árvore de Talentos' })).toBeVisible();
});

test('GM-3 B fecha os Talentos e o menu continua aberto', async ({ page }) => {
  await openStartWithPad(page);
  await clickMenu(page, 'TALENTOS');
  await expect(page.getByRole('heading', { name: 'Árvore de Talentos' })).toBeVisible();
  await page.waitForTimeout(300);

  await tap(page, 'B');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'menu', isTalentsOpen: false });
  await expect(titleMenu(page)).toBeVisible();
});

test('GM-4 Select abre o menu, X não inicia nada, B volta e o Arcade começa', async ({ page }) => {
  await openStartWithPad(page);

  await tap(page, 'SELECT');
  await expect(titleMenu(page)).toBeVisible();
  // Controle: com o menu aberto, X não inicia nada.
  await tap(page, 'X');
  expect((await readRun(page)).gameState).toBe('menu');
  await tap(page, 'B');
  await expect(startScreen(page)).toBeVisible();
  await tap(page, 'X');

  await expect.poll(() => readRun(page)).toMatchObject({ gameState: 'playing', gameMode: 'arcade' });
});

test('GM-5 TI-10 com progresso de Campanha, Start segurado pede confirmação e não a fecha', async ({ page }) => {
  await openStartWithPad(page);
  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setCampaignZone('gloomy_woods'));

  await setButton(page, 'START', true);
  const heading = page.getByRole('heading', { name: 'Recomeçar Campanha' });
  await expect(heading).toBeVisible();
  await page.waitForTimeout(1_000);
  await expect(heading).toBeVisible();
  await setButton(page, 'START', false);
  expect((await readRun(page)).gameState).toBe('menu');
});
