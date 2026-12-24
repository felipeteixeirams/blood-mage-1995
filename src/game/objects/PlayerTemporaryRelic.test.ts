import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Relíquia de loot: Player, CollisionHandlers, GameScene e store reais; só o Phaser e o som são falsos. */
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
  class Stub {}
  class Sprite {
    active = true;
    depth = 0;
    tint = 0xffffff;
    tintWrites = 0;
    constructor(public scene: unknown, public x: number, public y: number) {}
    setTint(tint: number) { this.tint = tint; this.tintWrites += 1; return this; }
    clearTint() { return this.setTint(0xffffff); }
    setCollideWorldBounds() { return this; }
    setSize() { return this; }
    setOffset() { return this; }
    setVelocity() { return this; }
    setAlpha() { return this; }
    setAngle() { return this; }
    setFlipX() { return this; }
    play() { return this; }
  }
  return {
    default: {
      Scene: Stub,
      GameObjects: { Sprite, Container: Stub, Graphics: Stub, Image: Stub },
      Physics: { Arcade: { Sprite, Image: Stub, Group: Stub } },
      Math: { Vector2, Angle: { Wrap: (angle: number) => angle } },
      Geom: { Line: Stub, Rectangle: Stub },
    },
  };
});
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import type Phaser from 'phaser';
import type { LootItem } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { GameScene } from '../scenes/GameScene';
import { CollisionHandlers } from '../systems/CollisionHandlers';
import { Player } from './Player';

const FRAME = 16;
const store = () => useGameStore.getState();
const initialStats = structuredClone(store().playerStats);
const relic = (id: string, maxHpBonus: number, lifestealBonus = 0): LootItem => ({
  id: `loot_${id}`, name: id, type: 'relic', rarity: 'epic', stats: { maxHpBonus, lifestealBonus },
});

let player: Player;
let baseMaxHp: number;
let baseVampirism: number;

/** Coleta pelo mesmo caminho do jogo e avança um quadro. */
function pickUp(lootData: LootItem) {
  const text = { setOrigin: () => text, setDepth: () => text };
  const scene = { player, add: { text: () => text }, tweens: { add: vi.fn() } };
  new CollisionHandlers(scene as unknown as GameScene)
    .handleCollectLoot(player, { active: true, lootData, x: 0, y: 0, destroy: vi.fn() });
  frame();
}
const frame = () => player.updatePlayer(0, FRAME);

function dieAndRespawn() {
  player.stats.isDefinitivelyDead = true;
  const scene = Object.assign(new GameScene(), {
    player,
    physics: { resume: vi.fn() },
    dungeonFlow: { returnToSafeHouse: vi.fn() },
    scavengingSystem: { cancelScavenging: vi.fn() },
  }) as unknown as GameScene;
  scene.respawnPlayer();
  frame();
}

beforeEach(() => {
  useGameStore.setState((state) => ({
    playerStats: structuredClone(initialStats),
    equipment: { weapon: null, armor: null, relics: [] },
    campaignState: { ...state.campaignState, currentZone: 'fosso_chagas' },
  }));
  const graphics: object = new Proxy({}, { get: () => () => graphics });
  const scene = { add: { existing: vi.fn(), graphics: () => graphics }, physics: { add: { existing: vi.fn() } } };
  player = new Player(scene as unknown as Phaser.Scene, 100, 100);
  baseMaxHp = player.getEffectiveMaxHp();
  baseVampirism = player.getEffectiveVampirism();
  player.stats.hp = baseMaxHp;
});

describe('Player: efeito da relíquia de loot', () => {
  it('pegar soma HP máximo e vampirismo uma vez e cura o valor do bônus', () => {
    player.stats.hp = 50;
    pickUp(relic('a', 20, 0.04));
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp + 20);
    expect(player.getEffectiveVampirism()).toBeCloseTo(baseVampirism + 0.04);
    expect(player.stats.hp).toBe(70);
  });

  it('trocar deixa só o bônus da nova e limita o HP ao novo máximo', () => {
    pickUp(relic('a', 40, 0.06));
    expect(player.stats.hp).toBe(baseMaxHp + 40);
    pickUp(relic('b', 10, 0.01));
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp + 10);
    expect(player.getEffectiveVampirism()).toBeCloseTo(baseVampirism + 0.01);
    expect(player.stats.hp).toBe(baseMaxHp + 10);
  });

  it('remover tira o bônus e limita o HP, também na store', () => {
    pickUp(relic('a', 20, 0.04));
    store().unequipTemporaryRelic();
    frame();
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp);
    expect(player.getEffectiveVampirism()).toBeCloseTo(baseVampirism);
    expect(player.stats.hp).toBe(baseMaxHp);
    expect(store().playerStats.hp).toBe(baseMaxHp);
  });

  it('remover com HP abaixo do novo máximo não muda o HP', () => {
    pickUp(relic('a', 20));
    player.stats.hp = 30;
    store().unequipTemporaryRelic();
    frame();
    expect(player.stats.hp).toBe(30);
  });

  it('a morte tira o bônus e recuperar o corpo o devolve sem curar', () => {
    pickUp(relic('a', 20, 0.04));
    dieAndRespawn();
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp);
    expect(player.stats.hp).toBe(baseMaxHp);

    store().retrieveCorpseLoot();
    frame();
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp + 20);
    expect(player.getEffectiveVampirism()).toBeCloseTo(baseVampirism + 0.04);
    expect(player.stats.hp).toBe(baseMaxHp);
  });

  it('curar vai até o máximo com a relíquia e nunca reduz o HP', () => {
    pickUp(relic('a', 20));
    player.heal(1);
    expect(player.stats.hp).toBe(baseMaxHp + 20);
    player.stats.hp = baseMaxHp + 5;
    player.heal(999);
    expect(player.stats.hp).toBe(baseMaxHp + 20);
  });

  it('armadura continua somando em stats', () => {
    pickUp({ id: 'loot_c', name: 'c', type: 'armor', rarity: 'rare', stats: { maxHpBonus: 15 } });
    expect(player.stats.maxHp).toBe(initialStats.maxHp + 15);
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp + 15);
  });
});
