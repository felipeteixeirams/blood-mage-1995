/** Botão de esquiva no toque (CMB-05): celular em paisagem (retrato não é suportado), com toque. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { GameScene } from '../../src/game/scenes/GameScene';
import { disableEnemies } from './helpers/enemies';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

test.use({ hasTouch: true });

/** Entra no Arcade pela store: o alvo aqui é o HUD, não o menu (coberto pela fumaça). */
async function startArcade(page: Page): Promise<void> {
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
  await disableEnemies(page);
}

for (const { leftHanded, ...viewport } of [
  { width: 568, height: 320, leftHanded: false },
  { width: 844, height: 390, leftHanded: false },
  { width: 568, height: 320, leftHanded: true },
  { width: 844, height: 390, leftHanded: true },
]) {
  const name = `${viewport.width}x${viewport.height}${leftHanded ? ' canhoto' : ''}`;
  test(`ET-1 ET-2 tocar o botão esquiva e mostra a recarga (${name})`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize(viewport);
    await startArcade(page);
    await page.evaluate((leftHandedMode) => {
      const state = (window as unknown as GameWindow).useGameStore.getState();
      state.updateSettings({ ...state.settings, leftHandedMode });
    }, leftHanded);

    const button = page.getByRole('button', { name: /^Esquiva/ });
    const box = (await button.boundingBox())!;
    // Em tela muito baixa (<= 359 px) o arco padrão inteiro usa scale(0.85) (HUD-03).
    const size = viewport.height <= 359 ? 64 * 0.85 : 64;
    expect(box.width).toBeCloseTo(size, 0);
    expect(box.height).toBeCloseTo(size, 0);

    // Nada cobre o botão: nem a zona do joystick nem os outros botões do arco.
    const uncovered = await button.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      return [0.15, 0.5, 0.85].every((fx) =>
        [0.15, 0.5, 0.85].every((fy) => {
          // Só dentro do círculo do botão.
          if (Math.hypot(fx - 0.5, fy - 0.5) > 0.5) return true;
          const hit = document.elementFromPoint(rect.left + rect.width * fx, rect.top + rect.height * fy);
          return element.contains(hit);
        }),
      );
    });
    expect(uncovered, 'o botão recebe o toque em toda a área').toBe(true);
    await page.screenshot({ path: test.info().outputPath(`esquiva-${viewport.width}${leftHanded ? '-canhoto' : ''}.png`) });

    await button.tap();

    await expect
      .poll(() => page.evaluate(() => (window as unknown as GameWindow).gameScene!.player.getDashCooldownRemaining()))
      .toBeGreaterThan(0);
    await expect(page.getByTestId('dash-cooldown-ring')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Esquiva', exact: true })).toBeVisible({ timeout: 30_000 });
    expect(errors).toEqual([]);
  });
}
