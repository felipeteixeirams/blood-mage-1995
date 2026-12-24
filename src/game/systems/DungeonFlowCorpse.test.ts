import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    BlendModes: { ADD: 1 },
    Physics: {
      Arcade: {
        Sprite: class {
          active = true;
          constructor(_scene: unknown, public x: number, public y: number) {}
          setTint() {
            return this;
          }
        },
      },
    },
    Utils: { Array: { GetRandom: (list: unknown[]) => list[0] } },
  },
}));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import type { BiomeType } from '../../types/game';
import type { GameScene } from '../scenes/GameScene';
import { useGameStore } from '../../store/gameStore';
import type { Scavengeable } from '../objects/Scavengeable';
import { ContractSystem } from './ContractSystem';
import { DungeonFlowController, findReachablePoint } from './DungeonFlowController';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const store = () => useGameStore.getState();
const corpse = () => store().playerStats.droppedCorpse;
const wall = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

function setCampaign(currentZone: BiomeType, corpseZone?: BiomeType) {
  useGameStore.setState({
    gameMode: 'campaign',
    playerStats: structuredClone(initialStats),
    campaignState: { ...store().campaignState, currentZone },
  });
  if (corpseZone) store().dropCorpse({ zone: corpseZone, x: 500, y: 200 });
}

function makeScene(walls: ReturnType<typeof wall>[] = []) {
  const scavengeables: Scavengeable[] = [];
  const clearable = (children: unknown[] = []) => ({ clear: vi.fn(), getChildren: () => children, add: vi.fn() });
  const room = { x: 0, y: 0, width: 800, height: 400, centerX: 100, centerY: 200, type: 'spawn' };
  const scene = {
    currentFloorDepth: 3,
    pendingEnemySpawns: [],
    waveConfigs: [{ monsterPool: ['skeleton_warrior'] }],
    rooms: [],
    dungeonGenerator: { generate: () => [room] },
    initMinimap: vi.fn(),
    clearNpcMarkers: vi.fn(),
    cameras: { main: { flash: vi.fn() } },
    player: { x: 0, y: 0, stats: { hp: 50, maxHp: 100 }, heal: vi.fn(), addMana: vi.fn(), setPosition: vi.fn() },
    add: {
      existing: vi.fn(),
      image: () => ({ setBlendMode: () => ({ setDepth: () => ({ setAlpha: () => ({ setScale: () => ({}) }) }) }) }),
      text: () => ({ setOrigin: () => ({ setDepth: () => ({ y: 0 }) }) }),
    },
    physics: { add: { existing: vi.fn() } },
    tweens: { add: vi.fn() },
    playerProjectilePool: { forEachActive: vi.fn() },
    enemyProjectilePool: { forEachActive: vi.fn() },
    wallsGroup: clearable(walls.map((body) => ({ body: { ...body, enable: true } }))),
    scavengeablesGroup: { ...clearable(), add: (s: Scavengeable) => scavengeables.push(s) },
    ...Object.fromEntries(
      ['chestsGroup', 'barrelsGroup', 'collectiblesGroup', 'lootGroup', 'bloodStainsGroup', 'enemiesGroup', 'npcsGroup', 'depthGroup'].map(
        (key) => [key, clearable()],
      ),
    ),
  } as unknown as GameScene;
  const flow = new DungeonFlowController(scene);
  vi.spyOn(flow, 'checkAndSpawnPendingEnemies').mockImplementation(() => undefined);
  return { flow, scene, scavengeables };
}

