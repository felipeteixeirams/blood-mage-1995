import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Ataque básico (Blood Bolt): Player, GameScene, PlayerSkillSystem e pool reais;
 * só o Phaser e o som são falsos. Os construtores de Player e GameScene exigem
 * uma cena de verdade, por isso o `Object.create`.
 */
vi.mock('phaser', () => {
  class Vector2 {
    constructor(public x = 0, public y = 0) {}
    set(x: number, y: number) { this.x = x; this.y = y; return this; }
    lengthSq() { return this.x * this.x + this.y * this.y; }
    length() { return Math.sqrt(this.lengthSq()); }
    normalize() {
      const len = this.length() || 1;
      return this.set(this.x / len, this.y / len);
    }
  }
  class Sprite {
    active = true;
    visible = true;
    rotation = 0;
    body: { velocity: { x: number; y: number }; reset: () => void } | null = {
      velocity: { x: 0, y: 0 },
      reset: () => undefined,
    };
    constructor(public scene: unknown, public x: number, public y: number) {}
    setActive(v: boolean) { this.active = v; return this; }
    setVisible(v: boolean) { this.visible = v; return this; }
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; }
    setRotation(r: number) { this.rotation = r; return this; }
    setVelocity(x: number, y: number) {
      if (!this.body) throw new Error('projétil destruído');
      this.body.velocity = { x, y };
      return this;
    }
    setTint() { return this; }
    clearTint() { return this; }
    destroy() { this.active = false; this.body = null; }
  }
  return {
    default: {
      Scene: class {},
      GameObjects: { Sprite, Container: class {}, Graphics: class {}, Image: class {} },
      Physics: { Arcade: { Sprite } },
      Math: { Vector2, Angle: { Between: (x1: number, y1: number, x2: number, y2: number) => Math.atan2(y2 - y1, x2 - x1) } },
    },
  };
});

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import Phaser from 'phaser';
import type { SpellConfig } from '../../types/game';
import spellsData from '../../data/spells.json';
import { useGameStore } from '../../store/gameStore';
import { GameScene } from '../scenes/GameScene';
import { DungeonFlowController } from '../systems/DungeonFlowController';
import { PlayerSkillSystem } from '../systems/PlayerSkillSystem';
import { Player } from './Player';
import { createProjectilePool, PLAYER_PROJECTILE_POOL_SIZE, type Projectile } from './Projectile';

const bolt = (spellsData as Record<string, SpellConfig>).blood_bolt;
const initialStats = structuredClone(useGameStore.getState().playerStats);

/** Métodos privados do GameScene exercitados aqui. */
interface SceneInternals {
  consumePendingBoltShot(): void;
  handleProjectileHitBarrel(proj: Projectile, barrel: { explode: () => void }): void;
}

function makePool(size: number) {
  const created: Projectile[] = [];
  const scene = { add: { existing: vi.fn() }, physics: { add: { existing: vi.fn() } } };
  const pool = createProjectilePool({
    scene: scene as unknown as Phaser.Scene,
    group: { add: (p: Projectile) => created.push(p) } as unknown as Phaser.Physics.Arcade.Group,
    textureKey: 'proj_blood_bolt',
    size,
  });
  return { pool, created };
}

function makeScene() {
  const scene = Object.create(GameScene.prototype) as GameScene;
  const player = Object.create(Player.prototype) as Player;
  const noop = () => player;
  Object.assign(player, {
    stats: { ...structuredClone(initialStats), hp: 100, maxHp: 100 },
    x: 0,
    y: 0,
    aimVector: new Phaser.Math.Vector2(1, 0),
    moveVector: new Phaser.Math.Vector2(0, 0),
    equippedLoot: [],
    skillCooldowns: {},
    manualAimTimer: 0,
    lastAutoShootTime: 0,
    pendingBoltShot: false,
    currentVx: 0,
    currentVy: 0,
    setVelocity: noop,
    setAlpha: noop,
    setTint: noop,
    clearTint: noop,
    setAngle: noop,
    setDepth: noop,
  });
  const playerPool = makePool(PLAYER_PROJECTILE_POOL_SIZE);
  const enemyPool = makePool(8);
  const emitSound = vi.fn();
  Object.assign(scene, {
    player,
    emitSound,
    playerProjectilePool: playerPool.pool,
    enemyProjectilePool: enemyPool.pool,
    skillSystem: new PlayerSkillSystem(scene),
  });
  return { scene, internals: scene as unknown as SceneInternals, player, playerPool, enemyPool, emitSound };
}

beforeEach(() => {
  useGameStore.setState({ playerStats: structuredClone(initialStats), activeModifiers: [], gameMode: 'arcade' });
});

describe('AB-1: um projétil por conjuração', () => {
  it('AB-1: cada conjuração cria exatamente um projétil, na direção da mira', () => {
    const { internals, player, playerPool, emitSound } = makeScene();
    expect(player.castBloodBolt(1000)).toBe(true);
    internals.consumePendingBoltShot();
    internals.consumePendingBoltShot(); // quadro seguinte, sem nova conjuração

    expect(playerPool.pool.getActiveCount()).toBe(1);
    expect(emitSound).toHaveBeenCalledTimes(1);
    const shot = playerPool.created.find((p) => p.active);
    expect(shot?.body?.velocity.x).toBeCloseTo(bolt.projectileSpeed);
    expect(shot?.damage).toBeGreaterThan(0);
  });

  it('AB-1: sem conjuração não há projétil', () => {
    const { internals, playerPool } = makeScene();
    internals.consumePendingBoltShot();
    expect(playerPool.pool.getActiveCount()).toBe(0);
  });

  it('AB-1: desmaiado não conjura nem dispara', () => {
    const { internals, player, playerPool } = makeScene();
    player.stats.isUnconscious = true;
    expect(player.castBloodBolt(1000)).toBe(false);
    internals.consumePendingBoltShot();
    expect(playerPool.pool.getActiveCount()).toBe(0);
  });
});

