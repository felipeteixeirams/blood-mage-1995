/**
 * Menu principal por nome. O menu é desenhado no canvas (sem nome acessível):
 * este é o único lugar com as coordenadas da TitleScene (960x540).
 */
import { expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../../src/store/gameStore';

type GameWindow = Window & { useGameStore: typeof useGameStore };
type StoreState = ReturnType<typeof useGameStore.getState>;

/** Cópia de `BASE_W`/`BASE_H` da TitleScene (importá-la traria o Phaser para o Node). */
const TITLE_SIZE = { width: 960, height: 540 };

const BUTTONS = {
  CONTINUAR: { x: 148, y: 478 },
  CAMPANHA: { x: 360, y: 478 },
  ARCADE: { x: 600, y: 478 },
  'OPÇÕES': { x: 812, y: 478 },
  RECORDES: { x: 884, y: 76 },
};

/** Itens do submenu: `clickMenu` abre `OPÇÕES` antes de clicar neles. */
const SUBMENU = {
  'ÁRVORE DE TALENTOS': { x: 480, y: 182 },
  'BESTIÁRIO & LORE': { x: 480, y: 230 },
  CONQUISTAS: { x: 480, y: 278 },
  AJUSTES: { x: 480, y: 374 },
  VOLTAR: { x: 480, y: 422 },
};

export type MenuName = keyof typeof BUTTONS | keyof typeof SUBMENU;

const readStore = <T>(page: Page, select: (state: StoreState) => T): Promise<T> =>
  page.evaluate(
    (source) =>
      new Function('state', `return (${source})(state)`)(
        (window as unknown as GameWindow).useGameStore.getState(),
      ) as T,
    select.toString(),
  );

const isPlaying = async (page: Page) => (await readStore(page, (s) => s.gameState)) === 'playing';
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

/** Efeito observável de cada ação. `OPÇÕES` e `VOLTAR` só mudam o canvas. */
const EFFECTS: Partial<Record<MenuName, (page: Page) => Promise<boolean>>> = {
  CONTINUAR: isPlaying,
  ARCADE: isPlaying,
  CAMPANHA: async (page) =>
    (await isPlaying(page)) || (await page.getByRole('heading', { name: 'Recomeçar Campanha' }).isVisible()),
  RECORDES: (page) => dialog(page, 'Salão de Recordes do Bloodmage 1995').isVisible(),
  AJUSTES: (page) => dialog(page, 'Configurações do Bloodmage 1995').isVisible(),
  'ÁRVORE DE TALENTOS': (page) => readStore(page, (s) => s.isTalentsOpen),
  'BESTIÁRIO & LORE': (page) => readStore(page, (s) => s.isBestiaryOpen),
  CONQUISTAS: (page) => readStore(page, (s) => s.isAchievementsOpen),
};

/** Carrega o jogo e espera a splash sair e o canvas do menu aparecer. */
export async function openMainMenu(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTitle('Alternar Áudio')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('canvas')).toBeVisible();
}

/** Ponto da página onde está uma coordenada da TitleScene. */
async function pagePoint(page: Page, { x, y }: { x: number; y: number }): Promise<{ x: number; y: number }> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('canvas do menu sem caixa');
  return { x: box.x + (x / TITLE_SIZE.width) * box.width, y: box.y + (y / TITLE_SIZE.height) * box.height };
}

async function clickCanvas(page: Page, target: { x: number; y: number }): Promise<void> {
  const { x, y } = await pagePoint(page, target);
  await page.mouse.click(x, y);
}

/**
 * Espera o menu aceitar o ponteiro no lugar certo. Logo depois de o canvas aparecer, o Phaser
 * ainda usa a posição antiga dele e um clique em um botão aciona outro. O cursor de mão sobre o
 * troféu (sem efeito colateral) prova que os botões existem e que o mapeamento está certo.
 */
async function waitMenuReady(page: Page): Promise<void> {
  await expect(async () => {
    await page.mouse.move(1, 1);
    const { x, y } = await pagePoint(page, BUTTONS.RECORDES);
    await page.mouse.move(x, y);
    const cursor = await page.locator('canvas').evaluate((canvas) => canvas.style.cursor, undefined, { timeout: 1_000 });
    expect(cursor).toBe('pointer');
  }).toPass({ timeout: 30_000 });
}

/**
 * Aciona um botão do menu pelo nome e repete o clique até o efeito aparecer
 * (o botão só existe depois do `create()` da TitleScene).
 * `OPÇÕES` e `VOLTAR` não têm efeito observável: um clique, sem confirmação.
 */
export async function clickMenu(page: Page, name: MenuName): Promise<void> {
  const click = async () => {
    if (name in SUBMENU) {
      // Com o submenu já aberto, o véu engole este clique (não o fecha).
      await clickCanvas(page, BUTTONS['OPÇÕES']);
      await page.waitForTimeout(300);
      await clickCanvas(page, SUBMENU[name as keyof typeof SUBMENU]);
    } else {
      await clickCanvas(page, BUTTONS[name as keyof typeof BUTTONS]);
    }
  };

  // `VOLTAR` supõe o submenu possivelmente aberto, que encobre o troféu.
  if (name !== 'VOLTAR') await waitMenuReady(page);

  const effect = EFFECTS[name];
  if (!effect) return click();

  await expect(async () => {
    if (!(await effect(page))) await click();
    await expect.poll(() => effect(page), { timeout: 3_000 }).toBe(true);
  }).toPass({ timeout: 30_000 });
}
