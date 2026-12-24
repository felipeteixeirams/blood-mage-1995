import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { GameOverModal } from './GameOverModal';
import type { PlayerStats } from '../types/game';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/soundEngine', () => ({
  soundEngine: { playButtonClick: vi.fn(), playMenuSelect: vi.fn() },
}));

// jsdom não calcula leiaute: aqui se trava o contrato de classes; a geometria
// real é medida em tests/e2e/game-over-mobile.spec.ts.
const SHORT = '[@media(max-height:479px)]:';

const stats = {
  score: 1234,
  kills: 7,
  level: 3,
  floorDepth: 2,
  timeSurvivedSeconds: 95,
} as PlayerStats;

describe('GameOverModal — leiaute em tela baixa', () => {
  let container: HTMLDivElement;
  let root: Root;
  let buttons: HTMLButtonElement[];
  let actions: HTMLElement;
  let panel: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root.render(<GameOverModal stats={stats} onRestart={vi.fn()} onGoHome={vi.fn()} />);
    });
    buttons = Array.from(container.querySelectorAll('button'));
    actions = buttons[0].parentElement as HTMLElement;
    panel = actions.parentElement as HTMLElement;
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('TM-1: painel limitado à tela, estatísticas em 4 colunas e botões lado a lado', () => {
    const statsGrid = actions.previousElementSibling as HTMLElement;

    expect(buttons).toHaveLength(2);
    expect(panel.classList).toContain('max-h-[94dvh]');
    expect(panel.classList).toContain('overflow-y-auto');
    expect(panel.classList).toContain('touch-pan-y');
    expect(statsGrid.classList).toContain(`${SHORT}grid-cols-4`);
    expect(actions.classList).toContain(`${SHORT}flex-row`);
  });

  it('TM-2: o leiaute fora da tela baixa continua o mesmo', () => {
    const statsGrid = actions.previousElementSibling as HTMLElement;

    for (const cls of ['max-w-md', 'p-6', 'space-y-6']) expect(panel.classList).toContain(cls);
    expect(panel.classList).toContain('[@media(min-height:720px)]:max-h-dvh');
    expect(statsGrid.classList).toContain('grid-cols-2');
    expect(actions.classList).toContain('flex-col');
  });
});
