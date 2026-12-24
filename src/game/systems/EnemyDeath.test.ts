import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('phaser', () => {
  class Sprite {
    public active = true;
    public x: number;
    public y: number;
    public scene: unknown;
    public body = { velocity: { x: 0, y: 0 } };
    public scaleX = 1;
    public scaleY = 1;
    public width = 32;
    public height = 32;
    public texture = { key: 'spr_skeleton' };
    private destroyListeners: Array<() => void> = [];

    constructor(scene: unknown, x: number, y: number) {
      this.scene = scene;
      this.x = x;
      this.y = y;
    }
    setVelocity() { return this; }
    setScale() { return this; }
    setSize() { return this; }
    setOffset() { return this; }
    setCollideWorldBounds() { return this; }
    setTint() { return this; }
    clearTint() { return this; }
    setAlpha() { return this; }
    once(event: string, cb: () => void) {
      if (event === 'destroy') this.destroyListeners.push(cb);
      return this;
    }
    destroy() {
      this.active = false;
      this.destroyListeners.splice(0).forEach((cb) => cb());
    }
  }

  return {
    default: {
      Physics: { Arcade: { Sprite } },
      Math: {
        Vector2: class {
          constructor(public x = 0, public y = 0) {}
          set(x: number, y: number) { this.x = x; this.y = y; return this; }
        },
        Distance: { Between: (x1: number, y1: number, x2: number, y2: number) => Math.hypot(x2 - x1, y2 - y1) },
        Angle: { Between: (x1: number, y1: number, x2: number, y2: number) => Math.atan2(y2 - y1, x2 - x1) },
        Clamp: (v: number, min: number, max: number) => Math.max(min, Math.min(max, v)),
      },
    },
  };
});

import { Enemy } from '../objects/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { CombatEffectsSystem } from './CombatEffectsSystem';
import { CollisionHandlers } from './CollisionHandlers';
import { DismembermentSystem } from './DismembermentSystem';
import { applyEnemyDamage } from './EnemyDeath';
import { LootSystem } from './LootSystem';
import { PlayerSkillSystem } from './PlayerSkillSystem';
import { StatusEffectSystem } from './StatusEffectSystem';
import { soundEngine } from '../../utils/soundEngine';

function makeScene() {
  const enemies: Enemy[] = [];
  const addXp = vi.fn(() => false);
  const revealDescentPortal = vi.fn();
  const scene = {
    currentFloorDepth: 2,
    floorMonstersKilled: 0,
    pendingEnemySpawns: [] as unknown[],
    isPortalActive: false,
    player: { x: 0, y: 0, stats: { kills: 0, score: 0, level: 1 }, addXp },
    enemiesGroup: {
      getChildren: () => [...enemies],
      countActive: () => enemies.filter((e) => e.active).length,
    },
    revealDescentPortal,
    checkAndSpawnPendingEnemies: vi.fn(),
    spawnFloatingText: vi.fn(),
    handleEnemyDeath: (enemy: Enemy, spellId?: string, wasLowHp?: boolean) =>
      combat.handleEnemyDeath(enemy, spellId, wasLowHp),
    add: {
      existing: vi.fn(),
      image: vi.fn(() => ({ setDepth: vi.fn().mockReturnThis(), destroy: vi.fn() })),
    },
    physics: { add: { existing: vi.fn() } },
    textures: { exists: vi.fn(() => false) },
    tweens: { add: vi.fn() },
    time: { now: 1000, delayedCall: vi.fn(), addEvent: vi.fn() },
  };
  const gameScene = scene as unknown as GameScene;
  const combat = new CombatEffectsSystem(gameScene);

  const spawn = (hp: number) => {
    const enemy = new Enemy(gameScene, 100, 100, 'skeleton_warrior');
    enemy.hp = hp;
    enemies.push(enemy);
    return enemy;
  };

  return { gameScene, spawn, addXp, revealDescentPortal };
}

