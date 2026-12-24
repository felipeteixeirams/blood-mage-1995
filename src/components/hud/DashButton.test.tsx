import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { SkillsOverlay } from './SkillsOverlay';
import { useGameStore } from '../../store/gameStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: { playButtonClick: vi.fn() },
}));
vi.mock('../../game/systems/CombatFeel', () => ({
  CombatFeel: { triggerVibration: vi.fn() },
}));

const stats = useGameStore.getState().playerStats;

describe('SkillsOverlay: botão de esquiva', () => {
  let container: HTMLDivElement;
  let root: Root;

  const dashButton = () => container.querySelector('button[aria-label^="Esquiva"]') as HTMLButtonElement | null;

  const press = (pointerId: number, isPrimary: boolean) => {
    const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    Object.defineProperties(event, { pointerId: { value: pointerId }, isPrimary: { value: isPrimary } });
    const stop = vi.spyOn(event, 'stopPropagation');
    const stopImmediate = vi.spyOn(event, 'stopImmediatePropagation');
    act(() => {
      dashButton()!.dispatchEvent(event);
    });
    return { stop, stopImmediate };
  };

  beforeEach(() => {
    useGameStore.setState({ activeSkillTrigger: null, dashCooldownMs: 0, dashCooldownMaxMs: 0, isEditingHUD: false });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(<SkillsOverlay stats={stats} getCooldownRemaining={() => 0} onSkillClick={vi.fn()} />);
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('ET-1 tocar no botão pede a esquiva pela store e segura a propagação', () => {
    const { stop, stopImmediate } = press(1, true);

    expect(useGameStore.getState().activeSkillTrigger).toBe('dash');
    expect(stop).toHaveBeenCalled();
    expect(stopImmediate).toHaveBeenCalled();
  });

  it('ET-1 o botão tem 64 px', () => {
    expect(dashButton()!.className.split(' ')).toEqual(expect.arrayContaining(['w-16', 'h-16']));
  });

  it('ET-2 durante a recarga mostra o anel e o tempo restante, e não pede outra esquiva', () => {
    act(() => useGameStore.getState().setDashCooldown(3000));
    act(() => useGameStore.getState().setDashCooldown(1480));

    const ring = dashButton()!.querySelector<HTMLElement>('[data-testid="dash-cooldown-ring"]')!;
    expect(ring.getAttribute('data-progress')).toBe('0.50');
    expect(dashButton()!.textContent).toContain('1.5s');

    press(1, true);
    expect(useGameStore.getState().activeSkillTrigger).toBeNull();

    act(() => useGameStore.getState().setDashCooldown(-4));
    expect(dashButton()!.querySelector('[data-testid="dash-cooldown-ring"]')).toBeNull();
  });

  it('ET-3 responde a um ponteiro não primário (segundo dedo)', () => {
    press(2, false);

    expect(useGameStore.getState().activeSkillTrigger).toBe('dash');
  });
});
