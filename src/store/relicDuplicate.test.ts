import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RelicItem } from '../types/game';
import { useGameStore } from './gameStore';

const RELIC_IDS_KEY = 'bloodmage_1995_equipped_relic_ids';

const relic = (id: string, name = id): RelicItem => ({
  id, name, type: 'relic', rarity: 'epic', description: '', effect: {},
});
const store = () => useGameStore.getState();
const equippedIds = () => store().equipment.relics.map((r) => r.id);
const savedIds = (): unknown => JSON.parse(localStorage.getItem(RELIC_IDS_KEY) ?? 'null');
const wear = (...relics: RelicItem[]) =>
  useGameStore.setState({ equipment: { weapon: null, armor: null, relics } });

beforeEach(() => {
  localStorage.clear();
  wear();
  store().setDroppedCorpse({ ...store().playerStats.droppedCorpse, hasDroppedCorpse: false });
});

describe('relíquia duplicada', () => {
  it('RD-1: equipar de novo mantém só a ocorrência mais recente, no fim da ordem', () => {
    wear(relic('a', 'antiga'), relic('b'));
    store().equipItem(relic('a', 'nova'));
    expect(equippedIds()).toEqual(['b', 'a']);
    expect(store().equipment.relics[1].name).toBe('nova');
    expect(savedIds()).toEqual(['b', 'a']);
  });

  it('RD-1: com os 3 espaços cheios, repetir uma relíquia não expulsa outra', () => {
    wear(relic('a'), relic('b'), relic('c'));
    store().equipItem(relic('b'));
    expect(equippedIds()).toEqual(['a', 'c', 'b']);
  });

  it('RD-1: relíquia diferente com os 3 espaços cheios ainda expulsa a mais antiga', () => {
    wear(relic('a'), relic('b'), relic('c'));
    store().equipItem(relic('d'));
    expect(equippedIds()).toEqual(['b', 'c', 'd']);
  });

  it('RD-1: equipar de novo pelo catálogo não duplica', () => {
    store().equipRelicById('selo_hemorragico');
    store().equipRelicById('selo_hemorragico');
    expect(equippedIds()).toEqual(['selo_hemorragico']);
  });

  it('RD-2: recuperar o corpo junta a relíquia repetida antes de aplicar o limite de 3', () => {
    wear(relic('x'), relic('a', 'do corpo'), relic('b'));
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 2 });
    wear(relic('a', 'do jogador'));
    store().retrieveCorpseLoot();
    expect(equippedIds()).toEqual(['x', 'b', 'a']);
    expect(store().equipment.relics[2].name).toBe('do jogador');
    expect(savedIds()).toEqual(['x', 'b', 'a']);
  });

  it('RD-2: cair de novo com a mesma relíquia do corpo pendente guarda uma só', () => {
    wear(relic('a'), relic('b'));
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 2 });
    wear(relic('a'));
    store().dropCorpse({ zone: 'fosso_chagas', x: 3, y: 4 });
    expect(store().playerStats.droppedCorpse.equipment.relics.map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('RD-3: ids salvos com repetição carregam cada relíquia uma vez', async () => {
    localStorage.setItem(
      RELIC_IDS_KEY,
      JSON.stringify(['selo_hemorragico', 'calice_amaldicoado', 'selo_hemorragico']),
    );
    vi.resetModules();
    const { useGameStore: reloaded } = await import('./gameStore');
    expect(reloaded.getState().equipment.relics.map((r) => r.id)).toEqual(['calice_amaldicoado', 'selo_hemorragico']);
  });
});