describe('AB-2: ataque básico sem custo', () => {
  it.each([[[]], [['rune_famine']]])('AB-2: HP e mana inalterados com modificadores %j', (activeModifiers) => {
    useGameStore.setState({ activeModifiers });
    const { internals, player } = makeScene();
    const { hp, mana } = player.stats;
    for (let i = 1; i <= 100; i++) {
      expect(player.castBloodBolt(i * 1000)).toBe(true);
      internals.consumePendingBoltShot();
    }
    expect(player.stats).toMatchObject({ hp, mana, isUnconscious: false });
  });

  it('AB-2: com 1 de HP ainda ataca e continua de pé', () => {
    const { player } = makeScene();
    player.stats.hp = 1;
    expect(player.castBloodBolt(1000)).toBe(true);
    expect(player.stats).toMatchObject({ hp: 1, isUnconscious: false });
  });
});

describe('AB-3: o pool recicla', () => {
  it('AB-3: 500 disparos na cadência base, todos vivos até expirar, não passam da capacidade', () => {
    const { internals, player, playerPool } = makeScene();
    for (let i = 1; i <= 500; i++) {
      playerPool.created.forEach((p) => p.updateProjectile(0, bolt.cooldownMs));
      player.castBloodBolt(i * bolt.cooldownMs);
      internals.consumePendingBoltShot();
    }
    expect(playerPool.pool.getActiveCount()).toBeGreaterThan(1);
    expect(playerPool.created).toHaveLength(PLAYER_PROJECTILE_POOL_SIZE);
  });

  it('AB-3: 500 disparos que acertam barril voltam ao pool, sem destruir', () => {
    const { internals, player, playerPool } = makeScene();
    const barrel = { explode: vi.fn() };
    for (let i = 1; i <= 500; i++) {
      player.castBloodBolt(i * 1000);
      internals.consumePendingBoltShot();
      const shot = playerPool.created.find((p) => p.active)!;
      internals.handleProjectileHitBarrel(shot, barrel);
      internals.handleProjectileHitBarrel(shot, barrel); // segunda sobreposição no mesmo passo
    }
    expect(barrel.explode).toHaveBeenCalledTimes(500);
    expect(playerPool.created).toHaveLength(PLAYER_PROJECTILE_POOL_SIZE);
    expect(playerPool.created.every((p) => p.body !== null)).toBe(true);
  });

  it('AB-3: devolução dupla não entrega o mesmo projétil a dois disparos', () => {
    const { pool } = makePool(2);
    const shot = pool.get(0, 0);
    shot.releaseToPool();
    shot.releaseToPool();
    expect(pool.get(0, 0)).not.toBe(pool.get(0, 0));
  });

  it('AB-3: faísca refletida sai do pool e volta a ele', () => {
    const { scene, enemyPool } = makeScene();
    for (let i = 0; i < 500; i++) {
      scene.spawnReflectedSpark(0, 0, 10, 0);
      enemyPool.pool.forEachActive((p) => p.releaseToPool());
    }
    expect(enemyPool.created).toHaveLength(8);
  });
});

describe('AB-4: troca de andar', () => {
  it('AB-4: projéteis em voo voltam ao pool e os inimigos seguem disparando', () => {
    const { scene, playerPool, enemyPool } = makeScene();
    const clearable = () => ({ clear: vi.fn() });
    Object.assign(scene, {
      currentFloorDepth: 1,
      spawnFloatingText: vi.fn(),
      ...Object.fromEntries(
        ['wallsGroup', 'chestsGroup', 'collectiblesGroup', 'scavengeablesGroup', 'lootGroup', 'bloodStainsGroup'].map(
          (key) => [key, clearable()],
        ),
      ),
      // Como no Phaser: clear(true, true) destrói todos os filhos do grupo.
      enemyProjectilesGroup: { clear: () => enemyPool.created.forEach((p) => p.destroy()) },
    });
    const flow = new DungeonFlowController(scene);
    vi.spyOn(flow, 'buildDungeonMap').mockImplementation(() => undefined);
    enemyPool.pool.get(5, 5).fire(5, 5, 0, 220, 10, true);
    playerPool.pool.get(5, 5).fire(5, 5, 0, 650, 15);

    flow.advanceToNextFloor();

    expect(enemyPool.pool.getActiveCount()).toBe(0);
    expect(playerPool.pool.getActiveCount()).toBe(0);
    for (let i = 0; i < 8; i++) {
      const shot = enemyPool.pool.get(0, 0);
      expect(() => shot.fire(0, 0, 0, 220, 10, true)).not.toThrow();
      expect(shot.active).toBe(true);
    }
    expect(enemyPool.created).toHaveLength(8);
  });
});
