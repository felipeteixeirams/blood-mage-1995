import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const { playHeartbeat } = vi.hoisted(() => ({ playHeartbeat: vi.fn() }));

vi.mock('phaser', () => ({ default: {} }));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy(
    {},
    { get: (_target, key) => (key === 'playHeartbeat' ? playHeartbeat : () => undefined) }
  ),
}));

import { useGameStore } from '../../store/gameStore';
import { LowHpAlarm } from './LowHpAlarm';

describe('LowHpAlarm', () => {
  let root: Root;
  let container: HTMLDivElement;
  let vibrate: ReturnType<typeof vi.fn>;
  const initial = useGameStore.getState();

  const setStats = (patch: Partial<typeof initial.playerStats>) =>
    act(() => {
      const { playerStats } = useGameStore.getState();
      useGameStore.setState({ playerStats: { ...playerStats, ...patch } });
    });
  const render = () => act(() => root.render(<LowHpAlarm />));
  const border = () => container.querySelector<HTMLElement>('[data-testid="low-hp-border"]');
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    playHeartbeat.mockClear();
    localStorage.clear();
    useGameStore.setState({
      gameState: 'playing',
      settings: { ...initial.settings, flashesEnabled: true },
      equipment: { weapon: null, armor: null, relics: [] },
      prestige: { ...initial.prestige, seals: { ...initial.prestige.seals, dark_vitality: 0 } },
      isInventoryOpen: false,
      playerStats: {
        ...initial.playerStats,
        hp: 25,
        maxHp: 100,
        isUnconscious: false,
        isDefinitivelyDead: false,
      },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(navigator, 'vibrate');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('VB-1 exibe a borda vermelha pulsante com vida em 25%', () => {
    render();
    expect(border()).not.toBeNull();
    expect(border()!.style.animation).toContain('lowHpPulse 1000ms');
  });

  it('VB-1 não exibe a borda com vida acima de 25% nem com vida 0', () => {
    setStats({ hp: 26 });
    render();
    expect(border()).toBeNull();
    setStats({ hp: 0 });
    expect(border()).toBeNull();
    expect(playHeartbeat).not.toHaveBeenCalled();
  });

  it('VB-2 toca o batimento ao ativar e a cada 1000 ms', () => {
    render();
    expect(playHeartbeat).toHaveBeenCalledTimes(1);
    advance(999);
    expect(playHeartbeat).toHaveBeenCalledTimes(1);
    advance(1);
    expect(playHeartbeat).toHaveBeenCalledTimes(2);
    advance(2000);
    expect(playHeartbeat).toHaveBeenCalledTimes(4);
  });

  it('VB-2 limpa o intervalo ao desmontar', () => {
    render();
    act(() => root.render(<></>));
    expect(vi.getTimerCount()).toBe(0);
    advance(3000);
    expect(playHeartbeat).toHaveBeenCalledTimes(1);
  });

  it('VB-3 vibra [60, 80, 60] a cada batimento', () => {
    render();
    advance(1000);
    expect(vibrate.mock.calls).toEqual([[[60, 80, 60]], [[60, 80, 60]]]);
  });

  it.each([
    ['a vida passa de 25%', () => setStats({ hp: 26 })],
    ['o jogador desmaia', () => setStats({ isUnconscious: true })],
    ['o jogador morre de vez', () => setStats({ isDefinitivelyDead: true })],
    ['uma janela abre', () => act(() => useGameStore.setState({ isInventoryOpen: true }))],
    ['o jogo pausa', () => act(() => useGameStore.setState({ gameState: 'paused' }))],
  ])('VB-5 para a borda e o batimento quando %s', (_name, change) => {
    render();
    change();
    expect(border()).toBeNull();
    advance(3000);
    expect(playHeartbeat).toHaveBeenCalledTimes(1);
  });

  it('VB-6 com flashes desligados exibe a borda sem animação', () => {
    useGameStore.setState({ settings: { ...initial.settings, flashesEnabled: false } });
    render();
    expect(border()!.style.animation).toBe('');
    expect(border()!.style.opacity).toBe('0.7');
  });

  it('VB-8 segue sem erro quando navigator.vibrate não existe', () => {
    Reflect.deleteProperty(navigator, 'vibrate');
    expect('vibrate' in navigator).toBe(false);
    render();
    advance(1000);
    expect(border()).not.toBeNull();
    expect(playHeartbeat).toHaveBeenCalledTimes(2);
  });
});
