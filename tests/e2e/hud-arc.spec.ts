/** HUD-03: minimapa compacto e arco de skills em tela baixa (MA-9). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Locator, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { GameScene } from '../../src/game/scenes/GameScene';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
};

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

async function startGame(page: Page, leftHandedMode: boolean): Promise<void> {
  await page.goto('/?frame=0');
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await page.evaluate((leftHanded) => {
    const store = (window as unknown as GameWindow).useGameStore.getState();
    store.updateSettings({ ...store.settings, leftHandedMode: leftHanded, hudLayout: undefined });
    store.setGameMode('arcade');
    store.setGameState('playing');
  }, leftHandedMode);
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
  await expect(page.getByRole('button', { name: 'Ampliar minimapa' })).toBeVisible();
  // Cena parada: um nível ganho no meio do teste abriria uma janela por cima.
  await page.evaluate(() => (window as unknown as GameWindow).gameScene!.scene.pause());
}

const box = async (locator: Locator) => (await locator.boundingBox())!;
type Box = Awaited<ReturnType<typeof box>>;
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const { leftHanded, ...viewport } of [
  { width: 800, height: 414, leftHanded: false },
  { width: 568, height: 320, leftHanded: false },
  { width: 568, height: 320, leftHanded: true },
]) {
  const name = `${viewport.width}x${viewport.height}${leftHanded ? ' canhoto' : ''}`;
  test.describe(name, () => {
    test.use({ viewport, hasTouch: true });

    test('MA-9 o arco não cobre o minimapa fechado nem a pausa', async ({ page }) => {
      await startGame(page, leftHanded);
      const minimap = await box(page.getByRole('button', { name: 'Ampliar minimapa' }));
      expect(minimap.width).toBeCloseTo(80, 0);
      const pause = await box(page.getByRole('button', { name: 'Pausar' }));

      const arc = page.getByTestId('skill-arc');
      const items = arc.locator(':scope > *');
      const count = await items.count();
      expect(count).toBe(5); // esquiva e quatro magias
      for (const area of [await box(arc), ...(await Promise.all([...Array(count).keys()].map((i) => box(items.nth(i)))))]) {
        expect(overlaps(area, minimap)).toBe(false);
        expect(overlaps(area, pause)).toBe(false);
        expect(area.x).toBeGreaterThanOrEqual(0);
        expect(area.y + area.height).toBeLessThanOrEqual(viewport.height);
      }
      await page.screenshot({ path: test.info().outputPath('arco.png') });
    });

    test('MA-2 o toque amplia o minimapa sem empurrar os vizinhos e outro toque fecha', async ({ page }) => {
      await startGame(page, leftHanded);
      const pause = page.getByRole('button', { name: 'Pausar' });
      const before = await box(pause);

      await page.getByRole('button', { name: 'Ampliar minimapa' }).tap();
      const expanded = page.getByRole('button', { name: 'Reduzir minimapa' });
      const area = await box(expanded);
      expect(area.width).toBeCloseTo(200, 0);
      expect(await box(pause)).toEqual(before);
      // Fica por cima da zona do joystick: o toque de baixo também fecha.
      const onTop = await expanded.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        return element.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 8));
      });
      expect(onTop).toBe(true);
      await page.screenshot({ path: test.info().outputPath('minimapa.png') });

      await expanded.tap({ position: { x: area.width / 2, y: area.height - 8 } });
      expect((await box(page.getByRole('button', { name: 'Ampliar minimapa' }))).width).toBeCloseTo(80, 0);
    });
  });
}
