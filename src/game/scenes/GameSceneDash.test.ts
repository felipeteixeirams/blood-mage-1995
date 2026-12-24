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

const run = (isPaused: boolean) => {
  const scene = { isPaused, player: { triggerDash: vi.fn() }, skillSystem: { triggerSkill: vi.fn() } };
  GameScene.prototype.triggerSkill.call(scene as unknown as GameScene, 'dash');
  return scene;
};

describe('GameScene.triggerSkill com o comando de esquiva', () => {
  it('ET-1 o Player executa a esquiva', () => {
    const scene = run(false);

    expect(scene.player.triggerDash).toHaveBeenCalledTimes(1);
    expect(scene.skillSystem.triggerSkill).not.toHaveBeenCalled();
  });

  it('ET-1 pausado não esquiva', () => {
    expect(run(true).player.triggerDash).not.toHaveBeenCalled();
  });
});
