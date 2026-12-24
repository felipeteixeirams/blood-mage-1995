/**
 * Fumaça de uma partida (TEC-17).
 *
 * Roteiros no Chromium: Arcade, ataque básico, troca de andar (Arcade e Campanha), morte, inventário e pausa.
 * Usa só o que o jogo já expõe: `window.useGameStore` e `window.gameScene`.
 * Todo `pageerror` reprova o teste (fixture automática `pageErrors`).
 *
 * Outros cartões estendem este arquivo: reaproveite os helpers abaixo.
 */
import { existsSync } from 'node:fs';
import { chromium, test as base, expect, type Page } from '@playwright/test';
import type { useGameStore } from '../../src/store/gameStore';
import type { Enemy } from '../../src/game/objects/Enemy';
import type { GameScene } from '../../src/game/scenes/GameScene';

type GameWindow = Window & {
  useGameStore: typeof useGameStore;
  gameScene: GameScene | null;
};

/** Cópia de `BASE_W`/`BASE_H` da TitleScene (importá-la traria o Phaser para o Node). */
const TITLE_SIZE = { width: 960, height: 540 };
/** Centro dos botões "ARCADE" e "CAMPANHA", desenhados no canvas pela TitleScene. */
const ARCADE_BADGE = { x: TITLE_SIZE.width / 2 + 120, y: TITLE_SIZE.height - 62 };
const CAMPAIGN_BADGE = { x: TITLE_SIZE.width / 2 - 120, y: TITLE_SIZE.height - 62 };

/** Chromium pré-instalado de ambientes que não baixam o navegador da versão do projeto. */
const SYSTEM_CHROMIUM = '/opt/pw-browsers/chromium';

const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await use(errors);
      expect(errors, 'pageerror durante o roteiro').toEqual([]);
    },
    { auto: true },
  ],
});

// Só entra em cena quando o navegador do próprio Playwright não está instalado.
if (!existsSync(chromium.executablePath()) && existsSync(SYSTEM_CHROMIUM)) {
  test.use({ launchOptions: { executablePath: SYSTEM_CHROMIUM } });
}

/** Carrega o jogo e espera a splash sair e o canvas do menu aparecer. */
async function openMainMenu(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTitle('Alternar Áudio')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('DOS.V 6.66')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('canvas')).toBeVisible();
}

function readGameState(page: Page): Promise<string> {
  return page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().gameState);
}

/** Quadro atual do loop da partida; -1 se não há cena de jogo. */
function readFrame(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as GameWindow).gameScene?.game.loop.frame ?? -1);
}

/** Falha se `game.loop.frame` não avançar `frames` quadros (jogo travado). */
async function expectFramesAdvancing(page: Page, frames = 60): Promise<void> {
  const start = await readFrame(page);
  expect(start, 'há uma partida em andamento').toBeGreaterThanOrEqual(0);
  await expect
    .poll(() => readFrame(page), { message: 'game.loop.frame parou de avançar', timeout: 30_000 })
    .toBeGreaterThan(start + frames);
}

/** Carrega o jogo e entra numa partida pelo menu. */
async function startMatch(page: Page, badge: { x: number; y: number }): Promise<void> {
  await openMainMenu(page);
  await enterMatch(page, badge);
}

/** Do menu já aberto, clica no botão do modo e espera o jogador existir e o loop rodar. */
async function enterMatch(page: Page, badge: { x: number; y: number }): Promise<void> {
  const canvas = page.locator('canvas');
  // O botão só existe depois do create() da TitleScene: repete o clique até pegar.
  await expect(async () => {
    if ((await readGameState(page)) !== 'playing') {
      const box = await canvas.boundingBox();
      if (!box) throw new Error('canvas do menu sem caixa');
      await page.mouse.click(
        box.x + (badge.x / TITLE_SIZE.width) * box.width,
        box.y + (badge.y / TITLE_SIZE.height) * box.height,
      );
    }
    expect(await readGameState(page)).toBe('playing');
  }).toPass({ timeout: 30_000 });
  await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
    timeout: 60_000,
  });
  await expectFramesAdvancing(page, 30);
}

const startArcade = (page: Page): Promise<void> => startMatch(page, ARCADE_BADGE);

function readPlayerPosition(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(() => {
    const { player } = (window as unknown as GameWindow).gameScene!;
    return { x: player.x, y: player.y };
  });
}

