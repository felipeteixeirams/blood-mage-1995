/** CMB-04: gamepad move (GP-1), ESC/Start pausam (GP-2) e ESC fecha a janela antes (GP-3). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { GameScene } from '../../src/game/scenes/GameScene';
import { disableEnemies } from './helpers/enemies';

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
  await disableEnemies(page);
}

async function tapPad(page: Page, index: number): Promise<void> {
  const set = (pressed: boolean) =>
    page.evaluate(([i, value]) => ((window as unknown as GameWindow).__pad.buttons[i].pressed = value), [index, pressed] as const);
  await set(true);
  await page.waitForTimeout(300);
  await set(false);
  await page.waitForTimeout(300);
}

const tapStart = (page: Page) => tapPad(page, 9);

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
    // Espera o deslocamento, não um tempo fixo: com poucos quadros por segundo o jogo anda devagar.
    try {
      await expect
        .poll(
          async () => {
            const now = await position();
            moved = Math.hypot(now.x - start.x, now.y - start.y);
            return moved;
          },
          { timeout: 5_000 },
        )
        .toBeGreaterThan(20);
      break;
    } catch {
      // parede deste lado: tenta a próxima direção
    }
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

  // PM-5: os Ajustes abrem pela pausa, que some e volta ao fechar.
  await page.getByTitle('Pausar').click();
  await page.getByRole('button', { name: 'AJUSTES RÁPIDOS' }).click();
  const quickSettings = page.getByRole('heading', { name: 'AJUSTES RÁPIDOS' });
  await expect(quickSettings).toBeVisible();
  await expect(paused).toBeHidden();
  await tapStart(page);
  await expect(quickSettings).toBeVisible();
  await expect(paused).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(quickSettings).toBeHidden();
  await expect(paused).toBeVisible();
  expect(await gameState(page)).toBe('paused');

  // PM-7: Start continua a partida sem acionar o botão focado, que abriria uma janela.
  await expect(page.getByRole('button', { name: 'CONTINUAR' })).toBeFocused();
  await tapPad(page, 15);
  await expect(page.getByRole('button', { name: 'CONTINUAR' })).not.toBeFocused();
  await tapStart(page);
  await expect(paused).toBeHidden();
  expect(await gameState(page)).toBe('playing');
  const openWindows = await page.evaluate(() =>
    Object.entries((window as unknown as GameWindow).useGameStore.getState())
      .filter(([key, value]) => /^is\w+Open$/.test(key) && value === true)
      .map(([key]) => key)
  );
  expect(openWindows).toEqual([]);

  await page.keyboard.press('i');
  const inventory = page.getByRole('heading', { name: 'INVENTÁRIO & RELÍQUIAS MÍSTICAS' });
  await expect(inventory).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(inventory).toBeHidden();
  expect(await gameState(page)).toBe('playing');

  // PM-9: T e P seguem abrindo as janelas direto do jogo.
  for (const [key, flag] of [['t', 'isTalentsOpen'], ['p', 'isPrestigeOpen']] as const) {
    const isOpen = () =>
      page.evaluate((name) => (window as unknown as GameWindow).useGameStore.getState()[name], flag);
    await page.keyboard.press(key);
    expect(await isOpen()).toBe(true);
    await page.keyboard.press('Escape');
    expect(await isOpen()).toBe(false);
    expect(await gameState(page)).toBe('playing');
  }
});
