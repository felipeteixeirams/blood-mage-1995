import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LootItem } from '../types/game';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { LootSystem } from '../game/systems/LootSystem';
import { useGameStore } from './gameStore';

const RELIC_IDS_KEY = 'bloodmage_1995_equipped_relic_ids';
const CATALOG = ['selo_hemorragico', 'olho_de_carmim', 'anel_do_pacto_sanguineo'];
const SPOT = { zone: 'fosso_chagas' as const, x: 1, y: 2 };

const store = () => useGameStore.getState();
const relicIds = () => store().equipment.relics.map((r) => r.id);
const temporaryId = () => store().equipment.temporaryRelic?.id;
const savedIds = (): unknown => JSON.parse(localStorage.getItem(RELIC_IDS_KEY) ?? 'null');
const lootRelic = (id: string, stats: LootItem['stats'] = {}): LootItem => ({
  id: `loot_${id}`, name: id, type: 'relic', rarity: 'rare', stats,
});

beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({ equipment: { weapon: null, armor: null, relics: [] } });
  store().resetDeathState();
  CATALOG.forEach((id) => store().equipRelicById(id));
});

describe('relíquia de loot temporária', () => {
  it('RL-1 a relíquia gerada pelo LootSystem vai para o espaço temporário', () => {
    // 0.99: raridade lendária e tipo relíquia.
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const item = LootSystem.generateLoot(1);
    random.mockRestore();
    expect(item.type).toBe('relic');
    store().equipItem(item);
    expect(store().equipment.temporaryRelic).toEqual(item);
  });

  it('RL-1 usa o espaço temporário mesmo com vaga entre os 3, e o novo achado substitui o anterior', () => {
    store().unequipRelicById('olho_de_carmim');
    store().equipItem(lootRelic('a'));
    store().equipItem(lootRelic('b'));
    expect(temporaryId()).toBe('loot_b');
    expect(relicIds()).toEqual(['selo_hemorragico', 'anel_do_pacto_sanguineo']);
  });

  it('RL-2 pegar loot não altera as relíquias do catálogo', () => {
    store().equipItem(lootRelic('a'));
    expect(relicIds()).toEqual(CATALOG);
  });

  it('RL-3 grava só o catálogo ao pegar loot, mexer no catálogo e recuperar o corpo', () => {
    store().equipItem(lootRelic('a'));
    expect(savedIds()).toEqual(CATALOG);
    store().equipRelicById('calice_amaldicoado');
    const expected = [...CATALOG.slice(1), 'calice_amaldicoado'];
    expect(savedIds()).toEqual(expected);
    store().dropCorpse(SPOT);
    store().retrieveCorpseLoot();
    expect(savedIds()).toEqual(expected);
    expect(Object.values({ ...localStorage }).join()).not.toContain('loot_');
  });

  it('RL-4 partida nova esvazia o espaço temporário e mantém o catálogo', () => {
    store().equipItem(lootRelic('a'));
    store().startRun();
    expect(store().equipment.temporaryRelic).toBeUndefined();
    expect(relicIds()).toEqual(CATALOG);
  });

  it('RL-5 a morte leva a relíquia temporária e o corpo a devolve', () => {
    store().equipItem(lootRelic('a'));
    store().dropCorpse(SPOT);
    expect(store().equipment.temporaryRelic).toBeUndefined();
    store().retrieveCorpseLoot();
    expect(temporaryId()).toBe('loot_a');
  });

  it('RL-5 no conflito ao recuperar fica a que o jogador achou depois', () => {
    store().equipItem(lootRelic('velha'));
    store().dropCorpse(SPOT);
    store().equipItem(lootRelic('nova'));
    store().retrieveCorpseLoot();
    expect(temporaryId()).toBe('loot_nova');
  });

  it('RL-5 a segunda morte guarda no corpo a mais recente', () => {
    store().equipItem(lootRelic('velha'));
    store().dropCorpse(SPOT);
    store().equipItem(lootRelic('nova'));
    store().dropCorpse(SPOT);
    store().retrieveCorpseLoot();
    expect(temporaryId()).toBe('loot_nova');
  });

  it('escopo: a redução de recarga soma à do catálogo, sem acumular na troca, e sai ao remover', () => {
    store().equipRelicById('coracao_abissal'); // +0.15
    const base = store().getRelicModifiers().cooldownReductionBonus!;
    store().equipItem(lootRelic('a', { cooldownReductionBonus: 0.05 }));
    store().equipItem(lootRelic('b', { cooldownReductionBonus: 0.08 }));
    expect(store().getRelicModifiers().cooldownReductionBonus).toBeCloseTo(base + 0.08);
    store().unequipTemporaryRelic();
    expect(store().getRelicModifiers().cooldownReductionBonus).toBeCloseTo(base);
  });
});
