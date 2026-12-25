/** UI-02: Ajustes em React na tela real (SO-4, AJ-1, AJ-4, AJ-5, AJ-7, AJ-9). */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Locator, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import { clickMenu, openMainMenu, titleMenu } from './helpers/menu';

type GameWindow = Window & { useGameStore: typeof useGameStore };

const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

const modal = (page: Page) => page.getByRole('dialog', { name: 'Configurações do Bloodmage 1995' });
const list = (page: Page) => page.getByTestId('settings-list');

async function openSettings(page: Page) {
  await openMainMenu(page);
  await clickMenu(page, 'AJUSTES');
  // A entrada é um fade: só mede depois dele.
  await expect(modal(page)).toHaveCSS('opacity', '1');
}

const savedVolume = (page: Page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('bloodmage_1995_settings');
    return raw === null ? null : (JSON.parse(raw) as { sfxVolume: number }).sfxVolume;
  });

/** Elementos que estouram na horizontal. */
const overflowing = (root: Locator) =>
  root.evaluate((element) =>
    [element, ...element.querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth)
      .map((el) => `${el.tagName} ${el.textContent}: ${el.scrollWidth} > ${el.clientWidth}`),
  );

/** Pares de caixas que se cruzam: textos do cabeçalho, botões fixos, lista e, dentro dela, rótulos e controles. */
const intersections = (root: Locator) =>
  root.evaluate((element) => {
    const listEl = element.querySelector<HTMLElement>('[data-testid="settings-list"]')!;
    const fixed = [...element.querySelectorAll<HTMLElement>('header > *, footer > *')].filter((el) => el.offsetHeight > 0);
    const inside = [...listEl.querySelectorAll<HTMLElement>('h3, label, label + div > *')];
    const cross = (all: HTMLElement[]) =>
      all.flatMap((a, i) =>
        all.slice(i + 1).flatMap((b) => {
          const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
          const x = Math.min(p.right, q.right) - Math.max(p.left, q.left);
          const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
          return x > 0.5 && y > 0.5 ? [`${a.textContent} x ${b.textContent}`] : [];
        }),
      );
    return [...cross([...fixed, listEl]), ...cross(inside)];
  });

for (const viewport of [
  { width: 568, height: 320 },
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
]) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('AJ-4 só a lista rola; cabeçalho e barra ficam no lugar', async ({ page }) => {
      await openSettings(page);
      const fixed = modal(page).locator('header button, footer button');
      const boxes = () => fixed.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top));
      const before = await boxes();
      expect(before).toHaveLength(4);
      expect(await list(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

      await list(page).hover();
      await page.mouse.wheel(0, 5_000);

      await expect(page.getByRole('switch', { name: 'Mostrar Minimapa' })).toBeInViewport({ ratio: 1 });
      expect(await boxes()).toEqual(before);
      const scrolled = await modal(page).evaluate((root) =>
        [root, ...root.querySelectorAll('*')].filter((el) => el.scrollTop > 0).map((el) => el.getAttribute('data-testid')),
      );
      expect(scrolled).toEqual(['settings-list']);
    });

    for (const language of ['pt-BR', 'en-US'] as const) {
      test(`AJ-5 sem sobreposição nem texto estourando em ${language}`, async ({ page }) => {
        await openSettings(page);
        await modal(page).getByRole('button', { name: 'RESTAURAR PADRÕES' }).click();
        await page.evaluate((value) => {
          const { settings, updateSettings } = (window as unknown as GameWindow).useGameStore.getState();
          // Os textos mais longos de cada seletor.
          updateSettings({ ...settings, language: value, controlsMode: 'keyboard', contentIntensity: 'full' });
        }, language);
        await expect(modal(page).getByRole('status')).toHaveText(language === 'pt-BR' ? 'PADRÕES RESTAURADOS' : 'DEFAULTS RESTORED');
        await expect(list(page)).toContainText(language === 'pt-BR' ? 'Teclado & Gamepad' : 'Keyboard & Gamepad');

        expect(await overflowing(modal(page))).toEqual([]);
        expect(await intersections(modal(page))).toEqual([]);

        // AJ-2: caixas reais, não só a classe.
        const rows = await list(page).locator('label').evaluateAll((all) => all.map((el) => el.parentElement!.offsetHeight));
        expect(rows).toHaveLength(16);
        expect(Math.min(...rows)).toBeGreaterThanOrEqual(48);
        for (const button of await modal(page).locator('button').all()) {
          const box = (await button.boundingBox())!;
          expect(Math.min(box.width, box.height), await button.innerText()).toBeGreaterThanOrEqual(48);
        }

        // O modal inteiro cabe na tela.
        for (const button of await modal(page).locator('header button, footer button').all()) {
          await expect(button).toBeInViewport({ ratio: 1 });
        }
      });
    }
  });
}

