import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class Stub {}
  return {
    default: {
      Physics: { Arcade: { Sprite: Stub } },
      GameObjects: { Sprite: Stub, Container: Stub, Graphics: Stub },
      Math: { Vector2: Stub },
    },
  };
});
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from '../../store/gameStore';
import { Player } from '../objects/Player';
import { applyVillageService } from './VillageServices';

const store = () => useGameStore.getState();
const initialStats = structuredClone(store().playerStats);
const initialPrestige = store().prestige;
let player: Player;

beforeEach(() => {
  player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    stats: { ...structuredClone(initialStats), hp: 40, maxHp: 100, mana: 10, maxMana: 80, damageMultiplier: 1.2 },
  });
  useGameStore.setState({
    playerStats: structuredClone(player.stats),
    villageServiceRequest: null,
    prestige: { ...initialPrestige, seals: { ...initialPrestige.seals, dark_vitality: 2 } }, // +16 de HP
  });
});

describe('applyVillageService', () => {
  it('VS-1 a cura leva ao HP máximo efetivo e à mana máxima', () => {
    applyVillageService(player, 'heal');
    const healed = { hp: 116, maxHp: 100, mana: 80 };
    expect(player.stats).toMatchObject(healed);
    expect(store().playerStats).toMatchObject(healed);
  });

  it('VS-2 a armadura soma 20 de maxHp e 20 de hp a cada compra', () => {
    applyVillageService(player, 'armor');
    expect(player.stats).toMatchObject({ hp: 60, maxHp: 120, mana: 10 });
    applyVillageService(player, 'armor');
    expect(player.stats).toMatchObject({ hp: 80, maxHp: 140 });
    expect(store().playerStats).toMatchObject({ hp: 80, maxHp: 140 });
  });

  it('VS-5 a melhoria de arma soma 10% de dano, sem tocar na vida', () => {
    applyVillageService(player, 'weapon');
    expect(player.stats.damageMultiplier).toBeCloseTo(1.3, 5);
    expect(store().playerStats.damageMultiplier).toBeCloseTo(1.3, 5);
    expect(player.stats).toMatchObject({ hp: 40, maxHp: 100 });
  });

  it.each(['heal', 'armor', 'weapon'] as const)(
    'VS-3 %s preserva curativos comprados e aflições purificadas no diálogo',
    (service) => {
      player.stats.statusConditions = { bleeding: true, poison: true, infection: true };
      const curatives = { bandages: 3, antidotes: 2, antibiotics: 1 };
      const statusConditions = { bleeding: false, poison: false, infection: false };
      useGameStore.setState({ playerStats: { ...store().playerStats, curatives, statusConditions } });

      applyVillageService(player, service);

      expect(player.stats).toMatchObject({ curatives, statusConditions });
      expect(store().playerStats).toMatchObject({ curatives, statusConditions });
    },
  );
});

describe('VIL-02', () => {
  const sick = { bleeding: true, poison: true, infection: true };
  const healthy = { bleeding: false, poison: false, infection: false };
  /** Quadro com veneno: o dano de status regrava a store com `player.stats`. */
  const tickStatus = () => {
    Object.assign(player, { moveVector: { length: () => 0 } });
    player['updateStatusConditions'](16);
    player['syncSurvivalStateFromStore']();
  };
  beforeEach(() => {
    player.stats.statusConditions = { ...sick };
    store().setPlayerStats({ ...player.stats });
  });

  it('OS-1 purificar limpa as aflições no Player e na store, sem mexer no HP', () => {
    applyVillageService(player, 'purify');
    tickStatus();
    expect(player.stats).toMatchObject({ hp: 40, statusConditions: healthy });
    expect(store().playerStats.statusConditions).toEqual(healthy);
  });

  it('OS-2 o curativo comprado resiste ao quadro com veneno', () => {
    const { bandages } = player.stats.curatives;
    useGameStore.setState({ bloodCrystals: 15 });
    expect(store().buyCurative('bandages', 15)).toBe(true);
    expect(store().villageServiceRequest).toBe('curatives');
    applyVillageService(player, 'curatives');
    tickStatus();
    expect(player.stats.curatives.bandages).toBe(bandages + 1);
    expect(store().playerStats.curatives.bandages).toBe(bandages + 1);
    expect(player.stats.statusConditions).toEqual(sick);
  });

  it('OS-2 sem cristais não compra nem pede o serviço', () => {
    useGameStore.setState({ bloodCrystals: 14 });
    expect(store().buyCurative('bandages', 15)).toBe(false);
    expect(store().villageServiceRequest).toBeNull();
  });

  it('OS-4 infectado, a cura para em 80% do máximo efetivo', () => {
    applyVillageService(player, 'heal');
    expect(player.stats.hp).toBeCloseTo(92.8, 5); // (100 + 16) * 0.8
    expect(player.stats.mana).toBe(80);
  });
});

describe('villageServiceRequest', () => {
  it('é zerado junto com o pedido de renascer', () => {
    store().setVillageServiceRequest('armor');
    expect(store().villageServiceRequest).toBe('armor');
    store().resetDeathState();
    expect(store().villageServiceRequest).toBeNull();
  });
});
