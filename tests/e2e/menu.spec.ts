/** UI-09: cada ação do menu principal pelo nome (ME-1 a ME-3). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openMainMenu } from './helpers/menu';

type GameWindow = Window & { useGameStore: typeof useGameStore };

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const readRun = (page: Page) =>
  page.evaluate(() => {
    const { gameState, gameMode } = (window as unknown as GameWindow).useGameStore.getState();
    return { gameState, gameMode };
  });

for (const name of ['CONTINUAR', 'ARCADE'] as const) {
  test(`ME-1 ${name} começa a partida`, async ({ page }) => {
    await openMainMenu(page);

    await clickMenu(page, name);

    expect((await readRun(page)).gameState).toBe('playing');
  });
}

test('ME-2 CAMPANHA sem progresso salvo entra no modo campanha', async ({ page }) => {
  await openMainMenu(page);

  await clickMenu(page, 'CAMPANHA');

  expect(await readRun(page)).toEqual({ gameState: 'playing', gameMode: 'campaign' });
});

for (const [name, title] of [
  ['AJUSTES', 'Configurações do Bloodmage 1995'],
  ['RECORDES', 'Salão de Recordes do Bloodmage 1995'],
] as const) {
  test(`ME-3 ${name} abre o diálogo`, async ({ page }) => {
    await openMainMenu(page);

    await clickMenu(page, name);

    await expect(page.getByRole('dialog', { name: title })).toBeVisible();
  });
}
