/** UI-09 e UI-14: cada ação do menu principal pelo nome (ME-1 a ME-3) e o desenho da lista (MD-1 a MD-5, MD-7, MD-8). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, ensureMenuOpen, openMainMenu, openStartScreen, titleMenu } from './helpers/menu';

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

/** UI-14: lista única sobre a arte do título. */
const MAIN = ['CONTINUAR', 'CAMPANHA', 'ARCADE', 'GRIMÓRIO', 'AJUSTES'];
const GRIMOIRE = ['TALENTOS', 'BESTIÁRIO', 'CONQUISTAS', 'RECORDES', 'VOLTAR'];

const itemNames = (page: Page) =>
  titleMenu(page)
    .getByRole('button')
    .evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')));

/** O centro do elemento está dentro dele (nada por cima) e na tela. */
const isOnTop = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

/** Distância, em px, do centro da arte ao centro da tela. */
const artOffset = async (page: Page) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const { width, height } = page.viewportSize()!;
  return {
    x: Math.abs(box.x + box.width / 2 - width / 2),
    y: Math.abs(box.y + box.height / 2 - height / 2),
  };
};

for (const viewport of [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('MD-7 o centro da arte coincide com o da tela, na tela inicial e no menu', async ({ page }) => {
      await openStartScreen(page);
      for (const step of ['tela inicial', 'menu']) {
        if (step === 'menu') await ensureMenuOpen(page);
        await expect.poll(async () => (await artOffset(page)).x, { message: step }).toBeLessThanOrEqual(2);
        expect((await artOffset(page)).y, step).toBeLessThanOrEqual(2);
      }
    });

    test('MD-8 a tela inicial não tem o selo do canto', async ({ page }) => {
      await openStartScreen(page);
      await expect(page.getByText('BLOODMAGE 1995')).toHaveCount(0);
    });

    test('MD-1 MD-5 cinco itens em lista única e centrada, sem caixas, nas duas listas', async ({ page }) => {
      await openMainMenu(page);
      expect(await titleMenu(page).boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
      await expect(titleMenu(page).getByRole('heading')).toHaveCount(0);
      for (const names of [MAIN, GRIMOIRE]) {
        if (names === GRIMOIRE) await clickMenu(page, 'GRIMÓRIO');
        expect(await itemNames(page)).toEqual([...names, 'Fechar']);
        let previousBottom = 0;
        for (const name of names) {
          const button = titleMenu(page).getByRole('button', { name, exact: true });
          const box = (await button.boundingBox())!;
          expect(Math.abs(box.x + box.width / 2 - viewport.width / 2), name).toBeLessThanOrEqual(1);
          expect(box.y, name).toBeGreaterThanOrEqual(previousBottom - 0.5);
          previousBottom = box.y + box.height;
          const style = await button.evaluate((el) => {
            const { borderTopWidth, backgroundColor } = getComputedStyle(el);
            return { borderTopWidth, backgroundColor };
          });
          expect(style, name).toEqual({ borderTopWidth: '0px', backgroundColor: 'rgba(0, 0, 0, 0)' });
        }
      }
    });

    test('MD-2 cada botão mede pelo menos 48x48 px', async ({ page }) => {
      await openMainMenu(page);
      for (const list of ['principal', 'grimório']) {
        if (list === 'grimório') await clickMenu(page, 'GRIMÓRIO');
        const buttons = titleMenu(page).getByRole('button');
        await expect(buttons).toHaveCount(6);
        for (const button of await buttons.all()) {
          const box = (await button.boundingBox())!;
          expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
        }
      }
    });

    test('nada de fora fica por cima ou clicável, e o X aparece sem rolagem', async ({ page }) => {
      await openMainMenu(page);
      const points: { x: number; y: number }[] = [];
      for (let column = 0; column <= 10; column++) {
        for (let row = 0; row <= 10; row++) {
          points.push({ x: 1 + (column * (viewport.width - 2)) / 10, y: 1 + (row * (viewport.height - 2)) / 10 });
        }
      }
      const outside = await titleMenu(page).evaluate(
        (menu, all) => all.filter(({ x, y }) => !menu.contains(document.elementFromPoint(x, y))),
        points,
      );
      expect(outside).toEqual([]);
      const close = titleMenu(page).getByRole('button', { name: 'Fechar' });
      await expect(close).toBeInViewport({ ratio: 1 });
      expect(await close.evaluate(isOnTop)).toBe(true);
      expect(await close.boundingBox()).toEqual({ x: viewport.width - 44 - 48, y: 8, width: 48, height: 48 });
    });

    test('item focado em dourado com a gota à esquerda; os outros em vermelho', async ({ page }) => {
      await openMainMenu(page);
      const gradient = (name: string) =>
        titleMenu(page)
          .getByRole('button', { name })
          .locator('.title-text')
          .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(await gradient('CAMPANHA')).toBe(
        'linear-gradient(rgb(255, 253, 240) 12%, rgb(255, 226, 160) 48%, rgb(232, 166, 60) 88%)',
      );
      expect(await gradient('ARCADE')).toBe(
        'linear-gradient(rgb(255, 122, 92) 12%, rgb(224, 52, 42) 48%, rgb(163, 20, 15) 88%)',
      );
      await expect(titleMenu(page).locator('.title-drop')).toHaveCount(1);
      const drop = (await titleMenu(page).locator('.title-drop').boundingBox())!;
      const label = (await titleMenu(page).getByRole('button', { name: 'CAMPANHA' }).locator('.title-label').boundingBox())!;
      expect(drop.x + drop.width).toBeLessThanOrEqual(label.x);
      expect(drop.x).toBeGreaterThanOrEqual(0);
    });

    test('o X volta à tela inicial', async ({ page }) => {
      await openMainMenu(page);
      await clickMenu(page, 'Fechar');
      await expect(titleMenu(page)).toHaveCount(0);
    });
  });
}

