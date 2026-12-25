/** UI-09: cada ação do menu principal pelo nome (ME-1 a ME-3). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openMainMenu, titleMenu } from './helpers/menu';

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

/** UI-08: menu "Grimório & Opções" em duas colunas (GO-1 a GO-8). */
const PLAY = ['CONTINUAR', 'CAMPANHA', 'ARCADE'];

/** Razão de contraste WCAG entre a cor do texto e o primeiro fundo opaco de cada elemento. */
const contrastRatios = (elements: Element[]) => {
  const rgba = (color: string) => color.match(/[\d.]+/g)!.map(Number);
  const luminance = (color: string) => {
    const [r, g, b] = rgba(color).map((channel) => {
      const c = channel / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  return elements.map((element) => {
    const text = getComputedStyle(element).color;
    let node: Element = element;
    while ((rgba(getComputedStyle(node).backgroundColor)[3] ?? 1) < 1) node = node.parentElement!;
    const background = getComputedStyle(node).backgroundColor;
    // Só rgb()/rgba(): outro formato daria uma razão errada sem falhar.
    if (!text.startsWith('rgb') || !background.startsWith('rgb')) return 0;
    const [dark, light] = [luminance(text), luminance(background)].sort((a, b) => a - b);
    return (light + 0.05) / (dark + 0.05);
  });
};

/** O centro do elemento está dentro dele (nada por cima) e na tela. */
const isOnTop = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(left + width / 2, top + height / 2));
};

for (const viewport of [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test.beforeEach(async ({ page }) => {
      await openMainMenu(page);
    });

    test('GO-1 o menu cobre a tela com fundo opaco', async ({ page }) => {
      expect(await titleMenu(page).boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
      const style = await titleMenu(page).evaluate((el) => {
        const { backgroundColor, opacity } = getComputedStyle(el);
        return { backgroundColor, opacity };
      });
      expect(style).toEqual({ backgroundColor: 'rgb(14, 11, 16)', opacity: '1' });
    });

    test('GO-2 nada do MainMenu fora do menu fica por cima ou clicável', async ({ page }) => {
      // Grade de pontos na tela inteira, mais a etiqueta que fica atrás do menu.
      const badge = (await page.getByText('BLOODMAGE 1995', { exact: true }).boundingBox())!;
      const points = [{ x: badge.x + badge.width / 2, y: badge.y + badge.height / 2 }];
      for (let column = 0; column <= 10; column++) {
        for (let row = 0; row <= 10; row++) {
          points.push({
            x: 1 + (column * (viewport.width - 2)) / 10,
            y: 1 + (row * (viewport.height - 2)) / 10,
          });
        }
      }
      const outside = await titleMenu(page).evaluate(
        (menu, all) => all.filter(({ x, y }) => !menu.contains(document.elementFromPoint(x, y))),
        points,
      );
      expect(outside).toEqual([]);
    });

    test('GO-3 os botões de jogar ficam na coluna esquerda e os outros na direita', async ({ page }) => {
      for (const button of await titleMenu(page).getByRole('button').all()) {
        const name = (await button.getAttribute('aria-label')) ?? (await button.innerText());
        if (name === 'Fechar') continue;
        const box = (await button.boundingBox())!;
        if (PLAY.includes(name)) {
          expect(box.x + box.width, name).toBeLessThanOrEqual(viewport.width / 2);
          expect(box.height, name).toBeGreaterThanOrEqual(56);
        } else {
          expect(box.x, name).toBeGreaterThanOrEqual(viewport.width / 2);
        }
      }
    });

    test('GO-4 Recordes aparece uma única vez', async ({ page }) => {
      await expect(titleMenu(page).getByText(/recordes/i)).toHaveCount(1);
    });

    test('GO-5 cada botão mede pelo menos 48x48 px', async ({ page }) => {
      const buttons = titleMenu(page).getByRole('button');
      await expect(buttons).toHaveCount(11);
      for (const button of await buttons.all()) {
        const box = (await button.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      }
    });

    test('GO-6 título e botões têm contraste de 4,5:1 ou mais', async ({ page }) => {
      const ratios = await titleMenu(page).locator('h2, button').evaluateAll(contrastRatios);
      expect(ratios).toHaveLength(12);
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    test('GO-7 os botões de jogar e o X aparecem sem rolagem', async ({ page }) => {
      for (const name of [...PLAY, 'Fechar']) {
        const button = titleMenu(page).getByRole('button', { name, exact: true });
        await expect(button).toBeInViewport({ ratio: 1 });
        expect(await button.evaluate(isOnTop), name).toBe(true);
      }
    });

    test('GO-8 o X volta à tela inicial', async ({ page }) => {
      await clickMenu(page, 'Fechar');

      await expect(titleMenu(page)).toHaveCount(0);
    });
  });
}
