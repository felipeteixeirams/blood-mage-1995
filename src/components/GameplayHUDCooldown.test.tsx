import { describe, it, expect, vi, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { GameplayHUD } from './GameplayHUD';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

describe('GameplayHUD: recarga (HUD-03)', () => {
  afterEach(() => vi.useRealTimers());

  it('MA-7 o intervalo do HUD lê a recarga das oito magias', () => {
    vi.useFakeTimers();
    const getCooldownRemaining = vi.fn((_spellId: string) => 0);
    const container = document.createElement('div');
    const root = createRoot(container);
    act(() => root.render(<GameplayHUD getCooldownRemaining={getCooldownRemaining} />));
    getCooldownRemaining.mockClear();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    const read = new Set(getCooldownRemaining.mock.calls.map(([spellId]) => spellId));
    for (const spellId of [
      'hellfire_nova', 'syphon_soul', 'bone_shield', 'crimson_scythe',
      'blood_ritual_circle', 'hemomancy_beam', 'blood_tendrils', 'corpse_burst',
    ]) {
      expect(read).toContain(spellId);
    }
    act(() => root.unmount());
  });
});
