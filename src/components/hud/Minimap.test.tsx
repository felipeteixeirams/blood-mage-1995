import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Minimap } from './Minimap';
import { useGameStore } from '../../store/gameStore';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('Minimap: compacto e ampliável', () => {
  let container: HTMLDivElement;
  let root: Root;

  const map = () => container.querySelector('button') as HTMLButtonElement;
  const classes = () => map().className.split(/\s+/);
  const tap = () => {
    const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });
    let stopped = 0;
    let stoppedImmediate = 0;
    event.stopPropagation = () => { stopped += 1; };
    event.stopImmediatePropagation = () => { stoppedImmediate += 1; };
    act(() => {
      map().dispatchEvent(event);
    });
    return { stopped, stoppedImmediate };
  };

  beforeEach(() => {
    const { settings } = useGameStore.getState();
    useGameStore.setState({
      settings: { ...settings, minimapVisible: true, minimapAlpha: 0.65 },
      minimapRooms: [
        { index: 0, x: 0, y: 0, width: 100, height: 100, type: 'spawn', explored: true, hasPlayer: true, hasChest: false },
      ] as ReturnType<typeof useGameStore.getState>['minimapRooms'],
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<Minimap />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('MA-1 fechado mede 80 px, com fundo translúcido e só o piso no cabeçalho', () => {
    expect(classes()).toEqual(expect.arrayContaining(['w-20', 'p-1', 'bg-[#0f0b09]/40']));
    expect(map().style.opacity).toBe('0.65');
    expect(map().querySelector('.aspect-square')!.className).toContain('bg-black/40');
    expect(map().textContent).toContain('PISO');
    expect(map().textContent).not.toContain('MAPA');
  });

  it('MA-2 cada toque alterna entre 80 e 200 px e segura a propagação', () => {
    expect(tap()).toEqual({ stopped: 1, stoppedImmediate: 1 });
    expect(classes()).toEqual(
      expect.arrayContaining(['w-[200px]', 'z-40', 'absolute', 'top-0', 'right-0', 'bg-[#0f0b09]/90']),
    );
    expect(map().style.opacity).toBe('1');
    // O lugar no fluxo continua com 80 px: os vizinhos não se movem.
    expect(map().parentElement!.className).toContain('w-20');

    tap();
    expect(classes()).toContain('w-20');
    expect(classes()).not.toContain('w-[200px]');
  });
});
