import type { HighScoreRecord } from '../types/game';
import { loadHighScores } from './localStorage';

export type RecordEntry = { name: string; score: number; level: number };

type ScoreSource = Partial<Pick<HighScoreRecord, 'score' | 'levelReached' | 'wave'>> & {
  name?: string;
};

const DEMO: RecordEntry[] = [
  { name: 'VORTHAK', score: 98450, level: 12 },
  { name: 'MORWENNA', score: 87120, level: 11 },
  { name: 'GRIMHOLD', score: 74300, level: 10 },
  { name: 'SELVARA', score: 61980, level: 8 },
  { name: 'DRAKKEN', score: 53040, level: 7 },
  { name: 'ISOLDE', score: 41220, level: 6 },
  { name: 'KHARN', score: 32770, level: 5 },
  { name: 'NYX', score: 21050, level: 4 },
];

/** Linhas do Salão dos Recordes: os scores recebidos, senão os salvos, senão a lista DEMO. */
export function buildRecordEntries(scores?: readonly ScoreSource[]): RecordEntry[] {
  const source: readonly ScoreSource[] = scores && scores.length > 0 ? scores : loadHighScores();
  if (source.length === 0) return DEMO;
  return source
    .map((item, idx) => ({
      name: item.name || `BRUXO #${idx + 1}`,
      score: item.score || 0,
      level: item.levelReached || item.wave || 1,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}
