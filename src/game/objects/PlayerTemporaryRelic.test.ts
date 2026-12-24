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
import type { LootItem, UpgradeOption } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { GameScene } from '../scenes/GameScene';
import { CollisionHandlers } from '../systems/CollisionHandlers';
import { Player } from './Player';

const FRAME = 16;
const INFECTION_CAP = 0.8;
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

function createPlayer() {
  const graphics: object = new Proxy({}, { get: () => () => graphics });
  const scene = { add: { existing: vi.fn(), graphics: () => graphics }, physics: { add: { existing: vi.fn() } } };
  return new Player(scene as unknown as Phaser.Scene, 100, 100);
}

beforeEach(() => {
  useGameStore.setState((state) => ({
    playerStats: structuredClone(initialStats),
    equipment: { weapon: null, armor: null, relics: [] },
    campaignState: { ...state.campaignState, currentZone: 'fosso_chagas' },
  }));
  player = createPlayer();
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

describe('R-1: stats.maxHp e a store acompanham a relíquia de loot', () => {
  /** O que o HUD, as curas e os status leem. */
  const expectMaxHp = (expected: number) => {
    expect(player.stats.maxHp).toBe(expected);
    expect(store().playerStats.maxHp).toBe(expected);
    expect(player.getEffectiveMaxHp()).toBe(expected);
  };

  it('R-1 pegar e trocar somam só o bônus da atual', () => {
    pickUp(relic('a', 40));
    expectMaxHp(baseMaxHp + 40);
    pickUp(relic('b', 10));
    expectMaxHp(baseMaxHp + 10);
    frame();
    expectMaxHp(baseMaxHp + 10);
  });

  it('R-1 trocar por outra de bônus igual não deixa o HP acima do máximo', () => {
    pickUp(relic('a', 20));
    pickUp(relic('b', 20));
    expectMaxHp(baseMaxHp + 20);
    expect(player.stats.hp).toBe(baseMaxHp + 20);
  });

  it('R-1 remover atualiza a store sem quadro, e os quadros seguintes não descontam de novo', () => {
    pickUp(relic('a', 20));
    store().unequipTemporaryRelic();
    expect(store().playerStats).toMatchObject({ hp: baseMaxHp, maxHp: baseMaxHp });
    store().unequipTemporaryRelic();
    expect(store().playerStats.maxHp).toBe(baseMaxHp);
    frame();
    frame();
    expectMaxHp(baseMaxHp);
  });

  it('R-1 remover com HP baixo mantém o HP na store e no Player', () => {
    pickUp(relic('a', 20));
    player.stats.hp = 30;
    store().setPlayerStats({ ...player.stats });
    store().unequipTemporaryRelic();
    expect(store().playerStats).toMatchObject({ hp: 30, maxHp: baseMaxHp });
    frame();
    expect(player.stats.hp).toBe(30);
    expectMaxHp(baseMaxHp);
  });

  it('R-1 remover mantém o HP que vem de relíquia do catálogo', () => {
    store().equipRelicById('coracao_abissal');
    pickUp(relic('a', 20));
    player.heal(999);
    store().setPlayerStats({ ...player.stats });
    store().unequipTemporaryRelic();
    const storeHp = store().playerStats.hp;
    frame();
    expect(storeHp).toBe(player.getEffectiveMaxHp());
    expect(player.stats.hp).toBe(storeHp);
  });

  it('R-1 morrer tira o bônus e recuperar o corpo o devolve', () => {
    pickUp(relic('a', 20));
    dieAndRespawn();
    expectMaxHp(baseMaxHp);
    store().retrieveCorpseLoot();
    frame();
    expectMaxHp(baseMaxHp + 20);
  });

  it('R-1 recuperar o corpo não perde os curativos que vieram com a relíquia', () => {
    pickUp(relic('a', 20));
    const { curatives } = store().playerStats;
    expect(curatives.bandages).toBeGreaterThan(0);
    dieAndRespawn();
    expect(store().playerStats.curatives.bandages).toBe(0);
    store().retrieveCorpseLoot();
    frame();
    expect(store().playerStats.curatives).toEqual(curatives);
    expect(player.stats.curatives).toEqual(curatives);
  });

  it('R-1 trocar vale também durante o desmaio', () => {
    pickUp(relic('a', 20));
    player.stats.isUnconscious = true;
    player.stats.hp = 0;
    store().unequipTemporaryRelic();
    frame();
    expectMaxHp(baseMaxHp);
  });

  it('R-1 o teto da infecção inclui o bônus', () => {
    pickUp(relic('a', 20));
    store().setStatusCondition('infection', true);
    frame(); // o Player lê a condição no fim do quadro
    frame();
    expect(player.stats.hp).toBeCloseTo((baseMaxHp + 20) * INFECTION_CAP);
  });

  it('R-1 upgrade de HP máximo sobrevive à remoção', () => {
    pickUp(relic('a', 20));
    const scene = Object.assign(new GameScene(), { player }) as unknown as GameScene;
    scene.applyUpgradeChoice({ effect: { hpMaxAdd: 25 } } as UpgradeOption);
    expect(player.stats.hp).toBe(baseMaxHp + 45);
    store().setPlayerStats({ ...player.stats });
    store().unequipTemporaryRelic();
    frame();
    expectMaxHp(baseMaxHp + 25);
    expect(player.stats.hp).toBe(baseMaxHp + 25);
  });

  it('R-1 Player recriado aplica a relíquia equipada uma vez', () => {
    pickUp(relic('a', 20));
    player = createPlayer();
    expect(player.getEffectiveMaxHp()).toBe(baseMaxHp + 20);
    frame();
    frame();
    expectMaxHp(baseMaxHp + 20);
  });

  it('R-1 partida nova volta ao HP máximo inicial', () => {
    pickUp(relic('a', 20));
    store().startRun();
    expect(store().playerStats.maxHp).toBe(initialStats.maxHp);
    player = createPlayer();
    frame();
    expect(player.stats.maxHp).toBe(baseMaxHp);
  });
});