beforeEach(() => {
  vi.spyOn(ContractSystem, 'onFloorCompleted').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('saída da Safe House com corpo pendente', () => {
  it('RN-4 carrega a zona gravada no corpo, na mesma profundidade, sem premiar um andar', () => {
    setCampaign('safe_house', 'catacumbas_martires');
    const { flow, scene } = makeScene();
    const build = vi.spyOn(flow, 'buildDungeonMap').mockImplementation(() => undefined);

    flow.advanceToNextFloor();

    expect(store().campaignState.currentZone).toBe('catacumbas_martires');
    expect(build).toHaveBeenCalledWith(1920, 1440, 3);
    expect(scene.currentFloorDepth).toBe(3);
    expect(ContractSystem.onFloorCompleted).not.toHaveBeenCalled();
    expect(corpse().hasDroppedCorpse).toBe(true);
  });

  it('RN-4 sem corpo, segue para a primeira zona', () => {
    setCampaign('safe_house');
    const { flow, scene } = makeScene();
    vi.spyOn(flow, 'buildDungeonMap').mockImplementation(() => undefined);

    flow.advanceToNextFloor();

    expect(store().campaignState.currentZone).toBe('gloomy_woods');
    expect(scene.currentFloorDepth).toBe(4);
  });

  it.each<[BiomeType, BiomeType, boolean]>([
    ['fosso_chagas', 'fosso_chagas', false],
    ['santuario_sangue', 'santuario_sangue', false],
    ['gloomy_woods', 'fosso_chagas', true],
  ])('RN-4 sair de %s com o corpo em %s mantém o corpo: %s', (zone, corpseZone, kept) => {
    setCampaign(zone, corpseZone);
    const { flow } = makeScene();
    vi.spyOn(flow, 'buildDungeonMap').mockImplementation(() => undefined);

    flow.advanceToNextFloor();

    expect(corpse().hasDroppedCorpse).toBe(kept);
  });

  it('RN-1 returnToSafeHouse limpa o andar e monta a Safe House sem perder o corpo', () => {
    setCampaign('fosso_chagas', 'fosso_chagas');
    const { flow, scene } = makeScene();
    const build = vi.spyOn(flow, 'buildDungeonMap').mockImplementation(() => undefined);

    flow.returnToSafeHouse();

    expect(store().campaignState.currentZone).toBe('safe_house');
    expect(scene.lootGroup.clear).toHaveBeenCalledWith(true, true);
    expect(build).toHaveBeenCalledWith(1920, 1440, 3);
    expect(corpse().hasDroppedCorpse).toBe(true);
  });
});

describe('criação do corpo na zona', () => {
  it('RN-5 cria o corpo no ponto da morte quando ele é transitável', () => {
    setCampaign('fosso_chagas', 'fosso_chagas');
    const { flow, scavengeables } = makeScene();

    flow.buildDungeonMap(1920, 1440, 3);

    expect(scavengeables).toHaveLength(1);
    expect(scavengeables[0]).toMatchObject({ scavengeType: 'player_corpse', x: 500, y: 200 });
  });

  it('RN-5 com parede no ponto, usa o transitável mais próximo e atualiza a bússola', () => {
    setCampaign('fosso_chagas', 'fosso_chagas');
    const { flow, scavengeables } = makeScene([wall(400, 150, 200, 100)]);

    flow.buildDungeonMap(1920, 1440, 3);

    const [placed] = scavengeables;
    // 100 px de parede: sai pela borda de cima ou de baixo, com folga para o corpo do jogador.
    expect(placed.x).toBeCloseTo(500, -1);
    expect(Math.abs(placed.y - 200)).toBeGreaterThanOrEqual(64);
    expect(Math.abs(placed.y - 200)).toBeLessThan(80);
    expect(corpse()).toMatchObject({ hasDroppedCorpse: true, x: placed.x, y: placed.y });
  });

  it('RN-5 outra zona não recebe o corpo', () => {
    setCampaign('fosso_chagas', 'catacumbas_martires');
    const { flow, scavengeables } = makeScene();
    flow.buildDungeonMap(1920, 1440, 3);
    expect(scavengeables).toHaveLength(0);
  });

  it('RN-5 área livre, mas cercada, não conta como transitável', () => {
    const cage = [wall(400, 100, 200, 20), wall(400, 280, 200, 20), wall(400, 100, 20, 200), wall(580, 100, 20, 200)];
    const point = findReachablePoint({
      target: { x: 500, y: 200 },
      start: { x: 100, y: 200 },
      obstacles: cage,
      mapW: 800,
      mapH: 400,
    });
    const inside = point.x > 400 && point.x < 600 && point.y > 100 && point.y < 300;
    expect(inside).toBe(false);
  });
});
