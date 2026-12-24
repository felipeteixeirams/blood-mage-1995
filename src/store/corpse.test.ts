import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LootItem, PlayerStats, RelicItem } from '../types/game';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { useGameStore } from './gameStore';

const initialStats = structuredClone(useGameStore.getState().playerStats);
const store = () => useGameStore.getState();
const corpse = () => store().playerStats.droppedCorpse;

const loot = (id: string, type: 'weapon' | 'armor') => ({ id, type, name: id, stats: {} }) as unknown as LootItem;
const relic = (id: string) => ({ id, type: 'relic', name: id }) as unknown as RelicItem;
const relicIds = (relics: { id: string }[]) => relics.map((r) => r.id);

function wear(equipment: { weapon?: LootItem; armor?: LootItem; relics?: RelicItem[] }, bandages = 0) {
  useGameStore.setState((state) => ({
    equipment: { weapon: null, armor: null, relics: [], ...equipment },
    playerStats: { ...state.playerStats, curatives: { bandages, antidotes: 0, antibiotics: 1 } },
  }));
}

beforeEach(() => {
  useGameStore.setState({
    gameState: 'playing',
    gameOverStats: null,
    respawnRequested: false,
    equipment: { weapon: null, armor: null, relics: [] },
    playerStats: structuredClone(initialStats),
  });
});

describe('corpo do jogador no gameStore', () => {
  it('RN-6 a morte guarda zona, equipamento e curativos e esvazia o jogador', () => {
    wear({ weapon: loot('espada', 'weapon'), relics: [relic('r1')] }, 2);

    store().dropCorpse({ zone: 'fosso_chagas', x: 30, y: 40 });

    expect(corpse()).toMatchObject({
      hasDroppedCorpse: true,
      zone: 'fosso_chagas',
      x: 30,
      y: 40,
      equipment: { weapon: { id: 'espada' }, armor: null },
      curatives: { bandages: 2, antidotes: 0, antibiotics: 1 },
    });
    expect(store().equipment).toEqual({ weapon: null, armor: null, relics: [] });
    expect(store().playerStats.curatives).toEqual({ bandages: 0, antidotes: 0, antibiotics: 0 });
  });

  it('RN-6 RN-7 a segunda morte junta tudo num corpo, no local novo, com o mais recente na frente', () => {
    wear({ weapon: loot('velha', 'weapon'), armor: loot('couro', 'armor'), relics: [relic('a'), relic('b')] }, 2);
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });
    wear({ weapon: loot('nova', 'weapon'), relics: [relic('c'), relic('d')] }, 3);

    store().dropCorpse({ zone: 'catacumbas_martires', x: 9, y: 8 });

    expect(corpse()).toMatchObject({ hasDroppedCorpse: true, zone: 'catacumbas_martires', x: 9, y: 8 });
    expect(corpse().equipment.weapon?.id).toBe('nova');
    expect(corpse().equipment.armor?.id).toBe('couro');
    // Como em equipItem, a mais antiga fica no início: `a` é a que sobra.
    expect(relicIds(corpse().equipment.relics)).toEqual(['b', 'c', 'd']);
    expect(corpse().curatives).toEqual({ bandages: 5, antidotes: 0, antibiotics: 2 });
  });

  it('RN-6 um corpo já recolhido não volta a ser somado', () => {
    wear({ weapon: loot('espada', 'weapon') }, 2);
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });
    store().retrieveCorpseLoot();

    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });

    expect(corpse().curatives.bandages).toBe(2);
  });

  it('RN-7 RN-8 recuperar mantém o que está em uso, preenche o resto e soma curativos', () => {
    wear({ weapon: loot('velha', 'weapon'), armor: loot('couro', 'armor'), relics: [relic('a')] }, 2);
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });
    wear({ weapon: loot('nova', 'weapon'), relics: [relic('b')] }, 1);

    store().retrieveCorpseLoot();

    const { equipment, playerStats } = store();
    expect(equipment.weapon?.id).toBe('nova');
    expect(equipment.armor?.id).toBe('couro');
    expect(relicIds(equipment.relics)).toEqual(['a', 'b']);
    expect(playerStats.curatives).toEqual({ bandages: 3, antidotes: 0, antibiotics: 2 });
    expect(corpse().hasDroppedCorpse).toBe(false);
  });

  it('RN-8 recuperar um corpo vazio não apaga nada', () => {
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });
    wear({ weapon: loot('nova', 'weapon'), armor: loot('malha', 'armor'), relics: [relic('b')] });

    store().retrieveCorpseLoot();

    expect(store().equipment).toMatchObject({ weapon: { id: 'nova' }, armor: { id: 'malha' }, relics: [{ id: 'b' }] });
  });

  it('RN-6 a sincronização dos atributos do Player não apaga o corpo pendente', () => {
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });

    store().setPlayerStats(structuredClone(initialStats));

    expect(corpse().hasDroppedCorpse).toBe(true);
  });

  it.each(['resetDeathState', 'menu'])('RN-3 %s fecha a morte anterior e descarta o corpo', (path) => {
    store().dropCorpse({ zone: 'fosso_chagas', x: 1, y: 1 });
    useGameStore.setState({ gameOverStats: {} as PlayerStats, respawnRequested: true, gameState: 'dead' });

    if (path === 'menu') store().setGameState('menu');
    else store().resetDeathState();

    expect(store()).toMatchObject({ gameOverStats: null, respawnRequested: false });
    expect(corpse().hasDroppedCorpse).toBe(false);
  });
});
