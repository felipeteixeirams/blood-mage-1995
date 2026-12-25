import type { GameSettings } from '../types/game';
import { defaultSettings } from './localStorage';

/** Padrões de fábrica, preservando idioma, layout do HUD e paleta do jogador. */
export function buildResetSettings(current: GameSettings): GameSettings {
  return {
    ...defaultSettings,
    language: current.language,
    hudLayout: current.hudLayout,
    activePaletteId: current.activePaletteId,
  };
}
