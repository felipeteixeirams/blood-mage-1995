/** Menu principal por nome: tela inicial e menu são botões React com nome acessível. */
import { expect, type Locator, type Page } from '@playwright/test';
import type { useGameStore } from '../../../src/store/gameStore';

type GameWindow = Window & { useGameStore: typeof useGameStore };
type StoreState = ReturnType<typeof useGameStore.getState>;

export type MenuName =
  | 'CONTINUAR'
  | 'CAMPANHA'
  | 'ARCADE'
  | 'GRIMÓRIO'
  | 'AJUSTES'
  | 'TALENTOS'
  | 'BESTIÁRIO'
  | 'CONQUISTAS'
  | 'RECORDES'
  | 'VOLTAR'
  | 'Fechar';

/** Itens da segunda lista, atrás de GRIMÓRIO. */
const GRIMOIRE: readonly MenuName[] = ['TALENTOS', 'BESTIÁRIO', 'CONQUISTAS', 'RECORDES', 'VOLTAR'];

const readStore = <T>(page: Page, select: (state: StoreState) => T): Promise<T> =>
  page.evaluate(
    (source) =>
      new Function('state', `return (${source})(state)`)(
        (window as unknown as GameWindow).useGameStore.getState(),
      ) as T,
    select.toString(),
  );

/** O menu ignora toques logo após trocar de lista (toque duplo). */
const LIST_SWITCH_GUARD_MS = 400;

const isPlaying = async (page: Page) => (await readStore(page, (s) => s.gameState)) === 'playing';
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });

type Root = Pick<Page, 'getByRole'>;

export const startScreen = (root: Root): Locator => root.getByRole('button', { name: 'PRESSIONE PARA INICIAR' });
export const titleMenu = (root: Root): Locator => root.getByRole('dialog', { name: 'Menu principal' });

/** Efeito observável de cada ação. */
const EFFECTS: Partial<Record<MenuName, (page: Page) => Promise<boolean>>> = {
  CONTINUAR: isPlaying,
  ARCADE: isPlaying,
  CAMPANHA: async (page) =>
    (await isPlaying(page)) || (await page.getByRole('heading', { name: 'Recomeçar Campanha' }).isVisible()),
  RECORDES: (page) => dialog(page, 'Salão de Recordes do Bloodmage 1995').isVisible(),
  AJUSTES: (page) => dialog(page, 'Configurações do Bloodmage 1995').isVisible(),
  GRIMÓRIO: (page) => titleMenu(page).getByRole('button', { name: 'VOLTAR' }).isVisible(),
  TALENTOS: (page) => readStore(page, (s) => s.isTalentsOpen),
  BESTIÁRIO: (page) => readStore(page, (s) => s.isBestiaryOpen),
  CONQUISTAS: (page) => readStore(page, (s) => s.isAchievementsOpen),
  VOLTAR: (page) => titleMenu(page).getByRole('button', { name: 'GRIMÓRIO' }).isVisible(),
  Fechar: (page) => startScreen(page).isVisible(),
};

/** Carrega o jogo e espera a splash sair e a tela inicial aparecer. */
export async function openStartScreen(page: Page): Promise<void> {
  await page.goto('/');
  await expect(startScreen(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('canvas')).toBeVisible();
}

/** Da tela inicial (ou do menu já aberto) ao menu. */
export async function ensureMenuOpen(root: Root): Promise<void> {
  await expect(startScreen(root).or(titleMenu(root))).toBeVisible({ timeout: 30_000 });
  if (await startScreen(root).isVisible()) await startScreen(root).click();
  await expect(titleMenu(root)).toBeVisible();
}

/** Carrega o jogo e abre o menu. */
export async function openMainMenu(page: Page): Promise<void> {
  await openStartScreen(page);
  await ensureMenuOpen(page);
}

/** Aciona um botão do menu pelo nome e espera o efeito; itens do Grimório passam por GRIMÓRIO. */
export async function clickMenu(page: Page, name: MenuName): Promise<void> {
  await ensureMenuOpen(page);
  if (GRIMOIRE.includes(name)) {
    const grimoire = titleMenu(page).getByRole('button', { name: 'GRIMÓRIO', exact: true });
    if (await grimoire.isVisible()) {
      await grimoire.click();
      await page.waitForTimeout(LIST_SWITCH_GUARD_MS);
    }
  }
  await titleMenu(page).getByRole('button', { name, exact: true }).click();
  const effect = EFFECTS[name];
  if (effect) await expect.poll(() => effect(page), { timeout: 30_000 }).toBe(true);
  if (name === 'GRIMÓRIO' || name === 'VOLTAR') await page.waitForTimeout(LIST_SWITCH_GUARD_MS);
}
