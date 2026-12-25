import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Physics: { Arcade: { Sprite: class {} } } } }));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from '../../store/gameStore';
import { Player } from './Player';

const store = () => useGameStore.getState();
const initialStats = structuredClone(store().playerStats);
const initialPrestige = store().prestige;
let player: Player;

beforeEach(() => {
  player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    stats: { ...structuredClone(initialStats), hp: 100, maxHp: 100, mana: 80, maxMana: 80 },
  });
  useGameStore.setState({
    playerStats: structuredClone(player.stats),
    prestige: { ...initialPrestige, seals: { ...initialPrestige.seals, dark_vitality: 2 } }, // +16 de HP
  });
});

describe('OS-4 teto da infecção', () => {
  const tickInfected = (hp: number, infection = true) => {
    player.stats.hp = hp;
    player.stats.statusConditions = { bleeding: false, poison: false, infection };
    player['updateStatusConditions'](16);
    return player.stats.hp;
  };

  it('limita a 80% do máximo com o bônus de vida', () => {
    expect(tickInfected(116)).toBeCloseTo(92.8, 5);
    expect(store().playerStats.hp).toBeCloseTo(92.8, 5);
  });

  it('não reduz quem está abaixo do teto nem quem não está infectado', () => {
    expect(tickInfected(90)).toBe(90);
    expect(tickInfected(116, false)).toBe(116);
  });
});