test('SO-4 e AJ-1 arrastar com o mouse só grava ao soltar, mesmo fora do slider', async ({ page }) => {
  await openSettings(page);
  const slider = page.getByRole('slider', { name: 'Volume dos Efeitos (SFX)' });
  const box = (await slider.boundingBox())!;
  const before = await savedVolume(page);

  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height / 2, { steps: 5 });
  await page.mouse.move(box.x + box.width * 0.25, box.y + 200, { steps: 5 });
  const dragged = Number(await slider.inputValue());
  expect(dragged).toBeLessThan(0.4);
  expect(await savedVolume(page)).toBe(before);
  await page.mouse.up();

  expect(await savedVolume(page)).toBe(dragged);
});

test('AJ-1 as setas do teclado mudam o slider e gravam', async ({ page }) => {
  await openSettings(page);
  await page.getByRole('slider', { name: 'Volume dos Efeitos (SFX)' }).focus();
  await page.keyboard.press('ArrowLeft');
  expect(await savedVolume(page)).toBe(0.79);
});

test.describe('toque', () => {
  test.use({ hasTouch: true });

  test('AJ-1 um toque no slider grava o valor', async ({ page }) => {
    await page.goto('/?frame=0');
    await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 30_000 });
    await clickMenu(page, 'AJUSTES');
    await expect(modal(page)).toHaveCSS('opacity', '1');
    const slider = page.getByRole('slider', { name: 'Volume dos Efeitos (SFX)' });
    const box = (await slider.boundingBox())!;

    await page.touchscreen.tap(box.x + box.width * 0.3, box.y + box.height / 2);

    await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(0.4);
    expect(await savedVolume(page)).toBe(Number(await slider.inputValue()));
  });

  test('AJ-9 arrasto vertical sobre o slider rola a lista e não grava o volume', async ({ page }) => {
    await page.goto('/?frame=0');
    await expect(page.getByRole('button', { name: 'PRESSIONE PARA INICIAR' })).toBeVisible({ timeout: 30_000 });
    await clickMenu(page, 'AJUSTES');
    await expect(modal(page)).toHaveCSS('opacity', '1');
    const slider = page.getByRole('slider', { name: 'Volume dos Efeitos (SFX)' });
    const box = (await slider.boundingBox())!;
    const before = { value: await slider.inputValue(), saved: await savedVolume(page) };
    await slider.evaluate((el) => {
      for (const type of ['input', 'pointercancel']) {
        el.addEventListener(type, () => el.setAttribute(`data-${type}`, ''));
      }
    });

    // synthesizeScrollGesture não rola no headless; os eventos de toque, sim.
    const cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width * 0.2;
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let step = 1; step <= 10; step++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - step * 10 }] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    await expect(slider).toHaveAttribute('data-pointercancel', '');
    await expect.poll(() => list(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    // O toque chegou a mudar o valor antes de virar rolagem.
    await expect(slider).toHaveAttribute('data-input', '');
    await expect(slider).toHaveValue(before.value);
    expect(await savedVolume(page)).toBe(before.saved);
  });
});

for (const name of ['Voltar', 'SAIR', 'APLICAR'] as const) {
  test(`AJ-7 ${name} fecha e volta ao menu`, async ({ page }) => {
    await openSettings(page);

    await modal(page).getByRole('button', { name, exact: true }).click();

    await expect(modal(page)).toHaveCount(0);
    await expect(titleMenu(page)).toBeVisible();
  });
}

test('AJ-7 B fecha só os Ajustes, e o menu continua aberto', async ({ page }) => {
  // O Chromium headless não tem gamepad.
  await page.addInitScript(() => {
    const pad = {
      id: 'pad-falso',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.assign(window, { __pad: pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  await openSettings(page);
  const setB = (pressed: boolean) =>
    page.evaluate((value) => {
      (window as unknown as { __pad: { buttons: { pressed: boolean }[] } }).__pad.buttons[1].pressed = value;
    }, pressed);

  await setB(true);
  await expect(modal(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  await setB(false);

  await expect(titleMenu(page)).toBeVisible();
});
