import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class Stub {}
  return {
    default: {
      Scene: Stub,
      Physics: { Arcade: { Sprite: Stub, Image: Stub, Group: Stub } },
      GameObjects: { Sprite: Stub, Image: Stub, Container: Stub, Graphics: Stub },
      Math: { Vector2: Stub },
      Geom: { Line: Stub, Rectangle: Stub },
      Renderer: { WebGL: { Pipelines: {} } },
      Filters: {},
    },
  };
});
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import type { UpgradeOption } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { Player } from '../objects/Player';
import { GameScene } from './GameScene';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const initialPrestige = useGameStore.getState().prestige;
const upgrade = (effect: UpgradeOption['effect']): UpgradeOption => ({
  id: 'u', title: '', description: '', category: 'stat', rarity: 'common', icon: '', effect,
});

function sceneWithPlayer() {
  const player = Object.create(Player.prototype) as Player;
  Object.assign(player, { stats: { ...structuredClone(initialStats), hp: 40, maxHp: 100 } });
  const scene = Object.assign(new GameScene(), { player }) as unknown as GameScene;
  return { scene, player };
}

beforeEach(() => {
  useGameStore.setState({
    prestige: { ...initialPrestige, seals: { ...initialPrestige.seals, dark_vitality: 2 } }, // +16 de HP
  });
});

describe('GameScene.applyUpgradeChoice', () => {
  it('VS-6 o nível que aumenta o HP máximo cura até o máximo efetivo', () => {
    const { scene, player } = sceneWithPlayer();
    scene.applyUpgradeChoice(upgrade({ hpMaxAdd: 25 }));
    expect(player.stats).toMatchObject({ hp: 141, maxHp: 125 });
  });

  it('VS-6 o nível sem HP máximo não cura', () => {
    const { scene, player } = sceneWithPlayer();
    scene.applyUpgradeChoice(upgrade({ damageMultiplierPercent: 10 }));
    expect(player.stats).toMatchObject({ hp: 40, maxHp: 100 });
  });
});
