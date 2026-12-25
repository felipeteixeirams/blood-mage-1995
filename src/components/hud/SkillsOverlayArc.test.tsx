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

const initial = useGameStore.getState();
const PRESET = ['hellfire_nova', 'syphon_soul', 'bone_shield', 'crimson_scythe'];
const PX: Record<string, number> = { 'w-12': 48, 'w-14': 56, 'w-16': 64, 'w-24': 96 };

describe('SkillsOverlay: arco, layout salvo e recarga (HUD-03)', () => {
  let container: HTMLDivElement;
  let root: Root;
  let cooldown = 0;

  const buttons = () => Array.from(container.querySelectorAll<HTMLButtonElement>('[data-testid="skill-arc"] > button'));
  const arc = () => container.querySelector<HTMLElement>('[data-testid="skill-arc"]')!;
  // Ordem no DOM: esquiva, depois o preset.
  const dash = () => buttons()[0];
  const skill = (index: number) => buttons()[index + 1];
  const size = (el: HTMLElement) => PX[el.className.split(/\s+/).find((c) => c in PX)!];

  const render = () =>
    act(() => {
      root.render(<SkillsOverlay stats={initial.playerStats} getCooldownRemaining={() => cooldown} onSkillClick={vi.fn()} />);
    });

  const setSettings = (patch: Partial<typeof initial.settings>) =>
    useGameStore.setState({ settings: { ...initial.settings, hudLayout: undefined, leftHandedMode: false, ...patch } });

  const setScreen = (width: number, height: number) => {
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
  };

  beforeEach(() => {
    cooldown = 0;
    setScreen(800, 414);
    useGameStore.setState({ skillPreset: PRESET, isEditingHUD: false, dashCooldownMs: 0 });
    setSettings({});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it('MA-3 sem hudLayout o índice 0 tem 96 px e os demais 56 px', () => {
    render();
    expect([0, 1, 2, 3].map((i) => size(skill(i)))).toEqual([96, 56, 56, 56]);
    expect(size(dash())).toBe(64);
  });

  it('MA-4 sem hudLayout os botões seguem o arco, sem sobreposição', () => {
    render();
    const all = [dash(), ...[0, 1, 2, 3].map(skill)];
    const positions = all.map((el) => [el.style.right, el.style.bottom]);
    expect(positions).toEqual([
      ['144px', '16px'],
      ['0px', '0px'],
      ['131px', '84px'],
      ['84px', '131px'],
      ['20px', '148px'],
    ]);
    const circles = all.map((el) => {
      const r = size(el) / 2;
      return { x: parseFloat(el.style.right) + r, y: parseFloat(el.style.bottom) + r, r };
    });
    circles.forEach((a, i) =>
      circles.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(a.r + b.r)),
    );
    expect(arc().className.split(' ')).toEqual(expect.arrayContaining(['w-52', 'h-52']));
  });

  it('MA-4 slots vazios seguem os mesmos tamanhos e posições', () => {
    useGameStore.setState({ skillPreset: [] });
    render();
    const empty = [0, 1].map((i) => container.querySelector<HTMLElement>(`[data-testid="empty-slot-${i}"]`)!);
    expect(empty.map(size)).toEqual([96, 56]);
    expect([empty[1].style.right, empty[1].style.bottom]).toEqual(['131px', '84px']);
  });

  it('MA-5 usa a posição e o tamanho salvos, sem transform na tela baixa', () => {
    setScreen(568, 320);
    setSettings({ hudLayout: { syphon_soul: { x: 100, y: 50, size: 'small' } } });
    render();
    const button = skill(1);
    expect([button.style.position, button.style.left, button.style.top]).toEqual(['fixed', '100px', '50px']);
    expect(size(button)).toBe(48);
    expect(arc().style.transform).toBe('');
  });

  it('MA-6 limita à borda o botão salvo fora da tela, sem regravar, também ao redimensionar', () => {
    const hudLayout = { hellfire_nova: { x: 2000, y: 900, size: 'large' as const } };
    setSettings({ hudLayout });
    render();
    expect([skill(0).style.left, skill(0).style.top]).toEqual(['704px', '318px']);

    setScreen(568, 320);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect([skill(0).style.left, skill(0).style.top]).toEqual(['472px', '224px']);
    expect(useGameStore.getState().settings.hudLayout).toEqual(hudLayout);
  });

  it('MA-7 o leque é proporcional à maior recarga vista e os segundos crescem no ataque principal', () => {
    const fan = () => skill(0).querySelector<HTMLElement>('[style*="conic-gradient"]');
    cooldown = 1000; // menor que o cooldownMs do catálogo, como numa redução de recarga
    render();
    expect(fan()!.style.background).toContain('360deg');
    cooldown = 500;
    render();
    expect(fan()!.style.background).toContain('180deg');
    expect(skill(0).querySelector('span.text-\\[16px\\]')!.textContent).toBe('0.5s');
    expect(skill(1).querySelector('span.text-\\[11px\\]')!.textContent).toBe('0.5s');

    cooldown = 0;
    render();
    expect(fan()).toBeNull();
    cooldown = 400; // recarga nova: a base anterior foi zerada
    render();
    expect(fan()!.style.background).toContain('360deg');
  });

  it('MA-8 no modo canhoto o arco e a esquiva são espelhados', () => {
    setSettings({ leftHandedMode: true });
    render();
    const all = [dash(), ...[0, 1, 2, 3].map(skill)];
    expect(all.map((el) => [el.style.left, el.style.bottom, el.style.right])).toEqual([
      ['144px', '16px', ''],
      ['0px', '0px', ''],
      ['131px', '84px', ''],
      ['84px', '131px', ''],
      ['20px', '148px', ''],
    ]);
  });

  it('MA-9 até 359 px de altura o arco padrão encolhe a partir do canto do seu lado', () => {
    setScreen(568, 359);
    render();
    expect([arc().style.transform, arc().style.transformOrigin]).toEqual(['scale(0.85)', 'bottom right']);

    setSettings({ leftHandedMode: true });
    render();
    expect(arc().style.transformOrigin).toBe('bottom left');

    setScreen(568, 360);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(arc().style.transform).toBe('');
  });
});
