/** HUD-02: topo direito e menu de pausa em tela baixa (PM-2, PM-10). */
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

async function startGame(page: Page): Promise<void> {
  await page.goto('/?frame=0');
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await page.evaluate(() => {
    const store = (window as unknown as GameWindow).useGameStore.getState();
    store.setGameMode('arcade');
    store.setGameState('playing');
  });
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
  // Pior caso do topo direito: missão ativa, além do minimapa.
  await page.evaluate(() => {
    const { useGameStore: store } = window as unknown as GameWindow;
    const { campaignState } = store.getState();
    const quests = {
      quest_ch1_first_steps: { questId: 'quest_ch1_first_steps', status: 'active' as const, currentObjectiveIndex: 0, objectivesProgress: {} },
    };
    store.setState({ campaignState: { ...campaignState, quests: quests as unknown as typeof campaignState.quests } });
  });
  // Cena parada: um nível ganho no meio do teste abriria uma janela por cima.
  await expect(page.getByRole('button', { name: 'Ampliar minimapa' })).toBeVisible();
  await page.evaluate(() => (window as unknown as GameWindow).gameScene!.scene.pause());
}

const box = async (locator: Locator) => (await locator.boundingBox())!;

for (const viewport of [{ width: 800, height: 414 }, { width: 568, height: 320 }]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport, hasTouch: true });

    test('PM-2 PM-10 pausa de 48x48 e topo direito fora do painel de vida', async ({ page }) => {
      await startGame(page);
      const pause = page.getByRole('button', { name: 'Pausar' });
      await expect(pause).toHaveCount(1);
      const pauseBox = await box(pause);
      expect(pauseBox.width).toBeGreaterThanOrEqual(48);
      expect(pauseBox.height).toBeGreaterThanOrEqual(48);
      expect(pauseBox.x + pauseBox.width).toBeLessThanOrEqual(viewport.width);

      const life = await box(page.locator('[title^="Blood Pool"]').locator('xpath=../..'));
      const row = pause.locator('xpath=..');
      const expectNoOverlap = async () => {
        const items = row.locator(':scope > *, :scope > div > *');
        const count = await items.count();
        expect(count).toBeGreaterThanOrEqual(6); // coluna, minimapa, botão e conteúdo
        for (let i = 0; i < count; i++) {
          expect((await box(items.nth(i))).x).toBeGreaterThanOrEqual(life.x + life.width);
        }
      };
      await expectNoOverlap();
      await page.screenshot({ path: test.info().outputPath('hud.png') });

      await page.getByTitle('Expandir Objetivos da Missão').tap();
      await expect(page.getByTitle('Recolher objetivos')).toBeVisible();
      await expectNoOverlap();
      await page.screenshot({ path: test.info().outputPath('hud-missao.png') });
    });

    test('PM-3 PM-5 a pausa cabe na tela e "SKILLS NO HUD" recebe toque', async ({ page }) => {
      await startGame(page);
      await page.getByRole('button', { name: 'Pausar' }).tap();
      const title = page.getByRole('heading', { name: 'JOGO PAUSADO' });
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect(page.getByText(/^CONTRATOS/)).toBeVisible();
      const panel = await box(title.locator('xpath=..'));
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(panel.y + panel.height).toBeLessThanOrEqual(viewport.height);
      await page.screenshot({ path: test.info().outputPath('pausa.png') });
      for (const name of ['CONTINUAR', 'SAIR']) {
        const button = page.getByRole('button', { name });
        await button.scrollIntoViewIfNeeded();
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await box(button)).height).toBeGreaterThanOrEqual(48);
      }

      await page.getByRole('button', { name: 'SKILLS NO HUD' }).tap();
      await expect(title).toBeHidden();
      await page.screenshot({ path: test.info().outputPath('skills.png') });
      const preset = () =>
        page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().skillPreset.length);
      const before = await preset();
      await page.locator('button:has(svg.lucide-check)').first().tap();
      expect(await preset()).toBe(before - 1);
      await page.getByRole('button', { name: 'Fechar' }).tap();
      await expect(title).toBeVisible();
    });
  });
}
