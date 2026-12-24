import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Input: {
      Keyboard: {
        JustDown: (key: { _justDown: boolean }) => {
          const was = key._justDown;
          key._justDown = false;
          return was;
        },
      },
    },
  },
}));

import { PauseSystem } from './PauseSystem';
import { CombatFeel } from './CombatFeel';
import { isSimulationBlocked, useGameStore } from '../../store/gameStore';
import type { DialogueTree } from '../../types/campaign';
import type { GameScene } from '../scenes/GameScene';

type StoreState = ReturnType<typeof useGameStore.getState>;

const initial = useGameStore.getState();
const store = () => useGameStore.getState();

const makeScene = () => {
  const world = { isPaused: false };
  const manager = () => ({
    paused: false,
    getDelta: vi.fn(),
    pauseAll() { this.paused = true; },
    resumeAll() { this.paused = false; },
  });
  const step = vi.fn<(time: number, delta: number) => void>();
  return {
    isPaused: false,
    sys: { isActive: () => true, step },
    step,
    time: { now: 0, paused: false },
    physics: {
      world,
      pause: () => { world.isPaused = true; },
      resume: () => { world.isPaused = false; },
    },
    tweens: manager(),
    anims: manager(),
    virtualJoystick: { reset: vi.fn() },
    aimJoystick: { reset: vi.fn() },
    input: { keyboard: { keys: [{ _justDown: false, isDown: true }] } },
  };
};

let scene: ReturnType<typeof makeScene>;
let pause: PauseSystem;
const sync = () => pause.sync(scene as unknown as GameScene);

const FROZEN = { physics: true, time: true, tweens: true, anims: true, update: true };
const RUNNING = { physics: false, time: false, tweens: false, anims: false, update: false };
const readFreeze = () => ({
  physics: scene.physics.world.isPaused,
  time: scene.time.paused,
  tweens: scene.tweens.paused,
  anims: scene.anims.paused,
  update: scene.isPaused,
});

beforeEach(() => {
  useGameStore.setState({ ...initial, gameState: 'playing' }, true);
  scene = makeScene();
  pause = new PauseSystem();
  sync();
});
afterEach(() => pause.dispose());

const WINDOWS: [string, Partial<StoreState>][] = [
  ['pausa', { gameState: 'paused' }],
  ['nível', { levelUpData: { level: 2, choices: [] } }],
  ['inventário', { isInventoryOpen: true }],
  ['talentos', { isTalentsOpen: true }],
  ['prestígio', { isPrestigeOpen: true }],
  ['bestiário', { isBestiaryOpen: true }],
  ['códice', { isCodexOpen: true }],
  ['conquistas', { isAchievementsOpen: true }],
  ['ajustes', { isSettingsOpen: true }],
  ['ajustes rápidos', { isQuickSettingsOpen: true }],
  ['recordes', { isRecordsOpen: true }],
  ['placar', { isHighScoresOpen: true }],
  ['edição do HUD', { isEditingHUD: true }],
  ['observabilidade', { isObservabilityOpen: true }],
  ['teste de som', { isSoundTestOpen: true }],
  ['loja de NPC', { activeNPC: 'cleric' }],
  ['diálogo', { campaignState: { ...initial.campaignState, activeDialogueTree: {} as DialogueTree } }],
];

describe('PA-1: janela ou pausa congela a partida', () => {
  it.each(WINDOWS)('PA-1 PA-2 %s congela e, ao fechar, retoma', (_name, open) => {
    expect(isSimulationBlocked(store())).toBe(false);
    useGameStore.setState(open);
    sync();
    expect(readFreeze()).toEqual(FROZEN);

    useGameStore.setState({ ...initial, gameState: 'playing' });
    sync();
    expect(readFreeze()).toEqual(RUNNING);
  });

  it('PA-1 o tempo da cena não anda na pausa e continua de onde parou', () => {
    scene.sys.step(1000, 16);
    useGameStore.setState({ isInventoryOpen: true });
    sync();
    scene.sys.step(1016, 16);
    scene.sys.step(61_000, 16);
    useGameStore.setState({ isInventoryOpen: false });
    sync();
    scene.sys.step(61_016, 16);
    expect(scene.step.mock.calls).toEqual([[1000, 16], [1000, 0], [1000, 0], [1016, 16]]);
  });

  it('PA-1 os joysticks soltam ao abrir a janela', () => {
    store().setTouchMoveInput(1, 0);
    store().setTouchAimInput(0, 1);
    useGameStore.setState({ isInventoryOpen: true });
    sync();
    expect(scene.virtualJoystick.reset).toHaveBeenCalledTimes(1);
    expect(scene.aimJoystick.reset).toHaveBeenCalledTimes(1);
    expect(store()).toMatchObject({ touchMoveInput: { x: 0, y: 0 }, touchAimInput: { x: 0, y: 0 } });
  });

  it('PA-1 física retomada por fora com a janela aberta volta a parar', () => {
    useGameStore.setState({ isInventoryOpen: true });
    sync();
    scene.physics.resume();
    scene.isPaused = false;
    sync();
    expect(readFreeze()).toEqual(FROZEN);
  });

  it('PA-1 cena ainda carregando só é congelada quando começa a rodar', () => {
    let active = false;
    scene = makeScene();
    scene.sys.isActive = () => active;
    pause = new PauseSystem();
    useGameStore.setState({ gameState: 'paused' });
    sync();
    expect(scene.isPaused).toBe(false);
    active = true;
    sync();
    expect(scene.isPaused).toBe(true);
    expect(scene.physics.world.isPaused).toBe(true);
  });
});

describe('PA-2: só a última janela retoma', () => {
  it('PA-2 fechar uma de duas janelas mantém o jogo parado', () => {
    useGameStore.setState({ isInventoryOpen: true, isTalentsOpen: true });
    sync();
    useGameStore.setState({ isTalentsOpen: false });
    sync();
    expect(readFreeze()).toEqual(FROZEN);
    useGameStore.setState({ isInventoryOpen: false });
    sync();
    expect(readFreeze()).toEqual(RUNNING);
  });

  it('PA-2 janela aberta durante um hit-stop não o encerra antes da hora', () => {
    scene.physics.pause();
    useGameStore.setState({ levelUpData: { level: 2, choices: [] } });
    sync();
    store().setLevelUpData(null);
    sync();
    expect(readFreeze()).toEqual({ ...RUNNING, physics: true });
  });

  it('PA-2 os tweens descartam o tempo da pausa', () => {
    useGameStore.setState({ gameState: 'paused' });
    sync();
    expect(scene.tweens.getDelta).not.toHaveBeenCalled();
    store().setGameState('playing');
    sync();
    expect(scene.tweens.getDelta).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('PA-2 tecla apertada na janela não dispara ao voltar; a que segue segurada continua', () => {
    useGameStore.setState({ isInventoryOpen: true });
    sync();
    const [key] = scene.input.keyboard.keys;
    key._justDown = true;
    useGameStore.setState({ isInventoryOpen: false });
    sync();
    expect(key).toEqual({ _justDown: false, isDown: true });
  });

  it('na morte só o update para: os efeitos continuam', () => {
    useGameStore.setState({ gameState: 'dead' });
    sync();
    expect(readFreeze()).toEqual({ ...RUNNING, update: true });
  });
});

it('sair da partida devolve o passo da cena e solta a trava do hit-stop', () => {
  CombatFeel['isFreezeActive'] = true;
  pause.dispose();
  expect(scene.sys.step).toBe(scene.step);
  expect(CombatFeel['isFreezeActive']).toBe(false);
});
