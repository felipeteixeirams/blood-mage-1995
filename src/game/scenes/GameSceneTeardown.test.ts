import { EventEmitter } from 'node:events';
import { describe, it, expect, vi, afterEach } from 'vitest';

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

import { GameScene } from './GameScene';

type SceneGlobals = { gameScene?: unknown; __triggerFearDistortion?: unknown };
const globals = window as unknown as SceneGlobals;

/** Cena com os sistemas trocados por espiões; `cleanups` são as limpezas esperadas. */
function createScene() {
  const cleanups = {
    virtualJoystick: { destroy: vi.fn() },
    aimJoystick: { destroy: vi.fn() },
    enemyTelegraphSystem: { cleanup: vi.fn() },
    bloodSplatterSystem: { cleanup: vi.fn() },
    flickerTimer: { destroy: vi.fn() },
    performanceMonitor: { disable: vi.fn() },
    postFX: { reset: vi.fn() },
    lightingSystem: { shutdown: vi.fn() },
    lightingPolish: { cleanup: vi.fn() },
    atmosphereSystem: { cleanup: vi.fn() },
    shadowSystem: { destroy: vi.fn() },
    reflectionSystem: { destroy: vi.fn() },
    advancedParticles: { stopAll: vi.fn() },
  };
  const scene = Object.assign(new GameScene(), cleanups, { events: new EventEmitter() }) as unknown as {
    teardown(): void;
    fearDistortionHook: unknown;
  };
  const calls = () => Object.values(cleanups).map((system) => Object.values(system)[0].mock.calls.length);
  return { scene, calls };
}

afterEach(() => {
  delete globals.gameScene;
  delete globals.__triggerFearDistortion;
});

describe('GameScene.teardown', () => {
  it('PD-1 limpa cada sistema uma única vez, mesmo chamado de novo', () => {
    const { scene, calls } = createScene();

    scene.teardown();
    scene.teardown();

    expect(calls()).toEqual(Array(13).fill(1));
  });

  it('PD-1 solta as referências globais da própria cena', () => {
    const { scene } = createScene();
    globals.gameScene = scene;
    globals.__triggerFearDistortion = scene.fearDistortionHook;

    scene.teardown();

    expect(globals.gameScene).toBeNull();
    expect(globals.__triggerFearDistortion).toBeUndefined();
  });

  it('PD-1 não apaga as referências de uma partida nova', () => {
    const { scene } = createScene();
    const next = createScene().scene;
    globals.gameScene = next;
    globals.__triggerFearDistortion = next.fearDistortionHook;

    scene.teardown();

    expect(globals.gameScene).toBe(next);
    expect(globals.__triggerFearDistortion).toBe(next.fearDistortionHook);
  });
});
