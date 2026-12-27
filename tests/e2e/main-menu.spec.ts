import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, ensureMenuOpen, openMainMenu, startScreen, titleMenu } from './helpers/menu';

type GameWindow = Window & { useGameStore: typeof useGameStore };

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const readStore = (page: Page) =>
  page.evaluate(() => {
    const { isMuted, isObservabilityOpen, isSoundTestOpen } = (window as unknown as GameWindow).useGameStore.getState();
    return { isMuted, isObservabilityOpen, isSoundTestOpen };
  });

test('splash screen boot sequence renders', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('DOS.V 6.66')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('INICIANDO PROTOCOLO BLOODMAGE.')).toBeVisible({ timeout: 10_000 });
});

test('main menu renders after boot', async ({ page }) => {
  await page.goto('/');
  await expect(startScreen(page)).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('canvas')).toHaveCount(1);
  // TI-1: na tela inicial, o convite é o único botão.
  await expect(page.getByRole('button')).toHaveCount(1);
  await expect(startScreen(page)).toBeVisible();

  await ensureMenuOpen(page);

  await expect(titleMenu(page).getByRole('button', { name: 'AJUSTES' })).toBeVisible();
});

test('MD-6 a chave Som dos Ajustes alterna o áudio, e o Teste de Áudio abre por lá', async ({ page }) => {
  await openMainMenu(page);
  const before = (await readStore(page)).isMuted;
  await clickMenu(page, 'AJUSTES');
  const sound = page.getByRole('switch', { name: 'Som', exact: true });
  await expect(sound).toHaveAttribute('aria-checked', String(!before));

  await sound.click();

  await expect.poll(async () => (await readStore(page)).isMuted).toBe(!before);
  await expect(sound).toHaveAttribute('aria-checked', String(before));
  await page.getByRole('button', { name: 'Teste de Áudio' }).click();
  await expect.poll(async () => (await readStore(page)).isSoundTestOpen).toBe(true);
});

test('TI-3 o clique que pula o Splash fica na tela inicial', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('DOS.V 6.66')).toBeVisible({ timeout: 15_000 });

  await page.mouse.move(640, 400);
  await page.mouse.down();
  await expect(startScreen(page)).toBeVisible();
  await page.mouse.up();

  await page.waitForTimeout(500);
  await expect(startScreen(page)).toBeVisible();
  await page.mouse.click(640, 400);
  await expect(titleMenu(page)).toBeVisible();
});

test.describe('toque', () => {
  test.use({ hasTouch: true });

  test('TI-3 o toque que pula o Splash fica na tela inicial', async ({ page }) => {
    await page.goto('/?frame=0');
    await expect(page.getByText('DOS.V 6.66')).toBeVisible({ timeout: 15_000 });

    await page.touchscreen.tap(640, 400);

    await expect(startScreen(page)).toBeVisible();
    await page.waitForTimeout(500);
    await expect(startScreen(page)).toBeVisible();
    await page.touchscreen.tap(640, 400);
    await expect(titleMenu(page)).toBeVisible();
  });
});

test('TI-4 M na tela inicial abre só o menu; no menu, o Teste de Áudio', async ({ page }) => {
  await page.goto('/');
  await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });

  await page.keyboard.press('m');
  await expect(titleMenu(page)).toBeVisible();
  expect((await readStore(page)).isSoundTestOpen).toBe(false);

  await page.keyboard.press('m');
  await expect.poll(async () => (await readStore(page)).isSoundTestOpen).toBe(true);
});

test('TI-11 O no menu volta à tela inicial sem abrir a Observabilidade', async ({ page }) => {
  await openMainMenu(page);

  await page.keyboard.press('o');
  await expect(startScreen(page)).toBeVisible();
  await page.keyboard.press('o');
  await expect(titleMenu(page)).toBeVisible();

  expect((await readStore(page)).isObservabilityOpen).toBe(false);
});

test('TI-8 MD-5 Esc fecha a janela, depois o Grimório e só depois o menu', async ({ page }) => {
  await openMainMenu(page);
  await clickMenu(page, 'RECORDES');

  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Salão de Recordes do Bloodmage 1995' })).toHaveCount(0);
  await expect(titleMenu(page).getByRole('button', { name: 'VOLTAR' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(titleMenu(page).getByRole('button', { name: 'GRIMÓRIO' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(startScreen(page)).toBeVisible();
});

test('MD-2 itens do menu têm pelo menos 48 px em tela baixa e o último é alcançável', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await openMainMenu(page);
  const items = titleMenu(page).getByRole('button');
  await expect(items).toHaveCount(6);
  for (const box of await items.evaluateAll((all) => all.map((el) => (el as HTMLElement).offsetHeight))) {
    expect(box).toBeGreaterThanOrEqual(48);
  }

  const last = titleMenu(page).getByRole('button', { name: 'AJUSTES' });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});
