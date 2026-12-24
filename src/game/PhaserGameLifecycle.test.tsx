import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { act, createRef, type MutableRefObject } from 'react';
import { createRoot } from 'react-dom/client';

const { FakeGame, loseContext } = vi.hoisted(() => {
  const loseContext = vi.fn();

  class FakeWebGLRenderer {
    gl = { getExtension: () => ({ loseContext }) };
  }

  /** Só o contrato de ciclo de vida do Phaser 4.2.1: `destroy` marca, o próximo `step` destrói. */
  class FakeGame {
    static last: FakeGame;
    isRunning = true;
    destroyed = false;
    pendingDestroy = false;
    loop = { running: true, stop: () => { this.loop.running = false; } };
    registry = { set: () => undefined };
    scene = { getScene: () => ({ setTouchInputs: () => undefined }) };
    renderer = new FakeWebGLRenderer();
    private handlers = new Map<string, Set<() => void>>();
    events = {
      on: (name: string, fn: () => void) => {
        this.handlers.set(name, (this.handlers.get(name) ?? new Set()).add(fn));
      },
      once: (name: string, fn: () => void) => this.events.on(name, fn),
      off: (name: string, fn: () => void) => this.handlers.get(name)?.delete(fn),
      emit: (name: string) => this.handlers.get(name)?.forEach((fn) => fn()),
    };
    constructor() {
      FakeGame.last = this;
    }
    destroy() {
      this.pendingDestroy = true;
    }
    step() {
      if (!this.pendingDestroy) return;
      this.events.emit('destroy');
      this.destroyed = true;
    }
  }
  return { FakeGame: Object.assign(FakeGame, { Renderer: FakeWebGLRenderer }), loseContext };
});

vi.mock('phaser', () => ({
  default: {
    Game: FakeGame,
    AUTO: 0,
    Scale: { RESIZE: 0, CENTER_BOTH: 0 },
    Renderer: { WebGL: { WebGLRenderer: FakeGame.Renderer } },
    GameObjects: { Graphics: { TargetCamera: { renderList: [] } } },
    Cameras: { Scene2D: { BaseCamera: class { renderList = []; } } },
  },
}));
vi.mock('./scenes/BootScene', () => ({ BootScene: class {} }));
vi.mock('./scenes/GameScene', () => ({ GameScene: class {} }));
vi.mock('./scenes/RecordsScene', () => ({ RecordsScene: class {} }));

import Phaser from 'phaser';
import { PhaserGame } from './PhaserGame';
import type { GameScene } from './scenes/GameScene';

beforeAll(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => loseContext.mockClear());

/** Monta a partida, prepara o jogo com `before` e desmonta. */
async function leaveMatch(before: (game: InstanceType<typeof FakeGame>) => void = () => undefined) {
  const sceneRef = createRef() as MutableRefObject<GameScene | null>;
  const root = createRoot(document.createElement('div'));
  await act(async () => root.render(<PhaserGame gameSceneRef={sceneRef} onGameOver={() => undefined} />));
  const game = FakeGame.last;
  before(game);
  await act(async () => root.unmount());
  return { game, sceneRef };
}

describe('PD-1: sair da partida destrói o Phaser.Game', () => {
  it('PD-1 mantém o loop vivo para o próximo passo concluir a destruição', async () => {
    const { game } = await leaveMatch();
    expect(game).toMatchObject({ pendingDestroy: true, destroyed: false, loop: { running: true } });

    game.step();
    expect(game.destroyed).toBe(true);
  });

  it('PD-1 com o loop parado, força o passo que destrói', async () => {
    const { game } = await leaveMatch((g) => g.loop.stop());
    expect(game.destroyed).toBe(true);
  });

  it('PD-1 jogo ainda iniciando não é forçado (o Phaser quebraria sem as texturas)', async () => {
    const { game } = await leaveMatch((g) => {
      g.isRunning = false;
      g.loop.running = false;
    });
    expect(game).toMatchObject({ pendingDestroy: true, destroyed: false });
  });

  it('PD-1 o jogo descartado não volta a preencher a referência da cena', async () => {
    const { game, sceneRef } = await leaveMatch();
    game.events.emit('ready');
    game.events.emit('step');
    expect(sceneRef.current).toBeNull();
  });
});

describe('PD-1: memória', () => {
  it('PD-1 a câmera estática do Phaser não prende as cenas da partida', async () => {
    const { Graphics } = Phaser.GameObjects;
    const { game } = await leaveMatch(() => {
      Graphics.TargetCamera.renderList.push({} as Phaser.GameObjects.GameObject);
    });
    game.step();
    expect(Graphics.TargetCamera.renderList).toEqual([]);
  });
});

describe('PD-2: contexto WebGL', () => {
  it('PD-2 a destruição libera o contexto uma única vez', async () => {
    const { game } = await leaveMatch();
    expect(loseContext).not.toHaveBeenCalled();
    game.step();
    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});
