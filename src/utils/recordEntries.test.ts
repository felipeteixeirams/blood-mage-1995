import { afterEach, describe, expect, it } from 'vitest';
import { buildRecordEntries } from './recordEntries';

const KEY = 'bloodmage_1995_highscores';
const record = (score: number, extra: { levelReached?: number; wave?: number; name?: string } = {}) => ({
  score,
  ...extra,
});

afterEach(() => localStorage.clear());

describe('buildRecordEntries', () => {
  it('RC-1 nomeia pela posição original, ordena por pontos e corta em 8', () => {
    const scores = [1, 9, 3, 8, 2, 7, 4, 6, 5].map((n) => record(n * 10, { levelReached: n }));
    const entries = buildRecordEntries(scores);
    expect(entries.map((e) => e.score)).toEqual([90, 80, 70, 60, 50, 40, 30, 20]);
    expect(entries[0]).toEqual({ name: 'BRUXO #2', score: 90, level: 9 });
  });

  it('RC-1 usa o nome quando existe e o nível cai para wave e depois 1', () => {
    expect(buildRecordEntries([record(3, { name: 'NYX', wave: 4 }), record(2), record(0)])).toEqual([
      { name: 'NYX', score: 3, level: 4 },
      { name: 'BRUXO #2', score: 2, level: 1 },
      { name: 'BRUXO #3', score: 0, level: 1 },
    ]);
  });

  it('RC-2 sem scores, mostra os do localStorage', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify([
        { id: 'a', date: '1995-10-31', score: 777, kills: 1, wave: 2, timeSurvived: '00:10', levelReached: 3 },
      ]),
    );
    expect(buildRecordEntries([])).toEqual([{ name: 'BRUXO #1', score: 777, level: 3 }]);
  });

  it('RC-2 sem nada salvo, mostra os recordes padrão', () => {
    expect(buildRecordEntries().map((e) => e.score)).toEqual([12500, 8400]);
  });

  it('RC-2 com a lista salva vazia, mostra a lista DEMO', () => {
    localStorage.setItem(KEY, '[]');
    const entries = buildRecordEntries([]);
    expect(entries).toHaveLength(8);
    expect(entries[0]).toEqual({ name: 'VORTHAK', score: 98450, level: 12 });
    expect(entries[7]).toEqual({ name: 'NYX', score: 21050, level: 4 });
  });
});
