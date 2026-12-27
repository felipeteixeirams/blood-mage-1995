import { test, expect, type Page } from '@playwright/test';

/** Leva o jogo direto à tela de morte (usa o servidor de desenvolvimento do Vite). */
async function die(page: Page) {
  await page.goto('/?frame=0');
  await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 15_000 });
  await page.evaluate(async () => {
    const storePath = '/src/store/gameStore.ts';
    const { useGameStore } = await import(/* @vite-ignore */ storePath);
    useGameStore.getState().setGameState('playing');
  });
  await page.waitForFunction(() => (window as any).gameScene?.combatEffects && (window as any).gameScene.player);
  await page.evaluate(() => (window as any).gameScene.combatEffects.triggerGameOver());
  await expect(page.getByRole('button', { name: /NOVA PARTIDA/ })).toBeVisible();
}

function actionButtons(page: Page) {
  const restart = page.getByRole('button', { name: /NOVA PARTIDA/ });
  return [restart, restart.locator('xpath=following-sibling::button')];
}

async function panelOverflow(page: Page) {
  return actionButtons(page)[0].evaluate((button) => {
    const panel = button.parentElement!.parentElement!;
    return panel.scrollHeight - panel.clientHeight;
  });
}

for (const viewport of [
  { width: 667, height: 375 },
  { width: 844, height: 390 },
]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true, isMobile: true });

    test('TM-1: os dois botões aparecem sem rolagem', async ({ page }) => {
      await die(page);
      for (const button of actionButtons(page)) {
        await expect(button).toBeInViewport({ ratio: 1 });
      }
      expect(await panelOverflow(page)).toBe(0);
    });
  });
}

test.describe('1280x720', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('TM-2: mantém o leiaute atual', async ({ page }) => {
    await die(page);
    const [restart, home] = actionButtons(page);
    const panel = restart.locator('xpath=../..');

    const panelBox = (await panel.boundingBox())!;
    expect(panelBox.width).toBeCloseTo(448, 0);
    expect(panelBox.height).toBeCloseTo(684, 0);
    expect(await panelOverflow(page)).toBe(0);

    const restartBox = (await restart.boundingBox())!;
    const homeBox = (await home.boundingBox())!;
    expect(homeBox.y).toBeGreaterThanOrEqual(restartBox.y + restartBox.height);
  });
});