/** Segura uma tecla até o jogador se deslocar mais que `minDistance` px. */
async function holdUntilMoved(page: Page, key: string, minDistance = 20): Promise<boolean> {
  const start = await readPlayerPosition(page);
  await page.keyboard.down(key);
  try {
    await expect
      .poll(
        async () => {
          const now = await readPlayerPosition(page);
          return Math.hypot(now.x - start.x, now.y - start.y);
        },
        { timeout: 5_000 },
      )
      .toBeGreaterThan(minDistance);
    return true;
  } catch {
    return false;
  } finally {
    await page.keyboard.up(key);
  }
}

/** Abre o portal de descida sob o jogador: a troca ocorre no próximo `update`. */
async function descendFloor(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = (window as unknown as GameWindow).gameScene!;
    const { dungeonFlow } = scene as unknown as {
      dungeonFlow: { revealDescentPortal(x: number, y: number): void };
    };
    dungeonFlow.revealDescentPortal(scene.player.x, scene.player.y);
  });
}

function readFloorDepth(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as GameWindow).gameScene?.currentFloorDepth ?? -1);
}

/** Desce um andar pelo portal e espera o jogo desenhar o andar novo. */
async function descendAndRender(page: Page): Promise<void> {
  const depth = await readFloorDepth(page);
  await descendFloor(page);
  await expect.poll(() => readFloorDepth(page), { timeout: 30_000 }).toBe(depth + 1);
  await expectFramesAdvancing(page, 10);
}

/** Contagem do que o andar mantém vivo na cena. */
function readFloorObjects(page: Page) {
  return page.evaluate(() => {
    const scene = (window as unknown as GameWindow).gameScene!;
    const strayTorches = scene.lightSprites.filter(
      (t) =>
        // Tochas de porta ficam na parede, 6 px para fora da sala.
        !scene.rooms.some((r) => t.x >= r.x - 6 && t.x <= r.x + r.width && t.y >= r.y - 6 && t.y <= r.y + r.height),
    );
    return {
      total: scene.children.length,
      traps: scene.spikeTrapsGroup.getLength(),
      barrels: scene.barrelsGroup.getLength(),
      torches: scene.lightSprites.length,
      strayTorches: strayTorches.length,
    };
  });
}

/** Sai da partida como o jogador: ESC, SAIR e o menu de volta. */
async function exitToMenu(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'SAIR' }).click({ timeout: 15_000 });
  await expect(page.getByTitle('Alternar Áudio')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('canvas')).toHaveCount(1);
}

type MatchWindow = GameWindow & { __match: { scene: GameScene; game: GameScene['game']; destroyed: number } };

/** Guarda a partida atual e conta quantas vezes o Phaser destrói o jogo dela. */
async function trackMatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as MatchWindow;
    const scene = w.gameScene!;
    const match = { scene, game: scene.game, destroyed: 0 };
    match.game.events.once('destroy', () => match.destroyed++);
    w.__match = match;
  });
}

/** Estado, depois da saída, da partida guardada por `trackMatch`. */
function readTrackedMatch(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as MatchWindow;
    const { scene, game, destroyed } = w.__match;
    return {
      destroyed,
      // Ausente dos tipos do Phaser.
      pendingDestroy: (game as unknown as { pendingDestroy: boolean }).pendingDestroy,
      textures: Object.keys(game.textures.list).length,
      sceneStatus: scene.sys.settings.status,
      // Só booleanos: devolver a cena serializaria o jogo inteiro.
      tornDown: scene.virtualJoystick === null && scene.lightingSystem === null,
      released: w.gameScene === null,
    };
  });
}

/** `Phaser.Scenes.DESTROYED` (importar o Phaser não funciona no Node). */
const SCENE_DESTROYED = 9;
const DESTROYED_MATCH = {
  destroyed: 1,
  pendingDestroy: false,
  textures: 0,
  sceneStatus: SCENE_DESTROYED,
  tornDown: true,
  released: true,
};

/** Morte definitiva pelo caminho de dano do jogo, já sem os dois desmaios. */
async function killPlayer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { player } = (window as unknown as GameWindow).gameScene!;
    player.stats.knockoutCount = 2;
    player.stats.isUnconscious = false;
    player.isInvulnerable = false;
    player.takeDamage(player.stats.maxHp * 10);
  });
}

