import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/** PauseSystem, PlayerSkillSystem, InputManager e Player reais; cena mínima. */
vi.mock('phaser', () => {
  class Vector2 {
    constructor(public x = 0, public y = 0) {}
    copy(v: { x: number; y: number }) { this.x = v.x; this.y = v.y; return this; }
    normalize() { return this; }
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
import { Player } from '../objects/Player';
import type { GameScene } from '../scenes/GameScene';
import InputManager from './InputManager';
import { PauseSystem } from './PauseSystem';
import { PlayerSkillSystem } from './PlayerSkillSystem';

const initial = useGameStore.getState();
const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })), connected: true };
const A = 0;
const B = 1;

const makeGame = () => {
  const player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    stats: structuredClone(initial.playerStats),
    skillCooldowns: {},
    dashCooldownTimer: 0,
    isDashing: false,
    aimVector: new Phaser.Math.Vector2(1, 0),
    moveVector: new Phaser.Math.Vector2(0, 0),
    dashVector: new Phaser.Math.Vector2(0, 0),
  });
  const manager = { getDelta: vi.fn(), pauseAll: vi.fn(), resumeAll: vi.fn() };
  const scene = {
    isPaused: false,
    player,
    sys: { isActive: () => true, step: vi.fn() },
    time: { now: 0, paused: false },
    physics: { world: { isPaused: false }, pause: vi.fn(), resume: vi.fn() },
    tweens: manager,
    anims: manager,
    input: { keyboard: { keys: [] } },
    emitSound: vi.fn(),
  } as unknown as GameScene;
  const skills = new PlayerSkillSystem(scene);
  vi.spyOn(skills, 'executeBoneShieldEffect').mockImplementation(() => undefined);
  scene['skillSystem'] = skills;
  const pause = new PauseSystem();
  /** Um quadro do jogo: pausa antes da cena, como em PhaserGame. */
  const frame = () => {
    InputManager.readGamepadState();
    pause.sync(scene);
    skills.handleGamepadInput();
  };
  return { player, pause, frame };
};

beforeEach(() => {
  vi.stubGlobal('navigator', { getGamepads: () => [pad] });
  pad.buttons.forEach((button) => { button.pressed = false; });
  InputManager.resetForTests();
  useGameStore.setState({ ...initial, gameState: 'playing', gameMode: 'arcade' }, true);
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  { name: 'B não vira bone_shield', button: B, cast: 'castBoneShield' as const, costsHp: true },
  { name: 'A não vira esquiva', button: A, cast: 'triggerDash' as const, costsHp: false },
])('R-1 PA-2 botão $name ao fechar a janela; solto e apertado de novo, dispara', ({ button, cast, costsHp }) => {
  const { player, pause, frame } = makeGame();
  const spy = vi.spyOn(player, cast);
  const hp = player.stats.hp;
  frame();

  useGameStore.setState({ isInventoryOpen: true });
  frame();
  pad.buttons[button].pressed = true;
  frame();
  useGameStore.setState({ isInventoryOpen: false }); // fecha com o botão ainda segurado
  frame();
  frame();
  expect(spy).not.toHaveBeenCalled();
  expect(player.stats.hp).toBe(hp);

  pad.buttons[button].pressed = false;
  frame();
  pad.buttons[button].pressed = true;
  frame();
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy).toHaveReturnedWith(true);
  expect(player.stats.hp < hp).toBe(costsHp);
  pause.dispose();
});
