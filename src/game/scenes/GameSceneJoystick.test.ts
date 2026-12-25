import { describe, it, expect, vi } from 'vitest';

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
import { useGameStore } from '../../store/gameStore';
import type { GameSettings } from '../../types/game';

/** Configuração que o `update` entrega aos dois joysticks de toque. */
const appliedConfigs = (floatingStick: boolean | undefined) => {
  const settings: GameSettings = { ...useGameStore.getState().settings, floatingStick };
  const joystickConfig = (GameScene.prototype as unknown as {
    joystickConfig(s: GameSettings, zone: 'left' | 'right'): { floatingStick: boolean };
  }).joystickConfig;
  return (['left', 'right'] as const).map((zone) => joystickConfig(settings, zone).floatingStick);
};

describe('GameScene: joystick flutuante', () => {
  it('AM-3 sem floatingStick salvo os dois sticks são flutuantes', () => {
    expect(appliedConfigs(undefined)).toEqual([true, true]);
  });

  it('AM-3 um false salvo é respeitado', () => {
    expect(appliedConfigs(false)).toEqual([false, false]);
  });
});
