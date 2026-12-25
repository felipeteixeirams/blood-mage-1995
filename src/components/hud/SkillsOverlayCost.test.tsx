import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import type { PlayerStats, RelicItem, SpellConfig } from '../../types/game';
import relicsData from '../../data/relics.json';
import spellsData from '../../data/spells.json';
import { Player } from '../../game/objects/Player';
import { useGameStore } from '../../store/gameStore';
import { SkillsOverlay } from './SkillsOverlay';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('phaser', () => ({
  default: { Physics: { Arcade: { Sprite: class {} } } },
}));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));
vi.mock('../../game/systems/CombatFeel', () => ({
  CombatFeel: { triggerVibration: vi.fn() },
}));

const { playerStats, equipment } = useGameStore.getState();
const initial = structuredClone({ playerStats, equipment });
const spells = spellsData as Record<string, SpellConfig>;
const martyrAmulet = (relicsData as unknown as RelicItem[]).find((r) => r.id === 'amuleto_do_martir')!;

const casts: Record<string, (p: Player) => boolean> = {
  hellfire_nova: (p) => p.castNova(),
  syphon_soul: (p) => p.castSyphon(),
  bone_shield: (p) => p.castBoneShield(),
  crimson_scythe: (p) => p.castCrimsonScythe(),
  blood_ritual_circle: (p) => p.castRitualCircle(),
  hemomancy_beam: (p) => p.castHemomancyBeam(),
  blood_tendrils: (p) => p.castBloodTendrils(),
  corpse_burst: (p) => p.castCorpseBurst(),
};
const spellIds = Object.keys(casts);

/** HP que o Player real desconta ao conjurar, com o estado atual da store. */
function chargedByPlayer(spellId: string): number {
  const player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    stats: { ...structuredClone(initial.playerStats), hp: 100 },
    aimVector: { x: 1, y: 0 },
    skillCooldowns: {},
  });
  expect(casts[spellId](player)).toBe(true);
  return 100 - player.stats.hp;
}

describe('SkillsOverlay: custo em sangue', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onSkillClick = vi.fn();

  const render = (stats: Partial<PlayerStats>) =>
    act(() => {
      root.render(
        <SkillsOverlay
          stats={{ ...initial.playerStats, ...stats }}
          getCooldownRemaining={() => 0}
          onSkillClick={onSkillClick}
        />,
      );
    });
  const button = (spellId: string) =>
    container.querySelector<HTMLButtonElement>(`button[aria-label="${spells[spellId].name}"]`)!;
  const isDimmed = (spellId: string) => button(spellId).classList.contains('opacity-50');

  const tap = (spellId: string) => {
    const el = button(spellId);
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      act(() => { el.dispatchEvent(event); });
    }
  };

  beforeEach(() => {
    onSkillClick.mockClear();
    useGameStore.setState({
      gameMode: 'arcade',
      isEditingHUD: false,
      skillPreset: spellIds,
      activeModifiers: [],
      equipment: { ...initial.equipment, relics: [] },
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each([
    ['sem modificadores', [], []],
    ['com rune_famine', ['rune_famine'], []],
    ['com desconto de relíquia', [], [martyrAmulet]],
    ['com rune_famine e desconto', ['rune_famine'], [martyrAmulet]],
  ])('SG-3: o rótulo é o custo que o Player cobra, %s', (_label, activeModifiers, relics) => {
    useGameStore.setState({ activeModifiers, equipment: { ...initial.equipment, relics } });
    render({ hp: 100 });
    for (const spellId of spellIds) {
      const label = button(spellId).querySelector('span')!;
      expect(label.textContent).toBe(`-${chargedByPlayer(spellId)} HP`);
      expect(label.className).toContain('text-red-400');
    }
    expect(container.textContent).not.toContain('MP');
  });

  it('SG-3: o rótulo acompanha o modificador ligado durante a partida', () => {
    render({ hp: 100 });
    expect(button('hellfire_nova').textContent).toBe('-12 HP');
    act(() => useGameStore.setState({ activeModifiers: ['rune_famine'] }));
    expect(button('hellfire_nova').textContent).toBe('-24 HP');
  });

  it('SG-3: custo zero não mostra rótulo', () => {
    const freeRelic: RelicItem = { ...martyrAmulet, effect: { spellCostDiscount: 1 } };
    useGameStore.setState({ equipment: { ...initial.equipment, relics: [freeRelic] } });
    render({ hp: 100 });
    expect(button('hellfire_nova').textContent).toBe('');
  });

  it.each(spellIds)('SG-4: %s apaga só com HP abaixo do custo', (spellId) => {
    const cost = chargedByPlayer(spellId);
    render({ hp: cost - 1 });
    expect(isDimmed(spellId)).toBe(true);
    tap(spellId);
    expect(onSkillClick).not.toHaveBeenCalled();

    render({ hp: cost });
    expect(isDimmed(spellId)).toBe(false);
  });

  it('SG-5: com mana zero, a magia que o HP permite continua disponível', () => {
    render({ hp: 100, mana: 0 });
    for (const spellId of spellIds) {
      expect(isDimmed(spellId)).toBe(false);
      tap(spellId);
    }
    expect(onSkillClick).toHaveBeenCalledTimes(spellIds.length);
  });
});
