import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';

/** Player, CombatEffectsSystem, store e LevelUpModal reais; a escolha fecha como no App. */
vi.mock('phaser', () => {
  class Sprite {
    constructor(public scene: unknown) {}
    setCollideWorldBounds() { return this; }
    setSize() { return this; }
    setOffset() { return this; }
    clearTint() { return this; }
  }
  class Vector2 {
    constructor(public x = 0, public y = 0) {}
  }
  return { default: { Physics: { Arcade: { Sprite } }, Math: { Vector2 } } };
});

import { Player } from '../objects/Player';
import { CombatEffectsSystem } from './CombatEffectsSystem';
import { LevelUpModal } from '../../components/LevelUpModal';
import { useGameStore } from '../../store/gameStore';
import type { GameScene } from '../scenes/GameScene';
import type { UpgradeOption } from '../../types/game';

const initial = useGameStore.getState();
const store = () => useGameStore.getState();

const makePlayer = () => {
  const scene = {
    add: { existing: () => undefined },
    physics: { add: { existing: () => undefined } },
    callbacks: { onLevelUp: (level: number, choices: UpgradeOption[]) => store().queueLevelUp({ level, choices }) },
  } as unknown as GameScene;
  scene.combatEffects = new CombatEffectsSystem(scene);
  scene.player = new Player(scene, 0, 0);
  return { player: scene.player, combatEffects: scene.combatEffects };
};

/** Níveis oferecidos, na ordem em que as telas aparecem. */
const drainChoices = () => {
  const levels: number[] = [];
  for (let offer = store().levelUpData; offer; offer = store().levelUpData) {
    expect(offer.choices).toHaveLength(3);
    levels.push(offer.level);
    store().setLevelUpData(null);
  }
  return levels;
};

beforeAll(() => vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true));
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => useGameStore.setState({ ...initial, gameState: 'playing' }, true));

describe('PA-3: uma escolha por nível', () => {
  it('PA-3 XP de dois níveis (50 + 70) sobe dois e oferece duas escolhas em sequência', () => {
    const { player } = makePlayer();
    expect(player.addXp(125)).toBe(true);
    expect(player.stats).toMatchObject({ level: 3, currentXp: 5, nextLevelXp: 98, pendingStatPoints: 2 });
    expect(drainChoices()).toEqual([2, 3]);
  });

  it('PA-3 XP abaixo do nível não oferece escolha', () => {
    const { player } = makePlayer();
    expect(player.addXp(49)).toBe(false);
    expect(store().levelUpData).toBeNull();
  });

  it('PA-3 subir de nível com uma escolha aberta não a sobrescreve', () => {
    const { player } = makePlayer();
    player.addXp(50);
    const open = store().levelUpData;
    player.addXp(70);
    expect(store().levelUpData).toBe(open);
    expect(drainChoices()).toEqual([2, 3]);
  });

  it('PA-3 quem ainda chama triggerLevelUp depois de addXp não duplica a escolha', () => {
    const { player, combatEffects } = makePlayer();
    player.addXp(50);
    combatEffects.triggerLevelUp();
    expect(drainChoices()).toEqual([2]);
  });

  it('PA-3 sair da partida descarta as escolhas pendentes', () => {
    makePlayer().player.addXp(125);
    store().setGameState('menu');
    expect(store()).toMatchObject({ levelUpData: null, levelUpQueue: [] });
  });

  it('PA-3 o segundo clique de um duplo clique não escolhe a dádiva seguinte', async () => {
    const choices = [{ id: 'x', title: 'Dádiva', description: '', icon: 'zap', rarity: 'common' }] as UpgradeOption[];
    const onSelect = vi.fn();
    const container = document.body.appendChild(document.createElement('div'));
    const root = createRoot(container);
    await act(async () => root.render(<LevelUpModal level={2} options={choices} onSelectOption={onSelect} />));
    const click = (detail: number) =>
      act(async () => {
        container.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
      });
    await click(1);
    await click(2);
    expect(onSelect).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
  });
});
