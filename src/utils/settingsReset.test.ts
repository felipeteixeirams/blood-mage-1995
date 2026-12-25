/** UI-02: RESTAURAR dos Ajustes (SO-1 e SO-2). */
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameSettings } from '../types/game';
import { defaultSettings, loadSettings, saveSettings } from './localStorage';
import { buildResetSettings } from './settingsReset';

const preserved = {
  language: 'en-US',
  hudLayout: { dash: { x: 10, y: 20, size: 'large' } },
  activePaletteId: 'golden',
} as const;

const changed: GameSettings = {
  ...defaultSettings,
  ...preserved,
  sfxVolume: 0.1,
  bgmVolume: 0.9,
  virtualControlsOpacity: 0.3,
  joystickDeadzone: 0.4,
  joystickCurve: 3,
  controlsMode: 'keyboard',
  floatingStick: false,
  screenShakeEnabled: false,
  contentIntensity: 'reduced',
};

describe('buildResetSettings', () => {
  beforeEach(() => localStorage.clear());

  it('SO-1 devolve todos os padrões e preserva idioma, layout do HUD e paleta', () => {
    expect(buildResetSettings(changed)).toEqual({ ...defaultSettings, ...preserved });
  });

  it('SO-2 o que é gravado volta igual do localStorage', () => {
    const reset = buildResetSettings(changed);
    saveSettings(reset);
    expect(loadSettings()).toEqual(reset);
  });
});
