import { test, expect } from '@playwright/test';
import { clickMenu } from './helpers/menu';

/**
 * Golden screenshot tests.
 *
 * The Phaser scenes are animated (torch flicker, portal spiral, particles), so a
 * naive screenshot would differ every frame. We use page.clock to install a fake
 * clock BEFORE navigation: once the page settles we pause the clock, which freezes
 * requestAnimationFrame — producing deterministic frames for comparison.
 */
const BOOT_MS = 6_000;
async function freezeAtMenu(page: import('@playwright/test').Page) {
  await page.clock.install({ time: new Date('2025-01-01T00:00:00Z') });
  await page.goto('/');
  // Advance through splash (6 lines * 250ms) + fade outs; runFor leaves the clock
  // paused, which freezes requestAnimationFrame and makes Phaser frames deterministic.
  await page.clock.runFor(BOOT_MS);
  await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 10_000 });
}

test('main menu golden screenshot', async ({ page }) => {
  await freezeAtMenu(page);
  await expect(page).toHaveScreenshot('main-menu.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
  });
});

test('settings modal golden screenshot', async ({ page }) => {
  await freezeAtMenu(page);

  await clickMenu(page, 'AJUSTES');

  await expect(page).toHaveScreenshot('settings-modal.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
  });
});

test('high scores modal golden screenshot', async ({ page }) => {
  await freezeAtMenu(page);

  await clickMenu(page, 'RECORDES');
  await expect(page.getByRole('dialog', { name: 'Salão de Recordes do Bloodmage 1995' })).toBeVisible();

  await expect(page).toHaveScreenshot('high-scores-modal.png', {
    animations: 'disabled',
    maxDiffPixelRatio: 0.02,
  });
});
