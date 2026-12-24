import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    BlendModes: { ADD: 1 },
    Physics: { Arcade: { Sprite: class {} } },
    Utils: { Array: { GetRandom: (list: unknown[]) => list[0] } },
  },
}));

import type { GameScene } from '../scenes/GameScene';
import type { BiomeType } from '../../types/game';
import { DungeonFlowController } from './DungeonFlowController';
import { getTorchPlacements, type RoomData } from './DungeonGenerator';
import { useGameStore } from '../../store/gameStore';

const room = (x: number, type: RoomData['type']): RoomData => ({
  x,
  y: 100,
  width: 400,
  height: 300,
  centerX: x + 200,
  centerY: 250,
  type,
});

const ROOMS = [room(100, 'spawn'), room(600, 'chamber')];

const TORCH_KEYS = ['light_torch', 'light_brazier'];

function buildFloor(zone: BiomeType) {
  useGameStore.setState((state) => ({
    gameMode: 'campaign',
    campaignState: { ...state.campaignState, currentZone: zone },
  }));

  const imageKeys: string[] = [];
  const object = () => ({
    type: 'Image',
    destroy: vi.fn(),
    setBlendMode() { return this; },
    setDepth() { return this; },
    setAlpha() { return this; },
    setScale() { return this; },
    setOrigin() { return this; },
    setData() { return this; },
    setSize() { return this; },
  });
  const lightingSystem = {
    enable: vi.fn(),
    clearTorchLights: vi.fn(),
    addTorchLights: vi.fn(),
    createPlayerLight: vi.fn(),
    applyLightPipeline: vi.fn(),
  };
  const scene = {
    events: { on: vi.fn(), off: vi.fn() },
    currentFloorDepth: 2,
    lightSprites: [],
    waveConfigs: [{ monsterPool: ['skeleton_warrior'] }],
    dungeonGenerator: { generate: () => ROOMS },
    initMinimap: vi.fn(),
    clearNpcMarkers: vi.fn(),
    createNpcMarker: vi.fn(),
    player: { x: 0, y: 0, stats: {}, setPosition: vi.fn() },
    npcsGroup: { clear: vi.fn(), create: object },
    depthGroup: { add: vi.fn() },
    enemiesGroup: { clear: vi.fn(), countActive: () => 0 },
    cameras: { main: { flash: vi.fn() } },
    lightingSystem,
    tweens: { add: vi.fn() },
    add: {
      image: (_x: number, _y: number, key: string) => {
        imageKeys.push(key);
        return object();
      },
      text: object,
    },
  } as unknown as GameScene;
  const flow = new DungeonFlowController(scene);
  vi.spyOn(flow, 'checkAndSpawnPendingEnemies').mockImplementation(() => undefined);
  flow.buildDungeonMap(1920, 1440, 2);

  return {
    scene,
    torchKeys: imageKeys.filter((key) => TORCH_KEYS.includes(key)),
    torchLights: lightingSystem.addTorchLights.mock.calls.flatMap(([positions]) => positions),
  };
}

describe('tochas por bioma no DungeonFlowController', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // sem saqueáveis sorteados
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('TF-1: gloomy_woods não cria sprites nem luzes de tocha', () => {
    const { scene, torchKeys, torchLights } = buildFloor('gloomy_woods');

    expect(torchKeys).toHaveLength(0);
    expect(scene.lightSprites).toHaveLength(0);
    expect(torchLights).toHaveLength(0);
  });

  it.each<BiomeType>(['fosso_chagas', 'catacumbas_martires', 'santuario_sangue'])(
    'TF-2: %s cria um sprite e uma luz por posição de tocha',
    (zone) => {
      const expected = ROOMS.flatMap((r, index) => getTorchPlacements(r, index));
      const { scene, torchKeys, torchLights } = buildFloor(zone);

      expect(torchKeys).toHaveLength(expected.length);
      expect(scene.lightSprites).toHaveLength(expected.length);
      expect(torchLights).toEqual(expected);
    },
  );
});
