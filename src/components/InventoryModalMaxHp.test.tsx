import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from '../store/gameStore';
import { InventoryModal } from './InventoryModal';
import { GameplayHUD } from './GameplayHUD';

describe('Inventário e ferreiro: máximo de HP efetivo', () => {
  let root: Root;
  let container: HTMLDivElement;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    const { prestige, playerStats } = useGameStore.getState();
    useGameStore.setState({
      equipment: { weapon: null, armor: null, relics: [] },
      prestige: { ...prestige, seals: { ...prestige.seals, dark_vitality: 2 } },
      playerStats: { ...playerStats, hp: 100, maxHp: 100 },
    });
    useGameStore.getState().equipRelicById('coracao_abissal');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useGameStore.setState({ activeNPC: null });
    vi.unstubAllGlobals();
  });

  it('HP-3 o Inventário exibe o mesmo máximo do HUD', () => {
    act(() => root.render(<InventoryModal onClose={vi.fn()} />));
    const label = Array.from(container.querySelectorAll('span')).find((s) => s.textContent?.trim() === 'HP Máx:');
    expect(label?.nextElementSibling?.textContent).toBe('156');
  });

  it('HP-3 o ferreiro exibe o mesmo máximo do HUD', () => {
    useGameStore.setState({ activeNPC: 'blacksmith' });
    act(() => root.render(<GameplayHUD getCooldownRemaining={() => 0} />));
    expect(container.textContent).toContain('[Atual: 156 HP]');
  });
});