describe('Morte de inimigo por dano sem retorno tratado (CMB-02)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(DismembermentSystem, 'executeDismemberment').mockImplementation(() => undefined);
    vi.spyOn(LootSystem, 'rollLootChance').mockReturnValue(false);
  });

  it('IZ-1: dano contínuo que zera o HP mata o inimigo no mesmo tick', () => {
    const { gameScene, spawn } = makeScene();
    spawn(500);
    const enemy = spawn(3);
    const status = new StatusEffectSystem(gameScene);

    status.applyStatus(enemy, 'burning', 3000, 20);
    status.update(400, 400);

    expect(enemy.hp).toBeLessThanOrEqual(0);
    expect(enemy.active).toBe(false);
    expect(status.hasStatus(enemy, 'burning')).toBe(false);
  });

  it('IZ-2: dois status no mesmo tick concedem XP uma única vez', () => {
    const { gameScene, spawn, addXp } = makeScene();
    spawn(500);
    const enemy = spawn(3);
    const status = new StatusEffectSystem(gameScene);

    status.applyStatus(enemy, 'burning', 3000, 20);
    status.applyStatus(enemy, 'bleeding', 3000, 20);
    status.update(800, 800);
    status.update(1600, 800);

    expect(addXp).toHaveBeenCalledTimes(1);
  });

  it('IZ-2: morte por armadilha ou barril concede XP uma única vez', () => {
    const { gameScene, spawn, addXp } = makeScene();
    spawn(500);
    const enemy = spawn(5);
    const handlers = new CollisionHandlers(gameScene);

    handlers.handleEnemyTrapDamage(enemy, 10);
    handlers.handleEnemyTrapDamage(enemy, 10);

    expect(enemy.active).toBe(false);
    expect(addXp).toHaveBeenCalledTimes(1);
  });

  it('IZ-3: o portal abre quando o último inimigo morre por dano contínuo', () => {
    const { gameScene, spawn, revealDescentPortal } = makeScene();
    const enemy = spawn(3);
    const status = new StatusEffectSystem(gameScene);

    status.applyStatus(enemy, 'poison', 3000, 20);
    status.update(800, 800);

    expect(revealDescentPortal).toHaveBeenCalledTimes(1);
  });

  it('IZ-2: morte por magia passa pelo mesmo caminho e concede XP uma única vez', () => {
    const { gameScene, spawn, addXp } = makeScene();
    spawn(5000);
    const enemy = spawn(1);
    Object.assign(gameScene, {
      cameras: { main: { shake: vi.fn() } },
      applyRelicOnHitEffects: vi.fn(),
    });
    Object.assign(gameScene.add, { circle: vi.fn(() => ({ setDepth: vi.fn().mockReturnThis() })) });
    Object.assign(gameScene.player, { getEffectiveDamageMultiplier: () => 1 });
    const skills = new PlayerSkillSystem(gameScene);

    skills.executeBloodTendrilsEffect();
    skills.executeBloodTendrilsEffect();

    expect(enemy.active).toBe(false);
    expect(addXp).toHaveBeenCalledTimes(1);
  });
});

describe('Dano contínuo sem feedback de golpe (CMB-02)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('IZ-1: o tick de status fere sem tocar som nem piscar o inimigo', () => {
    const { gameScene, spawn } = makeScene();
    const enemy = spawn(500);
    const status = new StatusEffectSystem(gameScene);
    status.applyStatus(enemy, 'burning', 3000, 20);
    const squish = vi.spyOn(soundEngine, 'playBloodSquish');
    const setTint = vi.spyOn(enemy, 'setTint');

    status.update(400, 400);

    expect(enemy.hp).toBe(492);
    expect(squish).not.toHaveBeenCalled();
    // O tint do status (queimadura) segue; só as cores do flash de golpe ficam de fora.
    expect(setTint).not.toHaveBeenCalledWith(0xffffff);
    expect(setTint).not.toHaveBeenCalledWith(0xff0000);
    expect(gameScene.time.delayedCall).not.toHaveBeenCalled();
  });

  it('IZ-1: golpe direto continua tocando som e piscando', () => {
    const { spawn } = makeScene();
    const enemy = spawn(500);
    const squish = vi.spyOn(soundEngine, 'playBloodSquish');
    const setTint = vi.spyOn(enemy, 'setTint');

    applyEnemyDamage({ enemy, amount: 8 });

    expect(squish).toHaveBeenCalledTimes(1);
    expect(setTint).toHaveBeenCalledWith(0xffffff);
  });
});
