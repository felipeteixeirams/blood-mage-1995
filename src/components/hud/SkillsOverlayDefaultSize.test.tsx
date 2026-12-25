import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { SkillsOverlay } from './SkillsOverlay';
import { useGameStore } from '../../store/gameStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: { playButtonClick: vi.fn(), setVolumes: vi.fn() },
}));
vi.mock('../../game/systems/CombatFeel', () => ({
  CombatFeel: { triggerVibration: vi.fn() },
}));

const initial = useGameStore.getState();
const PRESET = ['hellfire_nova', 'syphon_soul', 'bone_shield', 'crimson_scythe'];

describe('SkillsOverlay: editor de HUD e recarga da esquiva', () => {
  let container: HTMLDivElement;
  let root: Root;

  const buttons = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[data-testid="skill-arc"] > button'));

  const pointer = (el: HTMLElement, type: string, x: number, y: number) =>
    act(() => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      el.dispatchEvent(event);
    });

  const drag = (index: number) => {
    const el = buttons()[index];
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 200, 100);
    pointer(el, 'pointerup', 200, 100);
  };

  const render = (isEditingHUD: boolean) => {
    useGameStore.setState({
      skillPreset: PRESET,
      isEditingHUD,
      settings: { ...initial.settings, hudLayout: undefined },
    });
    act(() => {
      root.render(<SkillsOverlay stats={initial.playerStats} getCooldownRemaining={() => 0} onSkillClick={vi.fn()} />);
    });
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useGameStore.setState({ settings: initial.settings, isEditingHUD: false, dashCooldownMs: 0 });
  });

  it('AM-1 a recarga da esquiva usa fonte de 11 px', () => {
    useGameStore.setState({ dashCooldownMs: 1500, dashCooldownMaxMs: 3000 });
    render(false);
    const label = Array.from(container.querySelectorAll('button[aria-label^="Esquiva"] span'))
      .find((el) => el.textContent === '1.5s')!;
    expect(label.className.split(' ')).toContain('text-[11px]');
  });

  it('AM-2 mover o ataque principal sem layout salva large, e os demais medium', () => {
    render(true);
    drag(0);
    drag(1);
    const layout = useGameStore.getState().settings.hudLayout!;
    expect(layout.hellfire_nova).toMatchObject({ x: 200, y: 100, size: 'large' });
    expect(layout.syphon_soul.size).toBe('medium');
  });
});
