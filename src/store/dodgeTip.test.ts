import { describe, it, expect, afterEach } from 'vitest';
import { getDodgeTip, useGameStore } from './gameStore';

const initial = useGameStore.getState();
const setTouchPoints = (value: number) =>
  Object.defineProperty(navigator, 'maxTouchPoints', { value, configurable: true });

describe('dica de esquiva conforme o dispositivo', () => {
  afterEach(() => {
    setTouchPoints(0);
    useGameStore.setState({ settings: initial.settings, gamepadConnected: false });
  });

  it('ET-1 no toque cita o botão, sem [DASH] nem duplo-toque', () => {
    setTouchPoints(5);

    expect(getDodgeTip()).toMatch(/^ESQUIVE! .*botão ESQUIVA/);
    expect(getDodgeTip()).not.toMatch(/duplo|\[DASH\]/);
  });

  it('ET-1 no teclado cita SHIFT e no gamepad o botão A', () => {
    useGameStore.setState({ settings: { ...initial.settings, controlsMode: 'keyboard' } });
    expect(getDodgeTip()).toContain('[SHIFT]');

    useGameStore.setState({ gamepadConnected: true });
    expect(getDodgeTip()).toContain('botão A');
  });
});
