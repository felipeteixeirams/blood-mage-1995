import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { useGameStore } from '../store/gameStore';
import { GameplayHUD } from './GameplayHUD';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));
// Só o toque na magia importa aqui: expõe o `onSkillClick` que o HUD entrega.
vi.mock('./hud/SkillsOverlay', () => ({
  SkillsOverlay: ({ onSkillClick }: { onSkillClick: (key: string) => void }) => (
    <>
      {['nova', 'syphon', 'bone_shield', 'crimson_scythe', 'blood_ritual_circle', 'hemomancy_beam'].map((key) => (
        <button key={key} data-testid={key} onClick={() => onSkillClick(key)} />
      ))}
    </>
  ),
}));

const initialStats = structuredClone(useGameStore.getState().playerStats);

describe('GameplayHUD: toque na magia', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useGameStore.setState({ activeSkillTrigger: null });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each(['nova', 'syphon', 'bone_shield', 'crimson_scythe', 'blood_ritual_circle', 'hemomancy_beam'])(
    'SG-2: %s só envia o comando; o HUD não desconta nem barra por recurso',
    (key) => {
      for (const resources of [{ hp: 100, mana: 100 }, { hp: 5, mana: 0 }]) {
        const stats = { ...initialStats, ...resources };
        useGameStore.setState({ playerStats: stats, activeSkillTrigger: null });
        act(() => root.render(<GameplayHUD getCooldownRemaining={() => 0} />));
        act(() => container.querySelector<HTMLButtonElement>(`[data-testid="${key}"]`)!.click());

        expect(useGameStore.getState().activeSkillTrigger).toBe(key);
        expect(useGameStore.getState().playerStats).toEqual(stats);
      }
    },
  );
});
