import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * GameScene.update, PlayerSkillSystem, InputManager e Player reais; a cena é
 * montada com `Object.create` (o construtor exige o Phaser de verdade).
 */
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
  class Sprite {}
  return {
    default: {
      Scene: class {},
      GameObjects: { Sprite, Container: class {}, Graphics: class {}, Image: class {} },
      Physics: { Arcade: { Sprite } },
      Math: { Vector2 },
      Input: { Keyboard: { JustDown: () => false } },
    },
  };
});

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import Phaser from 'phaser';
import { useGameStore } from '../../store/gameStore';
import { GameScene } from '../scenes/GameScene';
import { Player } from '../objects/Player';
import InputManager from './InputManager';
import { PlayerSkillSystem } from './PlayerSkillSystem';
import { PlayerInputSystem } from './PlayerInputSystem';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const KEYS = 'W,A,S,D,UP,DOWN,LEFT,RIGHT,Q,E,SPACE,R,SHIFT,F,C,Z,X,V,ONE,TWO,THREE,FOUR,FIVE,SIX';

const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })), connected: true };

function setStick(x: number, y: number) {
  pad.axes[0] = x;
  pad.axes[1] = y;
  InputManager.readGamepadState();
}

function makeScene() {
  const scene = Object.create(GameScene.prototype) as GameScene;
  const player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    active: true,
    stats: structuredClone(initialStats),
    x: 0,
    y: 0,
    aimVector: new Phaser.Math.Vector2(1, 0),
    moveVector: new Phaser.Math.Vector2(0, 0),
    updatePlayer: vi.fn(),
    getDashCooldownRemaining: () => 0,
  });
  const empty = () => ({ getChildren: () => [], countActive: () => 0 });
  const keys = Object.fromEntries(KEYS.split(',').map((k) => [k, { isDown: false }]));
  Object.assign(scene, {
    isPaused: false,
    player,
    keys,
    touchMoveVector: { x: 0, y: 0 },
    touchAimVector: { x: 0, y: 0 },
    skillSystem: new PlayerSkillSystem(scene),
    playerInput: new PlayerInputSystem(),
    depthGroup: empty(),
    npcsGroup: empty(),
    npcMarkers: [],
    campaignDiscoverables: [],
    minimapPushAccumMs: 0,
    scavengeablesGroup: empty(),
    enemiesGroup: empty(),
    playerProjectilesGroup: empty(),
    enemyProjectilesGroup: empty(),
    collectiblesGroup: empty(),
    viewportCuller: { update: vi.fn() },
    cameras: { main: { scrollX: 0, scrollY: 0, width: 800, height: 600 } },
    game: { loop: { frame: 1 } },
    lastFootstepNoiseTime: 0,
    emitSound: vi.fn(),
  });
  return { scene, player, keys };
}

const moveOf = (player: Player) => (player as unknown as { moveVector: { x: number; y: number } }).moveVector;

beforeEach(() => {
  vi.stubGlobal('navigator', { getGamepads: () => [pad] });
  InputManager.resetForTests();
  setStick(0, 0);
  useGameStore.setState({ playerStats: structuredClone(initialStats), gameMode: 'arcade' });
});

afterEach(() => vi.unstubAllGlobals());

describe('GP-1: analógico esquerdo move o Player', () => {
  it('GP-1: sem teclado nem toque, o analógico define o movimento do quadro', () => {
    const { scene, player } = makeScene();
    setStick(1, 0);
    scene.update(1000, 16);
    expect(moveOf(player)).toMatchObject({ x: 1, y: 0 });
  });
});

describe('GP-1: uma fonte por quadro, a de maior magnitude', () => {
  it('GP-1: setMoveInput é chamado uma única vez por quadro', () => {
    const { scene, player } = makeScene();
    const spy = vi.spyOn(player, 'setMoveInput');
    setStick(1, 0);
    scene.update(1000, 16);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('GP-1: analógico dentro da deadzone não move', () => {
    const { scene, player } = makeScene();
    setStick(0.05, 0.05);
    scene.update(1000, 16);
    expect(moveOf(player)).toMatchObject({ x: 0, y: 0 });
  });

  it('GP-1: teclado com magnitude maior vence o analógico', () => {
    const { scene, player, keys } = makeScene();
    setStick(0.5, 0);
    keys.W.isDown = true;
    scene.update(1000, 16);
    expect(moveOf(player)).toMatchObject({ x: 0, y: -1 });
  });

  it('GP-1: analógico com magnitude maior vence o toque', () => {
    const { scene, player } = makeScene();
    Object.assign(scene, { touchMoveVector: { x: -0.3, y: 0 } });
    setStick(0, 0.9);
    scene.update(1000, 16);
    expect(moveOf(player)).toMatchObject({ x: 0, y: 0.9 });
  });

  it('GP-1: sem gamepad, o toque segue movendo', () => {
    const { scene, player } = makeScene();
    Object.assign(scene, { touchMoveVector: { x: -0.3, y: 0 } });
    scene.update(1000, 16);
    expect(moveOf(player)).toMatchObject({ x: -0.3, y: 0 });
  });
});

describe('GP-2: Start alterna a pausa', () => {
  const setStart = (pressed: boolean) => {
    pad.buttons[9].pressed = pressed;
    InputManager.readGamepadState();
  };
  const state = () => useGameStore.getState().gameState;

  beforeEach(() => {
    setStart(false);
    useGameStore.setState({ gameState: 'playing', isInventoryOpen: false, isQuickSettingsOpen: false, levelUpData: null });
  });

  it('GP-2: pausa e despausa a cada toque no Start, mesmo com a cena pausada', () => {
    const { scene } = makeScene();
    scene.update(0, 16);
    setStart(true);
    scene.update(16, 16);
    scene.update(32, 16); // segurado: não repete
    expect(state()).toBe('paused');

    scene.isPaused = true; // o que PhaserGame faz com o gameState
    setStart(false);
    scene.update(48, 16);
    setStart(true);
    scene.update(64, 16);
    expect(state()).toBe('playing');
  });

  it('GP-2: Start já segurado ao entrar no jogo não pausa', () => {
    const { scene } = makeScene();
    setStart(true);
    scene.update(0, 16);
    expect(state()).toBe('playing');
  });

  it('GP-2: fora de jogo o Start não muda o estado', () => {
    useGameStore.setState({ gameState: 'menu' });
    const { scene } = makeScene();
    scene.update(0, 16);
    setStart(true);
    scene.update(16, 16);
    expect(state()).toBe('menu');
  });

  it('GP-2: com janela aberta o Start é do menu, inclusive no quadro em que ela fecha', () => {
    const { scene } = makeScene();
    useGameStore.setState({ isInventoryOpen: true });
    scene.update(0, 16);
    setStart(true);
    useGameStore.setState({ isInventoryOpen: false }); // o menu consumiu o Start e fechou
    scene.update(16, 16);
    expect(state()).toBe('playing');
  });

  it('GP-3: com o painel de ajustes rápidos aberto o Start não pausa', () => {
    const { scene } = makeScene();
    useGameStore.setState({ isQuickSettingsOpen: true });
    scene.update(0, 16);
    setStart(true);
    scene.update(16, 16);
    expect(state()).toBe('playing');
  });
});
