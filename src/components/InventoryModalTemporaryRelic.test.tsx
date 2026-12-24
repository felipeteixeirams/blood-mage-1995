import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from '../store/gameStore';
import { InventoryModal } from './InventoryModal';

describe('InventoryModal: relíquia temporária', () => {
  let root: Root;
  let container: HTMLDivElement;
  const slot = () => container.querySelector('[data-testid="temporary-relic"]');

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.clear();
    useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
    useGameStore.getState().equipRelicById('selo_hemorragico');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<InventoryModal onClose={vi.fn()} />));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const pickUp = () => act(() => useGameStore.getState().equipItem({
    id: 'loot_1', name: 'Anel de Rubi Abissal', type: 'relic', rarity: 'epic', description: 'Reduz Cooldowns', stats: {},
  }));

  it('RL-6 mostra a relíquia de loot identificada como temporária só enquanto ela existe', () => {
    expect(slot()).toBeNull();
    pickUp();
    expect(slot()?.textContent).toContain('Relíquia Temporária');
    expect(slot()?.textContent).toContain('Anel de Rubi Abissal');
    expect(container.textContent).toContain('Relíquias Ativas (1/3)');
  });

  it('RL-6 REMOVER esvazia só o espaço temporário, sem vazar o ponteiro para o jogo', () => {
    pickUp();
    const button = slot()!.querySelector('button')!;
    const onDocumentPointer = vi.fn();
    document.addEventListener('pointerdown', onDocumentPointer);
    act(() => { button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); });
    document.removeEventListener('pointerdown', onDocumentPointer);
    expect(onDocumentPointer).not.toHaveBeenCalled();

    act(() => button.click());

    expect(slot()).toBeNull();
    expect(useGameStore.getState().equipment.relics.map((r) => r.id)).toEqual(['selo_hemorragico']);
  });
});
