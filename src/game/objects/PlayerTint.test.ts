import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Cor do manto: Player, GameScene e store reais; só o Phaser e o som são falsos. */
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
import type { LootItem, PlayerStats } from '../../types/game';
import { useGameStore } from '../../store/gameStore';
import { GameScene } from '../scenes/GameScene';
import { Player } from './Player';

const GOLDEN = 0xfef08a;
const CORRUPTED = 0xd8b4fe;
const RARE = 0x3b82f6;
const KNOCKOUT = 0x550000;
const FRAME = 16;

const store = () => useGameStore.getState();
const initialStats = structuredClone(store().playerStats);
const initialSettings = structuredClone(store().settings);
const initialCampaign = structuredClone(store().campaignState);
const rareArmor: LootItem = { id: 'manto', name: 'Manto', type: 'armor', rarity: 'rare', stats: {} };
const healthy: StatusConditions = { bleeding: false, poison: false, infection: false };

type StatusConditions = PlayerStats['statusConditions'];
type TintedPlayer = Player & { tint: number; tintWrites: number };

function makePlayer(): TintedPlayer {
  // Todo método de desenho devolve o próprio objeto, como no Phaser.
  const graphics: object = new Proxy({}, { get: () => () => graphics });
  const scene = { add: { existing: vi.fn(), graphics: () => graphics }, physics: { add: { existing: vi.fn() } } };
  return new Player(scene as unknown as Phaser.Scene, 100, 100) as TintedPlayer;
}

function setPalette(activePaletteId: string) {
  useGameStore.setState({ settings: { ...store().settings, activePaletteId } });
}

function setStatus(statusConditions: StatusConditions) {
  useGameStore.setState({ playerStats: { ...store().playerStats, statusConditions } });
}

function equipRareArmor() {
  useGameStore.setState({ equipment: { weapon: null, armor: rareArmor, relics: [] } });
}

/** Desmaia e atualiza até o jogador acordar. */
function knockOutAndWake(player: TintedPlayer) {
  player.takeDamage(9999);
  expect(player.stats.isUnconscious).toBe(true);
  player.updatePlayer(0, FRAME);
  expect(player.tint).toBe(KNOCKOUT);
  player.updatePlayer(FRAME, 10_000);
  expect(player.stats.isUnconscious).toBe(false);
}

function respawn(player: TintedPlayer) {
  player.stats.isDefinitivelyDead = true;
  player.setTint(KNOCKOUT);
  const scene = Object.assign(new GameScene(), {
    player,
    physics: { resume: vi.fn() },
    dungeonFlow: { returnToSafeHouse: vi.fn() },
    scavengingSystem: { cancelScavenging: vi.fn() },
  }) as unknown as GameScene;
  scene.respawnPlayer();
}

beforeEach(() => {
  useGameStore.setState({
    playerStats: structuredClone(initialStats),
    settings: { ...initialSettings, activePaletteId: 'golden' },
    equipment: { weapon: null, armor: null, relics: [] },
    campaignState: { ...initialCampaign, currentZone: 'fosso_chagas' },
  });
});

describe('Player: cor do manto', () => {
  it('PM-1 renascer devolve a paleta ativa', () => {
    const player = makePlayer();
    respawn(player);
    expect(player.tint).toBe(GOLDEN);
  });

  it('PM-2 acordar do desmaio devolve a paleta ativa no mesmo quadro', () => {
    const player = makePlayer();
    knockOutAndWake(player);
    expect(player.tint).toBe(GOLDEN);
  });

  it('PM-2 levar dano mantém a paleta durante e depois da invulnerabilidade', () => {
    const player = makePlayer();
    player.takeDamage(5);
    player.updatePlayer(0, FRAME);
    expect(player.tint).toBe(GOLDEN);
    player.updatePlayer(FRAME, 900);
    expect(player.isInvulnerable).toBe(false);
    player.updatePlayer(FRAME * 2, FRAME);
    expect(player.tint).toBe(GOLDEN);
  });

  it.each(['bleeding', 'poison', 'infection'] as const)('PM-2 %s não apaga a paleta, nem ao terminar', (status) => {
    const player = makePlayer();
    setStatus({ ...healthy, [status]: true });
    player.updatePlayer(0, FRAME);
    expect(player.tint).toBe(GOLDEN);
    setStatus(healthy);
    player.updatePlayer(FRAME, FRAME);
    expect(player.tint).toBe(GOLDEN);
  });

  it('PM-2 não repinta a cada quadro quando nada mudou', () => {
    const player = makePlayer();
    const writes = player.tintWrites;
    for (let i = 0; i < 10; i++) player.updatePlayer(i * FRAME, FRAME);
    expect(player.tintWrites).toBe(writes);
  });

  it('PM-2 trocar de paleta ou de equipamento repinta no quadro seguinte', () => {
    const player = makePlayer();
    setPalette('corrupted');
    player.updatePlayer(0, FRAME);
    expect(player.tint).toBe(CORRUPTED);
    equipRareArmor();
    player.updatePlayer(FRAME, FRAME);
    expect(player.tint).toBe(RARE);
    useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
    player.updatePlayer(FRAME * 2, FRAME);
    expect(player.tint).toBe(CORRUPTED);
  });

  it('PM-3 equipamento raro mantém a cor da raridade com status e após o desmaio', () => {
    equipRareArmor();
    const player = makePlayer();
    setStatus({ ...healthy, poison: true });
    player.updatePlayer(0, FRAME);
    expect(player.tint).toBe(RARE);
    setStatus(healthy);
    knockOutAndWake(player);
    expect(player.tint).toBe(RARE);
  });

  it('PM-3 renascer com o equipamento raro mantém a cor da raridade', () => {
    // Na Safe House os pertences não caem.
    useGameStore.setState({ campaignState: { ...initialCampaign, currentZone: 'safe_house' } });
    equipRareArmor();
    const player = makePlayer();
    respawn(player);
    expect(player.tint).toBe(RARE);
  });
});
