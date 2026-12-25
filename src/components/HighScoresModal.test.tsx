/** UI-10: textos e VOLTAR dos Recordes em React; a cena só desenha a arte. */
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));
vi.mock('phaser', () => ({
  default: {
    AUTO: 0,
    Scale: { FIT: 1, CENTER_BOTH: 1 },
    Game: class {
      destroy() {}
    },
  },
}));
vi.mock('../game/scenes/RecordsScene', () => ({ RecordsScene: class {}, BASE_W: 960, BASE_H: 540 }));

import { buildRecordEntries } from '../utils/recordEntries';
import { HighScoresModal } from './HighScoresModal';

const SCORES = [500, 1234567, 900, 100].map((score, i) => ({
  id: `h${i}`,
  date: '1995-10-31',
  score,
  kills: 1,
  wave: 1,
  timeSurvived: '00:10',
  levelReached: i + 2,
}));

let root: Root;
let container: HTMLDivElement;
let frames: FrameRequestCallback[];
let pad: { connected: boolean; axes: number[]; buttons: { pressed: boolean }[] };
const onClose = vi.fn();

const frame = () =>
  act(async () => {
    const pending = frames;
    frames = [];
    pending.forEach((callback) => callback(performance.now()));
  });
const back = () =>
  [...container.querySelectorAll('button')].find((el) => el.textContent?.trim() === 'VOLTAR')!;
const rows = () =>
  [...container.querySelectorAll('tbody tr')].map((tr) =>
    [...tr.querySelectorAll('td')].map((td) => td.textContent),
  );

beforeEach(async () => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  // jsdom não calcula layout; o hook de gamepad exige offsetParent.
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  Element.prototype.scrollIntoView = () => undefined;
  onClose.mockReset();
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(<HighScoresModal scores={SCORES} onClose={onClose} />));
  await act(async () => void vi.advanceTimersByTime(60));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('HighScoresModal', () => {
  it('RC-1 lista as entradas de buildRecordEntries na tabela', () => {
    expect(container.querySelector('h2')?.textContent).toBe('SALÃO DOS RECORDES');
    expect([...container.querySelectorAll('th')].map((th) => th.textContent)).toEqual([
      '#',
      'BRUXO',
      'NÍVEL',
      'PONTOS',
    ]);
    expect(rows()).toEqual(
      buildRecordEntries(SCORES).map((e, i) => [
        `${i + 1}`,
        e.name,
        `${e.level}`,
        e.score.toLocaleString('pt-BR'),
      ]),
    );
    expect(rows()[0]).toEqual(['1', 'BRUXO #2', '3', '1.234.567']);
  });

  it('RC-1 destaca só os três primeiros', () => {
    const top = [...container.querySelectorAll('tbody tr')].map((tr) => tr.hasAttribute('data-top'));
    expect(top).toEqual([true, true, true, false]);
  });

  it('RC-3 VOLTAR fecha', async () => {
    await act(async () => back().click());
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('RC-3 B do gamepad fecha', async () => {
    await frame();
    pad.buttons[1].pressed = true;
    await frame();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('RC-3 A no VOLTAR focado fecha e Start não', async () => {
    expect(document.activeElement).toBe(back());
    await frame();
    pad.buttons[9].pressed = true;
    await frame();
    expect(onClose).not.toHaveBeenCalled();
    pad.buttons[0].pressed = true;
    await frame();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('RC-5 a RecordsScene não desenha texto nem área interativa', () => {
    const source = readFileSync('src/game/scenes/RecordsScene.ts', 'utf8');
    expect(source).not.toMatch(/add\s*\.text|setInteractive|registry/);
  });
});
