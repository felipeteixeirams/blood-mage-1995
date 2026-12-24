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
const { startBgm } = vi.hoisted(() => ({ startBgm: vi.fn() }));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy(
    {},
    { get: (_target, key) => (key === 'startGothicAmbientBGM' ? startBgm : () => undefined) },
  ),
}));

import type { BiomeType, LootItem, PlayerStats } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { Player } from '../objects/Player';
import { GameScene } from './GameScene';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const initialPrestige = useGameStore.getState().prestige;
const sword = { id: 'espada', type: 'weapon', name: 'Espada', stats: {} } as unknown as LootItem;
const store = () => useGameStore.getState();

/** Cena morta em (321, 654): física parada, `isPaused` e tela de morte aberta. */
function deadScene(zone: BiomeType) {
  const player = Object.create(Player.prototype) as Player;
  const noop = vi.fn(() => player);
  Object.assign(player, {
    x: 321,
    y: 654,
    stats: {
      ...structuredClone(initialStats),
      hp: 0,
      currentXp: 40,
      knockoutCount: 2,
      isDefinitivelyDead: true,
      statusConditions: { bleeding: true, poison: true, infection: true },
      curatives: { bandages: 2, antidotes: 0, antibiotics: 0 },
    },
    setAlpha: noop,
    setAngle: noop,
    clearTint: noop,
    setVelocity: noop,
  });
  const resume = vi.fn();
  const resetFx = vi.fn();
  const returnToSafeHouse = vi.fn(() => {
    // O jogador muda de lugar aqui: o corpo precisa ter guardado o ponto antes.
    Object.assign(player, { x: 960, y: 720 });
    store().setCampaignZone('safe_house');
  });
  const scene = Object.assign(new GameScene(), {
    player,
    isPaused: true,
    physics: { resume },
    postFX: { reset: resetFx },
    screenEffects: { reset: vi.fn() },
    dungeonFlow: { returnToSafeHouse },
    scavengingSystem: { cancelScavenging: vi.fn() },
  }) as unknown as GameScene;
  useGameStore.setState({
    gameMode: 'campaign',
    gameState: 'dead',
    gameOverStats: {} as PlayerStats,
    equipment: { weapon: sword, armor: null, relics: [] },
    playerStats: structuredClone(player.stats),
    campaignState: { ...store().campaignState, currentZone: zone },
  });
  return { scene, player, resume, resetFx, returnToSafeHouse };
}

beforeEach(() => {
  startBgm.mockClear();
  useGameStore.setState({
    prestige: { ...initialPrestige, seals: { ...initialPrestige.seals, dark_vitality: 2 } },
  });
});

describe('GameScene.respawnPlayer', () => {
  it('RN-1 leva à Safe House com o HP máximo efetivo e retoma a partida', () => {
    const { scene, player, resume, resetFx, returnToSafeHouse } = deadScene('fosso_chagas');

    scene.respawnPlayer();

    expect(returnToSafeHouse).toHaveBeenCalledTimes(1);
    expect(store().campaignState.currentZone).toBe('safe_house');
    expect(player.stats.hp).toBe(116); // 100 + 2 selos de 8
    expect(player.stats).toMatchObject({ isDefinitivelyDead: false, knockoutCount: 0, currentXp: 0 });
    expect(store().playerStats).toMatchObject({ hp: 116, isDefinitivelyDead: false });
    expect(store()).toMatchObject({ gameState: 'playing', gameOverStats: null });
    expect(scene.isPaused).toBe(false);
    for (const resumed of [resume, resetFx, startBgm]) expect(resumed).toHaveBeenCalledTimes(1);
  });

  it('RN-1 os status da morte não derrubam o HP cheio', () => {
    const { scene, player } = deadScene('fosso_chagas');
    scene.respawnPlayer();
    const healthy = { bleeding: false, poison: false, infection: false };
    expect(player.stats.statusConditions).toEqual(healthy);
    expect(store().playerStats.statusConditions).toEqual(healthy);
  });

  it('RN-6 o corpo sobrevive ao renascimento com zona, ponto, equipamento e curativos', () => {
    const { scene, player } = deadScene('fosso_chagas');

    scene.respawnPlayer();

    expect(store().playerStats.droppedCorpse).toMatchObject({
      hasDroppedCorpse: true,
      zone: 'fosso_chagas',
      x: 321,
      y: 654,
      equipment: { weapon: { id: 'espada' } },
      curatives: { bandages: 2 },
    });
    expect(store().equipment.weapon).toBeNull();
    expect(player.stats.curatives.bandages).toBe(0);
  });

  it('RN-4 morrer na Safe House não cria um corpo inalcançável', () => {
    const { scene } = deadScene('safe_house');
    scene.respawnPlayer();
    expect(store().playerStats.droppedCorpse.hasDroppedCorpse).toBe(false);
    expect(store().equipment.weapon?.id).toBe('espada');
  });
});
