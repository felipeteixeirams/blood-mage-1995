import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    BlendModes: { ADD: 1 },
    Physics: { Arcade: { Sprite: class {} } },
  },
}));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));
vi.mock('../objects/Loot', () => ({ LootSprite: class {} }));
vi.mock('./SafeHouseAnimationController', () => ({
  SafeHouseAnimationController: class {
    initialize() {}
    destroy() {}
  },
}));

import type { LootItem } from '../../types/game';
import type { GameScene } from '../scenes/GameScene';
import { useGameStore } from '../../store/gameStore';
import { loadCampaignState } from '../../utils/localStorage';
import { CollisionHandlers } from './CollisionHandlers';
import { DungeonFlowController } from './DungeonFlowController';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const store = () => useGameStore.getState();
const dagger = { id: 'starter_dagger', type: 'weapon', name: 'Adaga de Aço', stats: {} } as unknown as LootItem;

interface FakeSprite {
  active: boolean;
  texture: { key: string };
  getData: (key: string) => unknown;
}

function fakeSprite(key: string) {
  const data: Record<string, unknown> = {};
  const sprite = {
    active: true,
    body: null,
    texture: { key },
    getData: (name: string) => data[name],
    setData: (name: string, value: unknown) => {
      data[name] = value;
    },
    setDepth: () => sprite,
    setScale: () => sprite,
    setSize: () => sprite,
    setAlpha: () => sprite,
    setOrigin: () => sprite,
    setTint: () => sprite,
    setBlendMode: () => sprite,
    destroy: vi.fn(),
  };
  return sprite;
}

function fakeGroup() {
  let children: FakeSprite[] = [];
  return {
    add: vi.fn(),
    getChildren: () => children,
    countActive: () => children.length,
    clear: () => {
      children = [];
    },
    create: (_x: number, _y: number, key: string) => {
      const sprite = fakeSprite(key);
      children.push(sprite);
      return sprite;
    },
  };
}

function makeScene() {
  const room = { x: 0, y: 0, width: 550, height: 420, centerX: 275, centerY: 210, type: 'spawn' };
  const chestsGroup = fakeGroup();
  const groups = ['wallsGroup', 'barrelsGroup', 'collectiblesGroup', 'lootGroup', 'bloodStainsGroup', 'enemiesGroup', 'npcsGroup', 'depthGroup', 'scavengeablesGroup'];
  const scene = {
    ...Object.fromEntries(groups.map((name) => [name, fakeGroup()])),
    chestsGroup,
    currentFloorDepth: 1,
    dungeonGenerator: { generate: () => [room], getChestTextureKey: () => 'spr_chest_south' },
    initMinimap: vi.fn(),
    clearNpcMarkers: vi.fn(),
    createNpcMarker: vi.fn(),
    spawnFloatingText: vi.fn(),
    cameras: { main: { flash: vi.fn() } },
    player: { stats: { hp: 100, maxHp: 100 }, setPosition: vi.fn() },
    add: { image: () => fakeSprite('light'), sprite: () => fakeSprite('door'), text: () => fakeSprite('text') },
    textures: { exists: () => false },
    tweens: { add: vi.fn() },
    playerProjectilePool: { forEachActive: vi.fn() },
    enemyProjectilePool: { forEachActive: vi.fn() },
  } as unknown as GameScene;
  const flow = new DungeonFlowController(scene);
  const daggerChests = () => chestsGroup.getChildren().filter((c) => c.getData('questChest') === 'starter_dagger');
  const openChest = () => new CollisionHandlers(scene).handlePlayerOpenChest(scene.player, daggerChests()[0]);
  return { flow, daggerChests, openChest };
}

/** Safe House montada, baú aberto e adaga equipada. */
function openedOnce() {
  const game = makeScene();
  game.flow.returnToSafeHouse();
  game.openChest();
  useGameStore.setState({ equipment: { weapon: dagger, armor: null, relics: [] } });
  return game;
}

beforeEach(() => {
  localStorage.clear();
  store().resetCampaignProgress();
  store().setGameMode('campaign');
  useGameStore.setState({
    equipment: { weapon: null, armor: null, relics: [] },
    playerStats: structuredClone(initialStats),
  });
});
afterEach(() => vi.restoreAllMocks());

describe('baú da adaga na Safe House', () => {
  it('BA-1 não volta depois de aberto, com a arma em uso', () => {
    const { flow, daggerChests } = openedOnce();
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(0);
  });

  it('BA-1 não volta quando a arma está no corpo pendente', () => {
    const { flow, daggerChests } = openedOnce();
    store().dropCorpse({ zone: 'gloomy_woods', x: 1, y: 1 });
    expect(store().equipment.weapon).toBeNull();
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(0);
  });

  it('BA-1 não volta sem arma quando o blood_bolt está desbloqueado', () => {
    const { flow, daggerChests } = openedOnce();
    useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
    store().unlockCampaignSpell('blood_bolt');
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(0);
  });

  it('BA-1 a abertura fica gravada no save da campanha', () => {
    expect(loadCampaignState().starterChestOpened).toBe(false);
    openedOnce();
    expect(loadCampaignState().starterChestOpened).toBe(true);
    store().setCampaignZone('gloomy_woods');
    expect(loadCampaignState().starterChestOpened).toBe(true);
  });

  it('BA-1 um baú que não foi aberto continua lá, mesmo com outra arma', () => {
    const { flow, daggerChests } = makeScene();
    useGameStore.setState({ equipment: { weapon: dagger, armor: null, relics: [] } });
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(1);
  });

  it('BA-2 volta sem arma, corpo nem blood_bolt', () => {
    const { flow, daggerChests } = openedOnce();
    useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(1);
  });

  it('BA-2 volta quando o corpo pendente não tem arma', () => {
    const { flow, daggerChests } = openedOnce();
    useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
    store().dropCorpse({ zone: 'gloomy_woods', x: 1, y: 1 });
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(1);
  });

  it('BA-2 volta quando o corpo com a arma já foi perdido', () => {
    const { flow, daggerChests } = openedOnce();
    store().dropCorpse({ zone: 'gloomy_woods', x: 1, y: 1 });
    store().setDroppedCorpse({ ...store().playerStats.droppedCorpse, hasDroppedCorpse: false });
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(1);
  });

  it('BA-3 uma campanha nova recria o baú, mesmo com arma em uso', () => {
    const { flow, daggerChests } = openedOnce();
    store().resetCampaignProgress();
    flow.returnToSafeHouse();
    expect(daggerChests()).toHaveLength(1);
    expect(loadCampaignState().starterChestOpened).toBe(false);
  });
});
