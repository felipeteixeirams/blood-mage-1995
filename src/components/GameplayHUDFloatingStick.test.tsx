import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { GameplayHUD } from './GameplayHUD';
import { useGameStore } from '../store/gameStore';
import { loadSettings } from '../utils/localStorage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

describe('GameplayHUD: stick flutuante no painel rápido (UI-15)', () => {
  const initialState = useGameStore.getState();
  let container: HTMLDivElement;
  let root: Root;

  const toggle = () => {
    const label = [...container.querySelectorAll('span')].find((el) => el.textContent === 'JOYSTICK FLUTUANTE');
    const button = label?.nextElementSibling;
    if (!(button instanceof HTMLButtonElement)) throw new Error('chave do joystick flutuante não encontrada');
    return button;
  };

  const setFloatingStick = (floatingStick: boolean | undefined) => {
    act(() => {
      const { settings, updateSettings } = useGameStore.getState();
      const { floatingStick: _previous, ...rest } = settings;
      updateSettings(floatingStick === undefined ? rest : { ...rest, floatingStick });
    });
  };

  beforeEach(() => {
    localStorage.clear();
    useGameStore.setState({ isQuickSettingsOpen: true });
    container = document.createElement('div');
    root = createRoot(container);
    act(() => root.render(<GameplayHUD getCooldownRemaining={() => 0} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    useGameStore.setState(initialState, true);
    localStorage.clear();
  });

  it('SF-1 sem floatingStick salvo a chave aparece ligada', () => {
    setFloatingStick(true);
    const on = toggle().innerHTML;
    setFloatingStick(false);
    const off = toggle().innerHTML;
    expect(on).not.toBe(off);

    setFloatingStick(undefined);
    expect(useGameStore.getState().settings.floatingStick).toBeUndefined();
    expect(toggle().innerHTML).toBe(on);
  });

  it('SF-2 tocar a chave ligada por padrão grava false', () => {
    setFloatingStick(false);
    const off = toggle().innerHTML;
    setFloatingStick(undefined);

    act(() => toggle().click());

    expect(useGameStore.getState().settings.floatingStick).toBe(false);
    expect(loadSettings().floatingStick).toBe(false);
    expect(toggle().innerHTML).toBe(off);
  });
});
