/** Janelas em tela baixa (UI-06): moldura compacta até 500px de altura. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';

type GameWindow = Window & { useGameStore: typeof useGameStore };
type Setter = 'setTalentsOpen' | 'setPrestigeOpen' | 'setSoundTestOpen' | 'setObservabilityOpen';

const SHORT = { width: 814, height: 414 };
const TALL = { width: 1280, height: 720 };

/** Abre a janela pelo store, já no menu, e devolve a camada dela. */
async function openModal(page: Page, setter: Setter): Promise<Locator> {
  await page.goto('/?frame=0');
  await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 60_000 });
  await page.evaluate((name) => (window as unknown as GameWindow).useGameStore.getState()[name](true), setter);
  const overlay = page.locator('div.fixed.inset-0.z-50');
  await expect(overlay).toBeVisible();
  // Espera a animação de entrada (escala) terminar antes de medir.
  await page.waitForTimeout(600);
  return overlay;
}

const height = (locator: Locator) => locator.evaluate((element) => element.clientHeight);

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

test.describe('814x414', () => {
  test.use({ viewport: SHORT });

  test('TB-1 talentos: botões dos dois primeiros inteiros', async ({ page }) => {
    const overlay = await openModal(page, 'setTalentsOpen');
    const buttons = overlay.locator('div.grid button');
    for (const index of [0, 1]) {
      await expect(buttons.nth(index)).toBeInViewport({ ratio: 1 });
    }
    await shot(page, 'talentos');
  });

  test('TB-2 prestígio: área rolável com pelo menos 300px', async ({ page }) => {
    const overlay = await openModal(page, 'setPrestigeOpen');
    expect(await height(overlay.locator('div.flex-1.overflow-y-auto'))).toBeGreaterThanOrEqual(300);
    await shot(page, 'prestigio');
  });

  test('TB-3 teste de áudio: área rolável com pelo menos 280px', async ({ page }) => {
    const overlay = await openModal(page, 'setSoundTestOpen');
    expect(await height(overlay.locator('div.flex-1.overflow-y-auto'))).toBeGreaterThanOrEqual(280);
    await shot(page, 'audio');
  });

  test('TB-4 observabilidade: início da primeira entrada visível sem rolar', async ({ page }) => {
    const overlay = await openModal(page, 'setObservabilityOpen');
    const panel = overlay.locator(':scope > div');
    const firstRow = overlay.locator('div.bg-slate-950 > div > div').first();
    await expect(firstRow).toBeVisible();
    expect(await panel.evaluate((element) => element.scrollTop)).toBe(0);
    const panelBox = (await panel.boundingBox())!;
    const rowBox = (await firstRow.boundingBox())!;
    expect(rowBox.y).toBeGreaterThanOrEqual(panelBox.y);
    expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(panelBox.y + panelBox.height);
    await shot(page, 'observabilidade');
  });
});

test.describe('1280x720', () => {
  test.use({ viewport: TALL });

  const cases: { setter: Setter; name: string; kept: string[] }[] = [
    { setter: 'setTalentsOpen', name: 'talentos', kept: ['Evolução permanente', 'FECHAR'] },
    { setter: 'setPrestigeOpen', name: 'prestigio', kept: [] },
    { setter: 'setSoundTestOpen', name: 'audio', kept: ['Sintetizador Web Audio API', 'Fechar Painel'] },
    { setter: 'setObservabilityOpen', name: 'observabilidade', kept: ['Sessão:', 'FECHAR PAINEL'] },
  ];

  for (const { setter, name, kept } of cases) {
    test(`TB-5 ${name}: mantém o leiaute acima de 500px`, async ({ page }) => {
      const overlay = await openModal(page, setter);
      for (const text of kept) await expect(overlay.getByText(text).first()).toBeVisible();
      const panel = overlay.locator(':scope > div');
      const limit = await panel.evaluate((element) => getComputedStyle(element).maxHeight);
      expect(parseFloat(limit)).toBeCloseTo(TALL.height * (name === 'audio' ? 0.9 : 0.92), 0);
      expect(await panel.evaluate((element) => getComputedStyle(element).paddingTop)).not.toBe('8px');
      await shot(page, name);
    });
  }
});
