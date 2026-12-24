import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { PlayerStats } from '../types/game';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: { playButtonClick: vi.fn(), playMenuSelect: vi.fn() },
}));

import { useGameStore } from '../store/gameStore';
import { GameOverModal } from './GameOverModal';

const stats = { score: 0, kills: 0, level: 1, floorDepth: 1, timeSurvivedSeconds: 0 } as PlayerStats;

describe('GameOverModal: ação principal por modo', () => {
  let root: Root;
  let container: HTMLDivElement;
  const onRestart = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    onRestart.mockClear();
    useGameStore.setState({ respawnRequested: false });
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  function mainButton(gameMode: 'arcade' | 'campaign'): HTMLButtonElement {
    useGameStore.setState({ gameMode });
    act(() => root.render(<GameOverModal stats={stats} onRestart={onRestart} onGoHome={vi.fn()} />));
    return container.querySelector('button')!;
  }

  it('RN-2 no Arcade oferece "Nova partida" e não pede renascimento', () => {
    const button = mainButton('arcade');
    expect(button.textContent).toBe('NOVA PARTIDA');
    expect(container.textContent).not.toContain('RENASCER');

    act(() => button.click());

    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().respawnRequested).toBe(false);
  });

  it('RN-1 na Campanha pede o renascimento', () => {
    const button = mainButton('campaign');
    expect(button.textContent).toContain('RENASCER NA VILA');

    act(() => button.click());

    expect(useGameStore.getState().respawnRequested).toBe(true);
    expect(onRestart).not.toHaveBeenCalled();
  });
});
