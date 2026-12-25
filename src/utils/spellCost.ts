import type { SpellConfig } from '../types/game';

interface SpellCostModifiers {
  /** Modificadores de run ativos (`activeModifiers`); `rune_famine` dobra o custo. */
  activeModifiers: readonly string[];
  /** Desconto somado das relíquias, de 0 a 1 (`getRelicModifiers`). */
  spellCostDiscount?: number;
}

/** Custo em HP de uma magia: o que o Player cobra e o que o botão mostra. */
export function getSpellBloodCost(
  spell: SpellConfig,
  { activeModifiers, spellCostDiscount = 0 }: SpellCostModifiers,
): number {
  const base = spell.bloodCost || spell.manaCost;
  const multiplier = activeModifiers.includes('rune_famine') ? 2 : 1;
  return Math.max(0, Math.round(base * multiplier * (1 - spellCostDiscount)));
}
