import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LootItem, RelicItem } from '../types/game';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from './gameStore';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const store = () => useGameStore.getState();
const loot = (id: string, type: 'weapon' | 'armor') => ({ id, type, name: id, stats: {} }) as unknown as LootItem;
const relicIds = () => store().equipment.relics.map((r) => r.id);

/** Deixa a store como uma partida anterior a deixaria. */
beforeEach(() => {
  localStorage.clear();
  useGameStore.setState({
    equipment: { weapon: null, armor: null, relics: [] },
    playerStats: {
      ...structuredClone(initialStats),
      level: 7,
      kills: 42,
      floorDepth: 4,
      score: 900,
      knockoutCount: 2,
      isDefinitivelyDead: true,
      statusConditions: { bleeding: true, poison: true, infection: true },
      curatives: { bandages: 0, antidotes: 5, antibiotics: 3 },
    },
  });
  store().equipItem(loot('espada', 'weapon'));
  store().equipItem(loot('couraca', 'armor'));
  store().equipRelicById('selo_hemorragico');
  store().equipRelicById('calice_amaldicoado');
});

describe('startRun: partida nova começa limpa', () => {
  it('PN-1 zera os status negativos', () => {
    store().startRun();
    expect(store().playerStats.statusConditions).toEqual({ bleeding: false, poison: false, infection: false });
  });

  it('PN-2 repõe os curativos iniciais', () => {
    store().startRun();
    expect(store().playerStats.curatives).toEqual({ bandages: 1, antidotes: 1, antibiotics: 0 });
  });

  it('PN-3 remove arma, armadura e corpo pendente', () => {
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 2 });
    store().equipItem(loot('adaga', 'weapon'));
    store().equipItem(loot('manto', 'armor'));
    store().startRun();
    expect(store().equipment.weapon).toBeNull();
    expect(store().equipment.armor).toBeNull();
    expect(store().playerStats.droppedCorpse).toEqual(initialStats.droppedCorpse);
  });

  it('PN-4 mantém as relíquias salvas', () => {
    store().startRun();
    expect(relicIds()).toEqual(['selo_hemorragico', 'calice_amaldicoado']);
  });

  it('PN-4 traz de volta do armazenamento as relíquias que ficaram no corpo', () => {
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 2 });
    expect(relicIds()).toEqual([]);
    store().startRun();
    expect(relicIds()).toEqual(['selo_hemorragico', 'calice_amaldicoado']);
  });

  it('escopo: os demais campos de playerStats voltam ao valor inicial', () => {
    store().startRun();
    expect(store().playerStats).toEqual(initialStats);
  });

  it('escopo: alterar os dados de uma partida não contamina a seguinte', () => {
    store().startRun();
    const { curatives, statusConditions } = store().playerStats;
    curatives.bandages = 9;
    statusConditions.poison = true;
    store().startRun();
    expect(store().playerStats).toEqual(initialStats);
  });

  it('fora de escopo: cristais, talentos e prestígio não mudam', () => {
    useGameStore.setState({ bloodCrystals: 77, talentLevels: { t: 2 } });
    const { prestige, achievements, codexState } = store();
    store().startRun();
    expect(store()).toMatchObject({ bloodCrystals: 77, talentLevels: { t: 2 } });
    expect(store().prestige).toBe(prestige);
    expect(store().achievements).toBe(achievements);
    expect(store().codexState).toBe(codexState);
  });
});
