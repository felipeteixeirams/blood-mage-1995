/** UI-10: Recordes em React. */
import { existsSync } from 'node:fs';
import { chromium, test, expect } from '@playwright/test';
import { clickMenu, openStartScreen, titleMenu } from './helpers/menu';

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

for (const viewport of [
  { width: 568, height: 320 },
  { width: 1280, height: 720 },
]) {
  test(`RC-4 VOLTAR visível sem rolagem em ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openStartScreen(page);
    await clickMenu(page, 'RECORDES');

    const dialog = page.getByRole('dialog', { name: 'Salão de Recordes do Bloodmage 1995' });
    const back = dialog.getByRole('button', { name: 'VOLTAR' });
    await expect(back).toBeInViewport({ ratio: 1 });
    const box = (await back.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
    const tableBottom = await dialog.locator('table').evaluate((el) => el.parentElement!.getBoundingClientRect().bottom);
    expect(tableBottom).toBeLessThanOrEqual(box.y);
    await page.screenshot({ path: test.info().outputPath('records.png') });

    await back.click();
    await expect(dialog).toBeHidden();
    await expect(titleMenu(page)).toBeVisible();
  });
}