test.describe('fumaça de uma partida', () => {
  test('SM-1 Arcade abre e o jogador se move', async ({ page }) => {
    await startArcade(page);
    expect(await page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().gameMode)).toBe(
      'arcade',
    );

    // Uma parede pode bloquear um lado: basta um dos quatro funcionar.
    let moved = false;
    for (const key of ['d', 'a', 's', 'w']) {
      moved = await holdUntilMoved(page, key);
      if (moved) break;
    }
    expect(moved, 'o jogador andou com o teclado').toBe(true);
    await expectFramesAdvancing(page);
  });

  test('SM-2 SM-3 troca de andar mantém o loop avançando', async ({ page }) => {
    await startArcade(page);
    expect(await readFloorDepth(page)).toBe(1);

    await descendFloor(page);

    await expect.poll(() => readFloorDepth(page), { timeout: 30_000 }).toBe(2);
    await expectFramesAdvancing(page, 120);
  });

  test('TA-1 TA-3 TA-4 dez trocas de andar no Arcade sem travar nem acumular', async ({ page }) => {
    test.setTimeout(300_000);
    await startArcade(page);
    const first = await readFloorObjects(page);
    let second = first;

    for (let i = 0; i < 10; i++) {
      await descendAndRender(page);
      const floor = await readFloorObjects(page);
      if (i === 0) second = floor;
      expect(floor.torches).toBeGreaterThan(0);
      expect(floor.strayTorches, `tochas fora das salas no andar ${i + 2}`).toBe(0);
      // No máximo 6 salas comuns por andar: 6 espinhos e 4 barris em cada uma.
      expect(floor.traps).toBeLessThanOrEqual(36);
      expect(floor.barrels).toBeLessThanOrEqual(24);
      if (i === 8) {
        expect(await readFloorDepth(page)).toBe(10);
        expect(floor.total).toBeLessThanOrEqual(first.total * 1.2);
        // O andar 1 também carrega chunks vizinhos; o 2 é a base sem essa folga.
        expect(floor.total).toBeLessThanOrEqual(second.total * 1.2);
      }
    }
    await expectFramesAdvancing(page);
  });

  test('TA-2 Campanha percorre todas as zonas sem travar', async ({ page }) => {
    test.setTimeout(240_000);
    await startMatch(page, CAMPAIGN_BADGE);
    const readZone = () =>
      page.evaluate(() => (window as unknown as GameWindow).useGameStore.getState().campaignState.currentZone);
    expect(await readZone()).toBe('safe_house');

    for (const zone of ['gloomy_woods', 'fosso_chagas', 'catacumbas_martires', 'santuario_sangue']) {
      await descendAndRender(page);
      expect(await readZone()).toBe(zone);
    }
    await expectFramesAdvancing(page);
  });

  test('AB-1 AB-2 ataque básico fere o inimigo sem custar HP nem mana', async ({ page }) => {
    await startArcade(page);

    // Alvo parado a 120 px, sem parede; jogador invulnerável para isolar o custo do ataque.
    const before = await page.evaluate(() => {
      const scene = (window as unknown as GameWindow).gameScene!;
      const { player } = scene;
      const enemies = scene.enemiesGroup.getChildren() as Enemy[];
      const target = enemies.find((enemy) => enemy.active)!;
      const spot = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
        .map((angle) => ({ x: player.x + Math.cos(angle) * 120, y: player.y + Math.sin(angle) * 120 }))
        .find(({ x, y }) => scene.dungeonGenerator.hasLineOfSight(player.x, player.y, x, y))!;
      enemies.filter((enemy) => enemy !== target).forEach((enemy) => enemy.setActive(false).setVisible(false));
      target.updateEnemy = () => ({ attack: false, damage: 0 });
      target.tryDodgeProjectile = () => false;
      target.setVelocity(0, 0).setPosition(spot.x, spot.y);
      target.maxHp = target.hp = 100_000;
      player.isInvulnerable = true;
      (player as unknown as { invulnerableTimer: number }).invulnerableTimer = 600_000;
      (window as unknown as { __target: Enemy }).__target = target;
      return { hp: player.stats.hp, mana: player.stats.mana };
    });

    const readTargetHp = () => page.evaluate(() => (window as unknown as { __target: Enemy }).__target.hp);
    await expect.poll(readTargetHp, { message: 'o alvo perdeu HP', timeout: 20_000 }).toBeLessThan(99_900);

    const after = await page.evaluate(() => {
      const { hp, mana } = (window as unknown as GameWindow).gameScene!.player.stats;
      return { hp, mana };
    });
    expect(after).toEqual(before);
  });

  test('AB-4 inimigo à distância continua disparando no andar seguinte', async ({ page }) => {
    await startArcade(page);

    // Tudo num só evaluate, com o loop parado: só os quadros do roteiro contam.
    const shots = await page.evaluate(() => {
      const scene = (window as unknown as GameWindow).gameScene!;
      scene.game.loop.stop();
      const flow = (scene as unknown as { dungeonFlow: { advanceToNextFloor(): void } }).dungeonFlow;
      flow.advanceToNextFloor();

      const shooter = (scene.enemiesGroup.getChildren() as Enemy[]).find((enemy) => enemy.active)!;
      shooter.aiState = 'combat';
      shooter.updateEnemy = () => ({ attack: true, attackType: 'ranged', damage: 1 });
      const before = scene.enemyProjectilesGroup.countActive();
      for (let i = 1; i <= 5; i++) scene.update(scene.time.now + i * 16, 16);
      return { floor: scene.currentFloorDepth, before, fired: scene.enemyProjectilesGroup.countActive() };
    });

    expect(shots).toMatchObject({ floor: 2, before: 0 });
    expect(shots.fired).toBeGreaterThanOrEqual(5);
  });

  test('SM-1 morte mostra a tela de fim e volta ao menu', async ({ page }) => {
    await startArcade(page);

    await killPlayer(page);

    // RN-2: no Arcade não há renascimento.
    const newMatch = page.getByRole('button', { name: 'NOVA PARTIDA' });
    await expect(page.getByRole('button', { name: /RENASCER NA VILA/ })).toHaveCount(0);
    const mainMenu = page.getByRole('button', { name: 'MENU PRINCIPAL' });
    await expect(newMatch).toBeVisible({ timeout: 30_000 });
    await expect(mainMenu).toBeVisible();

    await mainMenu.click();

    await expect(newMatch).toBeHidden();
    await expect(page.getByTitle('Alternar Áudio')).toBeVisible({ timeout: 30_000 });
    expect(await readGameState(page)).toBe('menu');
  });

  test('RN-3 "Nova partida" troca o jogo e fecha a tela de morte', async ({ page }) => {
    await startArcade(page);
    await trackMatch(page);
    await killPlayer(page);
    const newMatch = page.getByRole('button', { name: 'NOVA PARTIDA' });

    await newMatch.click({ timeout: 30_000 });

    await expect(newMatch).toBeHidden();
    await expect.poll(() => readTrackedMatch(page), { timeout: 15_000 }).toMatchObject({ destroyed: 1, tornDown: true });
    await page.waitForFunction(() => Boolean((window as unknown as GameWindow).gameScene?.player?.body), null, {
      timeout: 60_000,
    });
    await expectFramesAdvancing(page);
    await expect(page.locator('canvas')).toHaveCount(1);
    expect(await readGameState(page)).toBe('playing');
    await expect(newMatch).toBeHidden();
  });

  test('RN-1 RN-4 RN-5 RN-8 renascer na Safe House, voltar à zona da morte e recuperar o corpo', async ({ page }) => {
    test.setTimeout(240_000);
    await startMatch(page, CAMPAIGN_BADGE);
    await descendAndRender(page);
    await descendAndRender(page);
    await page.evaluate(() => {
      const w = window as unknown as GameWindow;
      w.useGameStore.getState().equipItem({ id: 'smoke_blade', type: 'weapon', name: 'Lâmina', stats: {} } as never);
      const { player } = w.gameScene!;
      const enemy = (w.gameScene!.enemiesGroup.getChildren() as Enemy[]).find((e) => e.active)!;
      player.setPosition(enemy.x, enemy.y);
    });
    await trackMatch(page);
    await killPlayer(page);
    const respawn = page.getByRole('button', { name: /RENASCER NA VILA/ });

    await respawn.click({ timeout: 30_000 });

    await expect(respawn).toBeHidden();
    const readRun = () =>
      page.evaluate(() => {
        const w = window as unknown as GameWindow;
        const scene = w.gameScene!;
        const { gameState, campaignState, playerStats, equipment } = w.useGameStore.getState();
        const corpses = (scene.scavengeablesGroup.getChildren() as unknown as { scavengeType: string; x: number; y: number }[])
          .filter((s) => s.scavengeType === 'player_corpse')
          .map(({ x, y }) => ({ x, y }));
        return {
          gameState,
          zone: campaignState.currentZone,
          fullHp: scene.player.stats.hp === scene.player.getEffectiveMaxHp(),
          frozen: scene.isPaused || scene.physics.world.isPaused,
          pending: playerStats.droppedCorpse.hasDroppedCorpse,
          weapon: equipment.weapon?.id ?? null,
          corpses,
        };
      });
    expect(await readRun()).toEqual({
      gameState: 'playing',
      zone: 'safe_house',
      fullHp: true,
      frozen: false,
      pending: true,
      weapon: null,
      corpses: [],
    });
    expect(await readTrackedMatch(page)).toMatchObject({ destroyed: 0, released: false });
    let moved = false;
    for (const key of ['d', 'a', 's', 'w']) moved ||= await holdUntilMoved(page, key);
    expect(moved, 'o jogador anda depois de renascer').toBe(true);

    const depth = await readFloorDepth(page);
    await descendFloor(page);
    await expect.poll(async () => (await readRun()).zone, { timeout: 30_000 }).toBe('fosso_chagas');
    await expectFramesAdvancing(page, 10);
    expect(await readFloorDepth(page)).toBe(depth);
    const back = await readRun();
    expect(back).toMatchObject({ pending: true, weapon: null });
    expect(back.corpses).toHaveLength(1);

    const buried = await page.evaluate(({ x, y }) => {
      const scene = (window as unknown as GameWindow).gameScene!;
      return scene.physics.overlapRect(x - 10, y - 12, 20, 24, false, true).filter((body) =>
        scene.wallsGroup.contains((body as Phaser.Physics.Arcade.StaticBody).gameObject as never),
      ).length;
    }, back.corpses[0]);
    expect(buried, 'paredes sobre o corpo').toBe(0);

    await page.evaluate(({ x, y }) => {
      const scene = (window as unknown as GameWindow).gameScene!;
      scene.player.isInvulnerable = true;
      (scene.player as unknown as { invulnerableTimer: number }).invulnerableTimer = 600_000;
      scene.player.setPosition(x, y);
    }, back.corpses[0]);
    await expect(async () => {
      await page.keyboard.press('e', { delay: 80 });
      await expect.poll(async () => (await readRun()).pending, { timeout: 8_000 }).toBe(false);
    }).toPass({ timeout: 40_000 });
    expect((await readRun()).weapon).toBe('smoke_blade');
  });

  test('SM-1 inventário abre durante a partida', async ({ page }) => {
    await startArcade(page);

    await page.keyboard.press('i');

    await expect(page.getByRole('heading', { name: 'INVENTÁRIO & RELÍQUIAS MÍSTICAS' })).toBeVisible({
      timeout: 30_000,
    });
    await expectFramesAdvancing(page);
  });

  test('PA-1 PA-2 pausa e janelas congelam a partida; ao fechar, ela continua', async ({ page }) => {
    test.setTimeout(180_000);
    await startArcade(page);

    const windows = ['pausa', 'inventário', 'nível', 'ajustes rápidos'] as const;
    for (const name of windows) {
      // Abre com um inimigo colado no jogador, no meio do golpe, e um projétil no ar.
      await page.evaluate((opened) => {
        const w = window as unknown as GameWindow;
        const scene = w.gameScene!;
        const store = w.useGameStore.getState();
        const { player } = scene;
        player.stats.hp = player.stats.maxHp;
        player.isInvulnerable = false;
        const enemy = (scene.enemiesGroup.getChildren() as Enemy[]).find((e) => e.active)!;
        enemy.setPosition(player.x + 20, player.y).setVelocity(-40, 0);
        enemy.startWindup(scene.time.now, 500, 'melee', { x: player.x, y: player.y });
        player.pendingBoltShot = true;
        player.triggerDash();
        if (opened === 'pausa') store.setGameState('paused');
        else if (opened === 'inventário') store.setInventoryOpen(true);
        else if (opened === 'nível') store.setLevelUpData({ level: 2, choices: [] });
        else store.setQuickSettingsOpen(true);
      }, name);
      await expectFramesAdvancing(page, 2);

      const readSimulation = () =>
        page.evaluate(() => {
          const scene = (window as unknown as GameWindow).gameScene!;
          const { player } = scene;
          const place = ({ x, y }: { x: number; y: number }) => [x, y];
          const enemies = scene.enemiesGroup.getChildren() as Enemy[];
          return {
            hp: player.stats.hp,
            player: place(player),
            dash: player.getDashCooldownRemaining(),
            nova: player.getCooldownRemaining('hellfire_nova'),
            enemies: enemies.map((e) => [...place(e), e.hp, e.attackPhase]),
            projectiles: [scene['playerProjectilesGroup'], scene.enemyProjectilesGroup].map((group) =>
              (group.getChildren() as unknown as { x: number; y: number }[]).map(place),
            ),
            clock: scene.time.now,
            tweens: scene.tweens.getTweens().map((t) => (t as Phaser.Tweens.Tween).totalElapsed),
          };
        });
      const before = await readSimulation();
      expect(before.dash, `esquiva em recarga (${name})`).toBeGreaterThan(0);
      await page.waitForTimeout(4_000);
      expect(await readSimulation(), `partida parada com ${name}`).toEqual(before);

      await page.evaluate(() => {
        const store = (window as unknown as GameWindow).useGameStore.getState();
        store.setGameState('playing');
        store.setInventoryOpen(false);
        store.setLevelUpData(null);
        store.setQuickSettingsOpen(false);
      });
      await expect
        .poll(async () => (await readSimulation()).dash, { message: `a recarga volta a correr (${name})` })
        .toBeLessThan(before.dash);
      const after = await readSimulation();
      expect(after.clock - before.clock, `o relógio não salta a pausa (${name})`).toBeLessThan(3_000);
      // A próxima janela precisa da esquiva pronta.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const w = window as unknown as GameWindow;
              if (w.useGameStore.getState().levelUpData) w.useGameStore.getState().setLevelUpData(null);
              w.gameScene!.player.stats.hp = w.gameScene!.player.stats.maxHp;
              return w.gameScene!.player.getDashCooldownRemaining();
            }),
          { timeout: 15_000 },
        )
        .toBeLessThanOrEqual(0);
    }
  });

  test('PA-3 XP de dois níveis abre duas escolhas em sequência', async ({ page }) => {
    await startArcade(page);
    const levels = await page.evaluate(() => {
      const { player } = (window as unknown as GameWindow).gameScene!;
      const first = player.stats.level + 1;
      player.stats.currentXp = 0;
      player.addXp(player.stats.nextLevelXp + Math.floor(player.stats.nextLevelXp * 1.4));
      return [first, first + 1];
    });

    for (const level of levels) {
      await expect(page.getByText(`NÍVEL ${level} ALCANÇADO`)).toBeVisible({ timeout: 30_000 });
      await page.locator('[data-gamepad-index="0"]').click();
    }
    await expect(page.getByRole('heading', { name: 'RITUAL DE EVOLUÇÃO' })).toBeHidden();
    await expectFramesAdvancing(page);
    expect(await page.evaluate(() => (window as unknown as GameWindow).gameScene!.isPaused)).toBe(false);
  });

  test('PD-1 sair da partida destrói o jogo e limpa a cena', async ({ page }) => {
    await startArcade(page);
    await trackMatch(page);

    await exitToMenu(page);

    await expect.poll(() => readTrackedMatch(page), { timeout: 15_000 }).toEqual(DESTROYED_MATCH);
  });

  test('PD-1 morrer mantém o jogo; sair da tela de morte o destrói e limpa a cena', async ({ page }) => {
    await startArcade(page);
    await trackMatch(page);

    await killPlayer(page);

    const mainMenu = page.getByRole('button', { name: 'MENU PRINCIPAL' });
    await expect(mainMenu).toBeVisible({ timeout: 30_000 });
    expect(await readGameState(page)).toBe('dead');
    await expectFramesAdvancing(page, 10);
    expect(await readTrackedMatch(page)).toMatchObject({ destroyed: 0, released: false });

    await mainMenu.click();
    await expect.poll(() => readTrackedMatch(page), { timeout: 15_000 }).toEqual(DESTROYED_MATCH);
  });

  test('PD-1 com o loop parado a saída também destrói o jogo', async ({ page }) => {
    await startArcade(page);
    await trackMatch(page);
    await page.evaluate(() => (window as unknown as MatchWindow).__match.game.loop.stop());

    await exitToMenu(page);

    await expect.poll(() => readTrackedMatch(page), { timeout: 15_000 }).toEqual(DESTROYED_MATCH);
  });

  test('PD-2 vinte ciclos menu e partida sem aviso de contexto WebGL', async ({ page }) => {
    test.setTimeout(600_000);
    const warnings: string[] = [];
    page.on('console', (message) => {
      if (/webgl context|too many active webgl/i.test(message.text())) warnings.push(message.text());
    });
    await openMainMenu(page);

    for (let i = 1; i <= 20; i++) {
      await enterMatch(page, ARCADE_BADGE);
      await exitToMenu(page);
      expect(warnings, `avisos até o ciclo ${i}`).toEqual([]);
    }
  });
});
