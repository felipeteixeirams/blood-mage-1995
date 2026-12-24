import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Só o que o DungeonFlowController e o ProceduralForestGenerator tocam em runtime.
vi.mock('phaser', () => ({
  default: {
    BlendModes: { ADD: 1 },
    Physics: { Arcade: { Sprite: class {} } },
    Utils: { Array: { GetRandom: (list: unknown[]) => list[0] } },
  },
}));

import type Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { DungeonDetailFactory } from './DungeonDetailFactory';
import { DungeonFlowController } from './DungeonFlowController';
import { getTorchPlacements, type RoomData } from './DungeonGenerator';
import { FloorScope } from './FloorScope';
import { ProceduralForestGenerator } from './ProceduralForestGenerator';
import { SafeHouseDetailFactory } from './SafeHouseDetailFactory';
import { TerrainDetailFactory } from './TerrainDetailFactory';
import { useGameStore } from '../../store/gameStore';

/** Objeto em que qualquer método existe e devolve o próprio objeto. */
function chainable(props: Record<string, unknown> = {}): Record<string, unknown> {
  const target: Record<string, unknown> = { ...props };
  const proxy: Record<string, unknown> = new Proxy(target, {
    get(obj, key: string) {
      if (!(key in obj)) obj[key] = vi.fn(() => proxy);
      return obj[key];
    },
  });
  return proxy;
}

/** Imita a regra do Phaser: criar textura com chave existente devolve null. */
function makeTextures() {
  const list = new Map<string, object>();
  const create = (key: string, extra: object) => {
    if (list.has(key)) return null;
    list.set(key, extra);
    return extra;
  };
  return {
    list,
    exists: (key: string) => list.has(key),
    remove: vi.fn((key: string) => list.delete(key)),
    addDynamicTexture: vi.fn((key: string) => create(key, { draw: vi.fn(), render: vi.fn() })),
    createCanvas: vi.fn((key: string) => create(key, { context: chainable(), refresh: vi.fn() })),
  };
}

describe('TA-1 TA-2: textura em uso não é removida nem recriada', () => {
  const bakers: Array<[string, (scene: Phaser.Scene) => void]> = [
    ['DungeonDetailFactory', (scene) => new DungeonDetailFactory(scene).bakeDetailTextures()],
    ['SafeHouseDetailFactory', (scene) => new SafeHouseDetailFactory(scene).bakeDetailTextures()],
    ['TerrainDetailFactory', (scene) => new TerrainDetailFactory(scene).bakeAllFloraTextures()],
    ['ProceduralForestGenerator', (scene) => void new ProceduralForestGenerator(scene).generate(256, 128)],
  ];

  it.each(bakers)('%s assa cada chave uma única vez', (_name, bake) => {
    const textures = makeTextures();
    const scene = {
      sys: { settings: { key: 'GameScene' } },
      game: { renderer: { isWebGL: false } },
      textures,
      add: { graphics: () => chainable(), image: () => chainable(), sprite: () => chainable() },
      depthGroup: { add: vi.fn() },
    } as unknown as Phaser.Scene;

    bake(scene);
    const firstBake = new Map(textures.list);
    const draws = textures.addDynamicTexture.mock.calls.length + textures.createCanvas.mock.calls.length;
    expect(firstBake.size).toBeGreaterThan(0);

    bake(scene);

    expect(textures.remove).not.toHaveBeenCalled();
    expect(textures.addDynamicTexture.mock.calls.length + textures.createCanvas.mock.calls.length).toBe(draws);
    firstBake.forEach((texture, key) => expect(textures.list.get(key)).toBe(texture));
  });
});

type AddedListener = (obj: Phaser.GameObjects.GameObject) => void;

function makeEvents() {
  const listeners = new Set<AddedListener>();
  return {
    listeners,
    on: (_event: string, fn: AddedListener) => listeners.add(fn),
    off: (_event: string, fn: AddedListener) => listeners.delete(fn),
    add(type = 'Image', props: Record<string, unknown> = {}) {
      const obj = chainable({ type, destroy: vi.fn(), ...props });
      listeners.forEach((fn) => fn(obj as unknown as Phaser.GameObjects.GameObject));
      return obj;
    },
  };
}

describe('TA-3: FloorScope', () => {
  const makeScope = () => {
    const events = makeEvents();
    return { events, scope: new FloorScope({ events } as unknown as Phaser.Scene) };
  };

  it('TA-3: destrói uma única vez tudo que o andar criou, e só isso', () => {
    const { events, scope } = makeScope();
    const outside = events.add();
    const built = scope.capture(() => [events.add(), events.add('Sprite')]);
    const later = events.add();

    scope.destroyAll();
    scope.destroyAll();

    built.forEach((obj) => expect(obj.destroy).toHaveBeenCalledTimes(1));
    expect(outside.destroy).not.toHaveBeenCalled();
    expect(later.destroy).not.toHaveBeenCalled();
  });

  it('TA-3: solta o listener da cena mesmo se a geração lançar', () => {
    const { events, scope } = makeScope();
    expect(() =>
      scope.capture(() => {
        throw new Error('geração falhou');
      }),
    ).toThrow('geração falhou');
    expect(events.listeners.size).toBe(0);
  });

  it('TA-3: preserva emissores de partículas, que pertencem a sistemas da cena', () => {
    const { events, scope } = makeScope();
    const emitter = scope.capture(() => events.add('ParticleEmitter'));
    scope.destroyAll();
    expect(emitter.destroy).not.toHaveBeenCalled();
  });
});

const room = (x: number, y: number, type: RoomData['type']): RoomData => ({
  x,
  y,
  width: 400,
  height: 300,
  centerX: x + 200,
  centerY: y + 150,
  type,
});

