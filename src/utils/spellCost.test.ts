import { describe, it, expect } from 'vitest';
import type { SpellConfig } from '../types/game';
import spellsData from '../data/spells.json';
import { getSpellBloodCost } from './spellCost';

const nova = (spellsData as Record<string, SpellConfig>).hellfire_nova;

describe('SG-1: fórmula do custo em sangue', () => {
  it('SG-1: usa bloodCost e, sem ele, manaCost', () => {
    expect(getSpellBloodCost({ ...nova, bloodCost: 12, manaCost: 15 }, { activeModifiers: [] })).toBe(12);
    expect(getSpellBloodCost({ ...nova, bloodCost: undefined, manaCost: 15 }, { activeModifiers: [] })).toBe(15);
  });

  it('SG-1: dobra em rune_famine, aplica o desconto e só então arredonda', () => {
    const spell = { ...nova, bloodCost: 23 };
    expect(getSpellBloodCost(spell, { activeModifiers: ['rune_famine'] })).toBe(46);
    expect(getSpellBloodCost(spell, { activeModifiers: [], spellCostDiscount: 0.2 })).toBe(18);
    expect(getSpellBloodCost(spell, { activeModifiers: ['rune_famine'], spellCostDiscount: 0.2 })).toBe(37);
  });

  it('SG-1: nunca fica negativo', () => {
    expect(getSpellBloodCost(nova, { activeModifiers: [], spellCostDiscount: 1.5 })).toBe(0);
  });
});
