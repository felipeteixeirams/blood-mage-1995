import { test, expect } from '@playwright/test';
import { clickMenu } from './helpers/menu';

async function freezeAtMenu(page: import('@playwright/test').Page) {
  await page.clock.install({ time: new Date('2025-01-01T00:00:00Z') });
  await page.goto('/');
  await page.clock.runFor(6_000);
  await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 10_000 });
}

test('game starts when ARCADE is pressed', async ({ page }) => {
  await freezeAtMenu(page);

  await clickMenu(page, 'ARCADE');

  // GameScene mounts the Phaser container and a gameplay canvas
  await expect(page.locator('#phaser-container')).toBeAttached({ timeout: 10_000 });
  await expect(page.locator('#phaser-container canvas')).toHaveCount(1, { timeout: 10_000 });
});
