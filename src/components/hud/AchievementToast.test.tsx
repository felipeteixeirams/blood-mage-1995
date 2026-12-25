import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import { useGameStore } from '../../store/gameStore';
import { AchievementToast } from './AchievementToast';

const notification = (id: number, title: string) => ({
  id,
  achievementId: 'first_blood',
  title,
  description: 'Descrição',
  reward: 10,
  category: 'combat',
});

describe('AchievementToast: janelas abertas (UI-05)', () => {
  let root: Root;
  let container: HTMLDivElement;

  const unlock = (id: number, title: string) =>
    act(() => useGameStore.setState({ lastUnlockedAchievement: notification(id, title) }));
  const setWindow = (open: boolean) => act(() => useGameStore.getState().setQuickSettingsOpen(open));
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const text = () => container.textContent ?? '';

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    useGameStore.setState({ lastUnlockedAchievement: null, isQuickSettingsOpen: false });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<AchievementToast />));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('AV-3 fica oculto enquanto há janela aberta', () => {
    setWindow(true);
    unlock(1, 'Primeiro Sangue');
    expect(text()).toBe('');
  });

  it('AV-3 some quando uma janela abre com o aviso na tela', () => {
    unlock(1, 'Primeiro Sangue');
    expect(text()).toContain('Primeiro Sangue');
    setWindow(true);
    expect(text()).toBe('');
  });

  it('AV-4 exibe o aviso pendente por 4500 ms depois que a janela fecha', () => {
    setWindow(true);
    unlock(1, 'Primeiro Sangue');
    advance(10_000);
    setWindow(false);
    expect(text()).toContain('Primeiro Sangue');
    advance(4499);
    expect(text()).toContain('Primeiro Sangue');
    advance(1);
    expect(text()).toBe('');
  });

  it('AV-4 conquista nova substitui a pendente', () => {
    setWindow(true);
    unlock(1, 'Primeiro Sangue');
    unlock(2, 'Segunda Marca');
    setWindow(false);
    expect(text()).toContain('Segunda Marca');
    expect(text()).not.toContain('Primeiro Sangue');
  });
});