/** Tochas de porta ficam na parede, 6 px para fora do retângulo da sala. */
const WALL_MARGIN = 6;
const isInside = (p: { x: number; y: number }, r: RoomData) =>
  p.x >= r.x - WALL_MARGIN && p.x <= r.x + r.width && p.y >= r.y - WALL_MARGIN && p.y <= r.y + r.height;

describe('troca de andar no DungeonFlowController', () => {
  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    useGameStore.setState({ gameMode: 'arcade' });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeFloorScene(floors: RoomData[][]) {
    const events = makeEvents();
    const traps: Record<string, unknown>[] = [];
    const generate = vi.fn(() => {
      traps.push(events.add('Sprite'));
      return floors[generate.mock.calls.length - 1];
    });
    const enemiesGroup = { clear: vi.fn(), countActive: () => 0 };
    const lightingSystem = {
      enable: vi.fn(),
      clearTorchLights: vi.fn(),
      addTorchLights: vi.fn(),
      createPlayerLight: vi.fn(),
    };
    const addPlayerStaffGlow = vi.fn();
    const setLiquidZones = vi.fn();
    const scene = {
      events,
      currentFloorDepth: 2,
      lightSprites: [],
      waveConfigs: [{ monsterPool: ['skeleton_warrior'] }],
      dungeonGenerator: { generate },
      initMinimap: vi.fn(),
      clearNpcMarkers: vi.fn(),
      createNpcMarker: vi.fn(),
      player: chainable({ x: 0, y: 0, stats: {} }),
      npcsGroup: { clear: vi.fn(), create: () => events.add('Sprite') },
      depthGroup: { add: vi.fn() },
      enemiesGroup,
      cameras: { main: { flash: vi.fn() } },
      lights: { active: true },
      lightingSystem,
      lightingPolish: { addPlayerStaffGlow },
      reflectionSystem: { setLiquidZones },
      tweens: { add: vi.fn() },
      add: {
        image: (x: number, y: number, key: string) => events.add('Image', { x, y, key }),
        text: () => events.add('Text', { y: 0 }),
      },
    } as unknown as GameScene;
    const flow = new DungeonFlowController(scene);
    vi.spyOn(flow, 'checkAndSpawnPendingEnemies').mockImplementation(() => undefined);
    return { flow, scene, traps, enemiesGroup, lightingSystem, addPlayerStaffGlow, setLiquidZones };
  }

  const FLOOR_A = [room(100, 100, 'spawn'), room(600, 100, 'chamber')];
  const FLOOR_B = [room(1200, 900, 'spawn')];

  it('TA-3: construir o andar destrói o que o anterior criou', () => {
    const { flow, traps, enemiesGroup, addPlayerStaffGlow, setLiquidZones } = makeFloorScene([FLOOR_A, FLOOR_A]);
    flow.buildDungeonMap(1920, 1440, 2);
    expect(traps[0].destroy).not.toHaveBeenCalled();

    flow.buildDungeonMap(1920, 1440, 3);

    expect(traps[0].destroy).toHaveBeenCalledTimes(1);
    expect(traps[1].destroy).not.toHaveBeenCalled();
    expect(enemiesGroup.clear).toHaveBeenLastCalledWith(true, true);
    expect(setLiquidZones).toHaveBeenLastCalledWith([]);
    // O jogador atravessa os andares: a luz do cajado (tween + listener) é criada uma vez só.
    expect(addPlayerStaffGlow).toHaveBeenCalledTimes(1);
  });

  it('TA-3: o conteúdo de chunks vizinhos também morre com o andar', () => {
    const { flow, scene, traps } = makeFloorScene([FLOOR_A, FLOOR_A, FLOOR_A, FLOOR_A]);
    Object.assign(scene, { updateWorldAndCameraBounds: vi.fn() });
    flow.buildDungeonMap(1920, 1440, 2);
    flow.updateChunkStream(500); // gera os chunks 0 e 1
    expect(traps).toHaveLength(3);

    flow.buildDungeonMap(1920, 1440, 3);

    traps.slice(0, 3).forEach((trap) => expect(trap.destroy).toHaveBeenCalledTimes(1));
  });

  it('TA-4: as tochas ficam nas salas do andar atual e as antigas somem', () => {
    const { flow, scene, lightingSystem } = makeFloorScene([FLOOR_A, FLOOR_B]);
    flow.buildDungeonMap(1920, 1440, 2);
    const oldTorches = [...scene.lightSprites];
    expect(oldTorches.length).toBeGreaterThan(0);
    lightingSystem.addTorchLights.mockClear();
    lightingSystem.clearTorchLights.mockClear();

    flow.buildDungeonMap(1920, 1440, 3);

    oldTorches.forEach((torch) => expect(torch.destroy).toHaveBeenCalledTimes(1));
    expect(scene.lightSprites.length).toBeGreaterThan(0);
    scene.lightSprites.forEach((torch) => {
      expect(oldTorches).not.toContain(torch);
      expect(isInside(torch, FLOOR_B[0])).toBe(true);
    });
    expect(lightingSystem.clearTorchLights).toHaveBeenCalledTimes(1);
    const lights = lightingSystem.addTorchLights.mock.calls.flatMap(([positions]) => positions);
    expect(lights).toHaveLength(scene.lightSprites.length);
  });

  it('TA-4: getTorchPlacements mantém toda tocha na própria sala, em todos os tipos', () => {
    (['spawn', 'chamber', 'secret_treasure', 'boss'] as const).forEach((type, index) => {
      const r = room(500, 400, type);
      const placements = getTorchPlacements(r, index);
      expect(placements).toHaveLength({ spawn: 8, chamber: 6, secret_treasure: 8, boss: 9 }[type]);
      placements.forEach((p) => expect(isInside(p, r)).toBe(true));
    });
  });
});