test.describe('toque duplo', () => {
  test.use({ hasTouch: true });

  test('R-1 o segundo toque não aciona a lista nova, nos dois sentidos', async ({ page }) => {
    // Sem o quadro girado, que o toque emulado abriria.
    await page.goto('/?frame=0');
    await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
    await ensureMenuOpen(page);
    await page.waitForTimeout(500);
    for (const [name, list] of [['GRIMÓRIO', GRIMOIRE], ['VOLTAR', MAIN]] as const) {
      const box = (await titleMenu(page).getByRole('button', { name }).boundingBox())!;
      const point = [box.x + box.width / 2, box.y + box.height / 2] as const;
      await page.touchscreen.tap(...point);
      await page.touchscreen.tap(...point);
      await page.waitForTimeout(500);
      expect(await itemNames(page)).toEqual([...list, 'Fechar']);
      await expect(page.getByRole('dialog')).toHaveCount(1);
    }
  });
});

test('MD-3 MD-4 CP-1 CP-2 o foco inicial segue o progresso de campanha', async ({ page }) => {
  await openMainMenu(page);
  await expect(titleMenu(page).getByRole('button', { name: 'CAMPANHA' })).toBeFocused();
  await clickMenu(page, 'ARCADE');
  // A partida Arcade grava o estado de campanha, sem progresso.
  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setCampaignZone('safe_house'));
  expect(await page.evaluate(() => localStorage.getItem('bloodmage_1995_campaign_state'))).not.toBeNull();
  await page.reload();
  await openMainMenu(page);
  await expect(titleMenu(page).getByRole('button', { name: 'CAMPANHA' })).toBeFocused();

  await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().setCampaignZone('gloomy_woods'));
  await page.reload();
  await openMainMenu(page);
  await expect(titleMenu(page).getByRole('button', { name: 'CONTINUAR' })).toBeFocused();
});
