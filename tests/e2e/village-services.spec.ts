/** Serviços da vila (VIL-01): cura, armadura e arma valem na partida depois de fechar o diálogo. */
import { existsSync } from 'node:fs';
import { chromium, test, expect, type Page } from '@playwright/test';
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

const HP = 40;
const PRESTIGE_HP = 16; // 2 selos de 8: o máximo efetivo fica diferente do base

/** Arcade pela store, jogador invulnerável, ferido e sem aflições. */
async function startWounded(page: Page): Promise<void> {
  await page.goto('/?frame=0');
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await page.evaluate(() => {
    const store = (window as unknown as GameWindow).useGameStore;
    store.getState().setGameMode('arcade');
    store.getState().setGameState('playing');
  });
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
  await page.evaluate((hp) => {
    const { gameScene, useGameStore: store } = window as unknown as GameWindow;
    const { prestige } = store.getState();
    store.setState({ prestige: { ...prestige, seals: { ...prestige.seals, dark_vitality: 2 } } });
    for (const type of ['bleeding', 'poison', 'infection'] as const) store.getState().setStatusCondition(type, false);
    // Sem inimigos: abate dá XP, saque e hit-stop, que mudariam os valores medidos.
    gameScene!.pendingEnemySpawns = [];
    gameScene!.enemiesGroup.clear(true, true);
    Object.assign(gameScene!.player, { isInvulnerable: true, invulnerableTimer: 1e9 });
    Object.assign(gameScene!.player.stats, { hp, mana: 10 });
  }, HP);
  await advance(page);
}

/** Espera 30 quadros do jogo, com a simulação liberada. */
async function advance(page: Page): Promise<void> {
  const start = await page.evaluate(() => (window as unknown as GameWindow).gameScene!.game.loop.frame);
  await page.waitForFunction(
    (from) => (window as unknown as GameWindow).gameScene!.game.loop.frame >= from + 30,
    start,
    { timeout: 30_000 },
  );
  expect(await page.evaluate(() => (window as unknown as GameWindow).gameScene!.isPaused)).toBe(false);
}

async function openNpc(page: Page, npc: 'cleric' | 'blacksmith', bloodCrystals: number): Promise<void> {
  await page.evaluate(
    ([type, crystals]) => {
      const store = (window as unknown as GameWindow).useGameStore;
      store.setState({ bloodCrystals: crystals });
      store.getState().setActiveNPC(type);
    },
    [npc, bloodCrystals] as const,
  );
}

async function closeAndAdvance(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'ENCERRAR DIÁLOGO' }).click();
  await advance(page);
}

const readStats = (page: Page) =>
  page.evaluate(() => {
    const { gameScene, useGameStore: store } = window as unknown as GameWindow;
    const pick = ({ hp, maxHp, mana, maxMana, damageMultiplier }: GameScene['player']['stats']) => ({
      hp, maxHp, mana, maxMana, damageMultiplier,
    });
    return {
      player: pick(gameScene!.player.stats),
      store: pick(store.getState().playerStats),
      crystals: store.getState().bloodCrystals,
    };
  });

test.beforeEach(({ page }) => startWounded(page));

test('VS-1 VS-3 a cura do clérigo continua valendo após o diálogo', async ({ page }) => {
  await openNpc(page, 'cleric', 0);
  await page.getByRole('button', { name: /Restaurar HP & Mana/ }).click();
  await closeAndAdvance(page);

  const { player, store } = await readStats(page);
  expect(store).toMatchObject({ hp: store.maxHp + PRESTIGE_HP, mana: store.maxMana });
  expect(player).toEqual(store);
});

test('VS-2 VS-3 a armadura continua valendo após o diálogo e custa 50 cristais', async ({ page }) => {
  const before = await readStats(page);
  await openNpc(page, 'blacksmith', 100);
  await page.getByRole('button', { name: /Upgrade de Armadura/ }).click();
  await closeAndAdvance(page);

  const { player, store, crystals } = await readStats(page);
  expect(store).toMatchObject({ hp: HP + 20, maxHp: before.store.maxHp + 20 });
  expect(player).toMatchObject({ hp: HP + 20, maxHp: before.store.maxHp + 20 });
  expect(crystals).toBe(50);
});

test('VS-5 a melhoria de arma continua valendo após o diálogo e custa 50 cristais', async ({ page }) => {
  const before = await readStats(page);
  await openNpc(page, 'blacksmith', 100);
  await page.getByRole('button', { name: /Upgrade de Arma \(/ }).click();
  await closeAndAdvance(page);

  const { player, store, crystals } = await readStats(page);
  expect(store.damageMultiplier).toBeCloseTo(before.store.damageMultiplier + 0.1, 5);
  expect(player.damageMultiplier).toBeCloseTo(before.store.damageMultiplier + 0.1, 5);
  expect(crystals).toBe(50);
});

test('VS-4 com menos de 50 cristais o ferreiro fica desabilitado', async ({ page }) => {
  await openNpc(page, 'blacksmith', 49);
  const armor = page.getByRole('button', { name: /Upgrade de Armadura/ });
  const weapon = page.getByRole('button', { name: /Upgrade de Arma \(/ });
  await expect(armor).toBeDisabled();
  await expect(weapon).toBeDisabled();

  await openNpc(page, 'blacksmith', 50);
  await expect(armor).toBeEnabled();
  await expect(weapon).toBeEnabled();
});
