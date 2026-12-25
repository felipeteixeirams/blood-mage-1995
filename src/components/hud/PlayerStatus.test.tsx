import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from '../../store/gameStore';
import { PlayerStatus } from './PlayerStatus';

describe('PlayerStatus: máximo de HP efetivo', () => {
  let root: Root;
  let container: HTMLDivElement;

  const render = (hp: number) => {
    const stats = { ...useGameStore.getState().playerStats, hp, maxHp: 100 };
    useGameStore.setState({ playerStats: stats });
    act(() => root.render(<PlayerStatus stats={stats} />));
  };
  const addBonuses = () => {
    useGameStore.getState().equipRelicById('coracao_abissal');
    const { prestige } = useGameStore.getState();
    useGameStore.setState({ prestige: { ...prestige, seals: { ...prestige.seals, dark_vitality: 2 } } });
  };
  const bar = () => container.querySelector<HTMLElement>('[title^="Blood Pool"] > div')!;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    const { prestige } = useGameStore.getState();
    useGameStore.setState({
      equipment: { weapon: null, armor: null, relics: [] },
      prestige: { ...prestige, seals: { ...prestige.seals, dark_vitality: 0 } },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('HP-1 exibe o máximo com relíquia do catálogo e prestígio', () => {
    addBonuses();
    render(100);
    expect(container.textContent).toContain('100/156');
  });

  it('HP-2 usa o máximo efetivo como 100% da barra', () => {
    addBonuses();
    render(78);
    expect(bar().style.width).toBe('50%');
  });

  it('HP-2 aplica o limiar crítico de 25% sobre o máximo efetivo', () => {
    addBonuses();
    render(39);
    expect(container.textContent).toContain('FÚRIA CRÍTICA');
    render(40);
    expect(container.textContent).not.toContain('FÚRIA CRÍTICA');
  });

  it('HP-4 sem bônus exibe stats.maxHp', () => {
    render(50);
    expect(container.textContent).toContain('50/100');
    expect(bar().style.width).toBe('50%');
  });
});
