/** UI-02: Ajustes em React (SO-1, SO-2, SO-4 a SO-6, AJ-1 a AJ-3 e AJ-6 a AJ-8) com a store real. */
import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enUS, languages, ptBR } from '../i18n';
import { useGameStore } from '../store/gameStore';
import type { GameSettings } from '../types/game';
import { defaultSettings, loadSettings } from '../utils/localStorage';
import { soundEngine } from '../utils/soundEngine';
import { SettingsPanel } from './SettingsPanel';

const onUpdateSettings = vi.fn((next: GameSettings) => useGameStore.getState().updateSettings(next));
const onClose = vi.fn();

const Harness = () => {
  const settings = useGameStore((s) => s.settings);
  return <SettingsPanel settings={settings} onUpdateSettings={onUpdateSettings} onClose={onClose} />;
};

let container: HTMLElement;
let root: Root;
let pad: { connected: boolean; axes: number[]; buttons: { pressed: boolean }[] };
let frames: Map<number, FrameRequestCallback>;

const s = ptBR.settings;
const text = () => container.textContent ?? '';
const nameOf = (el: Element) =>
  el
    .getAttribute('aria-labelledby')
    ?.split(' ')
    .map((id) => document.getElementById(id)?.textContent)
    .join(' ') ?? el.textContent;
const all = (selector: string) => [...container.querySelectorAll<HTMLElement>(selector)];
const find = (selector: string, name: string) => {
  const found = all(selector).filter((el) => nameOf(el)?.startsWith(name));
  if (found.length !== 1) throw new Error(`${selector} "${name}": ${found.length} elementos`);
  return found[0];
};
const slider = (name: string) => find('input[type="range"]', name) as HTMLInputElement;
const button = (name: string) => find('button', name);
const click = (el: HTMLElement) => act(async () => el.click());
// O jsdom não tem PointerEvent: o `pointerId` é posto no evento comum.
const fire = (el: Element, type: string, pointerId = 1) =>
  act(async () => el.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerId })));
async function drag(el: HTMLInputElement, value: number) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, String(value));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const mount = (settings: Partial<GameSettings> = {}) =>
  act(async () => {
    useGameStore.setState({ settings: { ...defaultSettings, ...settings } });
    root.render(<Harness />);
  });
const stored = () => useGameStore.getState().settings;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  vi.clearAllMocks();
  // O hook de gamepad ignora elementos sem layout, e o jsdom não tem layout.
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  HTMLElement.prototype.scrollIntoView = () => {};
  pad = { connected: true, axes: [0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  frames = new Map();
  let nextId = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++nextId, callback);
    return nextId;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'getGamepads');
});

describe('RESTAURAR', () => {
  const preserved = {
    language: 'en-US',
    hudLayout: { dash: { x: 1, y: 2, size: 'small' } },
    activePaletteId: 'shadow',
  } as const;

  it('SO-1 e SO-2 grava os padrões na store e no localStorage, preserva três campos e não fecha', async () => {
    await mount({ ...preserved, sfxVolume: 0.1, floatingStick: false, joystickCurve: 3, minimapVisible: false });

    await click(button(enUS.settings.resetDefaults));

    const expected = { ...defaultSettings, ...preserved };
    expect(onUpdateSettings).toHaveBeenCalledExactlyOnceWith(expected);
    expect(stored()).toEqual(expected);
    expect(loadSettings()).toEqual(expected);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('mostra o aviso por 2,5 s', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await mount();
    const status = () => container.querySelector('[role="status"]')?.textContent;
    expect(status()).toBeFalsy();

    await click(button(s.resetDefaults));
    await act(async () => vi.advanceTimersByTime(2_400));
    expect(status()).toBe('PADRÕES RESTAURADOS');
    await act(async () => vi.advanceTimersByTime(200));
    expect(status()).toBeFalsy();
  });
});

describe('sliders', () => {
  it('SO-4 arrastar não grava; só muda o volume ao vivo e o percentual', async () => {
    await mount();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const setVolumes = vi.spyOn(soundEngine, 'setVolumes');

    await fire(slider(s.sfxVolume), 'pointerdown');
    await drag(slider(s.sfxVolume), 0.5);
    await drag(slider(s.sfxVolume), 0.25);

    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(setVolumes).toHaveBeenLastCalledWith(0.25, defaultSettings.bgmVolume);
    expect(slider(s.sfxVolume).value).toBe('0.25');
    expect(text()).toContain('25%');
  });

  for (const event of ['pointerup', 'keyup']) {
    it(`AJ-1 ${event} grava o valor uma vez`, async () => {
      await mount();
      await fire(slider(s.bgmVolume), 'pointerdown');
      await drag(slider(s.bgmVolume), 0.6);

      await fire(slider(s.bgmVolume), event);
      await fire(slider(s.bgmVolume), event);

      expect(onUpdateSettings).toHaveBeenCalledExactlyOnceWith({ ...defaultSettings, bgmVolume: 0.6 });
      expect(loadSettings().bgmVolume).toBe(0.6);
    });
  }

  it('AJ-1 soltar o ponteiro fora do slider também grava', async () => {
    await mount();
    await fire(slider(s.bgmVolume), 'pointerdown');
    await drag(slider(s.bgmVolume), 0.6);

    await fire(document.body, 'pointerup');

    expect(loadSettings().bgmVolume).toBe(0.6);
  });

  it('AJ-9 pointercancel restaura o valor anterior, também no volume, e não grava', async () => {
    await mount();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const setVolumes = vi.spyOn(soundEngine, 'setVolumes');
    await fire(slider(s.sfxVolume), 'pointerdown');
    await drag(slider(s.sfxVolume), 0.25);

    await fire(slider(s.sfxVolume), 'pointercancel');

    expect(slider(s.sfxVolume).value).toBe(String(defaultSettings.sfxVolume));
    expect(setVolumes).toHaveBeenLastCalledWith(defaultSettings.sfxVolume, defaultSettings.bgmVolume);
    await act(async () => root.render(null));
    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('R-2 voltar ao valor original não deixa volume provisório depois de RESTAURAR', async () => {
    await mount({ sfxVolume: 0.2 });
    const setVolumes = vi.spyOn(soundEngine, 'setVolumes');
    await fire(slider(s.sfxVolume), 'pointerdown');
    await drag(slider(s.sfxVolume), 0.6);
    await drag(slider(s.sfxVolume), 0.2);
    await fire(slider(s.sfxVolume), 'pointerup');
    expect(onUpdateSettings).not.toHaveBeenCalled();

    await click(button(s.resetDefaults));
    await drag(slider(s.bgmVolume), 0.5);

    expect(setVolumes).toHaveBeenLastCalledWith(defaultSettings.sfxVolume, 0.5);
  });

  it('R-3 outro ponteiro não encerra o arrasto', async () => {
    await mount();
    await fire(slider(s.bgmVolume), 'pointerdown', 1);
    await drag(slider(s.bgmVolume), 0.6);

    await fire(document.body, 'pointerup', 2);
    await fire(document.body, 'pointercancel', 2);
    expect(onUpdateSettings).not.toHaveBeenCalled();
    expect(slider(s.bgmVolume).value).toBe('0.6');

    await fire(document.body, 'pointerup', 1);
    expect(loadSettings().bgmVolume).toBe(0.6);
  });

  it('AJ-1 fechar no meio do arrasto grava; sem mudança, não grava', async () => {
    await mount();
    await fire(slider(s.sfxVolume), 'pointerdown');
    await fire(slider(s.sfxVolume), 'pointerup');
    await act(async () => root.render(null));
    expect(onUpdateSettings).not.toHaveBeenCalled();

    await mount();
    await drag(slider(s.sfxVolume), 0.4);
    await drag(slider(s.bgmVolume), 0.5);
    await act(async () => root.render(null));
    expect(stored()).toEqual({ ...defaultSettings, sfxVolume: 0.4, bgmVolume: 0.5 });
  });

  it('o percentual usa a faixa do campo', async () => {
    await mount({ touchSensitivity: 1.25, virtualControlsOpacity: 0.2 });
    expect(slider(s.touchSensitivity).getAttribute('aria-valuetext')).toBe('50%');
    expect(slider(s.virtualControlsOpacity).getAttribute('aria-valuetext')).toBe('0%');
  });
});

const SLIDERS: [keyof GameSettings, string, number, number][] = [
  ['sfxVolume', s.sfxVolume, 0, 1],
  ['bgmVolume', s.bgmVolume, 0, 1],
  ['touchSensitivity', s.touchSensitivity, 0.5, 2],
  ['virtualControlsOpacity', s.virtualControlsOpacity, 0.2, 1],
];
const SWITCHES: [keyof GameSettings, string][] = [
  ['tinnitusEnabled', s.tinnitus],
  ['floatingStick', s.floatingStick],
  ['leftHandedMode', s.leftHandedMode],
  ['crtFilter', s.crtFilter],
  ['fearDistortionEnabled', s.fearDistortion],
  ['postProcessingEnabled', s.postProcessing],
  ['lowPerformanceParticles', s.lowPerformanceParticles],
  ['minimapVisible', 'Mostrar Minimapa'],
];
const SELECTORS: [keyof GameSettings, string, readonly string[]][] = [
  ['controlsMode', s.controlsMode, ['auto', 'touch', 'keyboard']],
  ['virtualStickScale', s.virtualStickScale, ['small', 'medium', 'large']],
  ['contentIntensity', s.contentIntensity, ['full', 'reduced']],
];

describe('SO-5 cada opção da tabela muda e grava', () => {
  for (const [key, label, min, max] of SLIDERS) {
    it(`slider ${key}`, async () => {
      await mount();
      const input = slider(label);
      expect([input.min, input.max, input.step]).toEqual([String(min), String(max), '0.01']);
      await fire(input, 'pointerdown');
      await drag(input, 0.75);
      await fire(input, 'pointerup');
      expect(stored()[key]).toBe(0.75);
      expect(loadSettings()[key]).toBe(0.75);
    });
  }

  for (const [key, label] of SWITCHES) {
    it(`chave ${key}`, async () => {
      await mount();
      const initial = defaultSettings[key];
      const control = find('[role="switch"]', label);
      expect(control.getAttribute('aria-checked')).toBe(String(initial));
      expect(control.textContent).toContain(initial ? ptBR.common.on : ptBR.common.off);
      await click(control);
      expect(loadSettings()[key]).toBe(!initial);
      expect(control.getAttribute('aria-checked')).toBe(String(!initial));
      await click(control);
      expect(loadSettings()[key]).toBe(initial);
    });
  }

  for (const [key, label, values] of SELECTORS) {
    it(`seletor ${key} avança e volta ao início`, async () => {
      await mount({ [key]: values[0] });
      for (const next of [...values.slice(1), values[0]]) {
        await click(button(label));
        expect(loadSettings()[key]).toBe(next);
      }
    });
  }
});

it('SO-6 campo opcional ausente mostra o padrão', async () => {
  const optional = ['language', 'virtualStickScale', 'leftHandedMode', 'floatingStick', 'fearDistortionEnabled',
    'tinnitusEnabled', 'lowPerformanceParticles', 'postProcessingEnabled', 'contentIntensity'] as const;
  await mount();
  const complete = container.innerHTML;
  await mount(Object.fromEntries(optional.map((key) => [key, undefined])));
  expect(container.innerHTML).toBe(complete);
  expect(find('[role="switch"]', s.floatingStick).getAttribute('aria-checked')).toBe('true');
});

it('AJ-2 agrupa em Áudio, Controles e Imagem, na ordem da tabela, uma opção por linha de 48 px', async () => {
  await mount();
  const groups = all('section').map((section) => [
    nameOf(section),
    [...section.querySelectorAll('label')].map((label) => label.textContent),
  ]);
  expect(groups).toEqual([
    ['Áudio', [s.sound, s.sfxVolume, s.bgmVolume, s.tinnitus]],
    ['Controles', [s.controlsMode, s.touchSensitivity, s.virtualControlsOpacity, s.virtualStickScale, s.floatingStick, s.leftHandedMode]],
    ['Imagem', [s.language, s.contentIntensity, s.crtFilter, s.fearDistortion, s.postProcessing, s.lowPerformanceParticles, 'Mostrar Minimapa']],
  ]);
  const rows = all('section label').map((label) => label.parentElement!);
  expect(new Set(rows).size).toBe(17);
  for (const row of rows) {
    expect(row.className).toContain('min-h-[48px]');
    expect(row.querySelectorAll('input, button')).toHaveLength(1);
  }
});

it('AJ-3 só opções booleanas têm chave liga/desliga', async () => {
  await mount();
  expect(all('[role="switch"]').map(nameOf)).toEqual([s.sound, ...SWITCHES.map(([, label]) => label)]);
});

it('AJ-6 trocar o idioma atualiza todos os textos', async () => {
  await mount();
  for (const language of [...languages.slice(1), languages[0]]) {
    await click(button(stored().language === 'en-US' ? enUS.settings.language : s.language));
    expect(stored().language).toBe(language);
  }
  await click(button(s.language));

  const e = enUS.settings;
  for (const expected of [e.title, e.audio, e.controls, 'Image', 'APPLY', 'EXIT', e.resetDefaults, enUS.common.back,
    enUS.common.on, enUS.common.off, e.controlsModeAuto, e.virtualStickScaleMedium, e.contentIntensityFull, 'Show Minimap',
    ...[e.sfxVolume, e.bgmVolume, e.tinnitus, e.controlsMode, e.touchSensitivity, e.virtualControlsOpacity,
      e.virtualStickScale, e.floatingStick, e.leftHandedMode, e.language, e.contentIntensity, e.crtFilter,
      e.fearDistortion, e.postProcessing, e.lowPerformanceParticles]]) {
    expect(text()).toContain(expected);
  }
  // Nenhum texto em português sobra, fora os iguais nos dois idiomas.
  const english = new Set<string>([...Object.values(enUS.settings), ...Object.values(enUS.common)]);
  const leaves = all('*').filter((el) => el.childElementCount === 0).map((el) => el.textContent ?? '');
  const portuguese = [...Object.values(ptBR.settings), ...Object.values(ptBR.common)].filter((v) => !english.has(v));
  expect(leaves.filter((leaf) => portuguese.includes(leaf))).toEqual([]);
});

describe('AJ-7 fechar', () => {
  for (const name of [ptBR.common.back, 'SAIR']) {
    it(`${name} fecha sem gravar`, async () => {
      await mount();
      await click(button(name));
      expect(onClose).toHaveBeenCalledOnce();
      expect(onUpdateSettings).not.toHaveBeenCalled();
    });
  }

  it('APLICAR grava e depois fecha', async () => {
    await mount();
    await fire(slider(s.sfxVolume), 'pointerdown');
    await drag(slider(s.sfxVolume), 0.4);
    await fire(slider(s.sfxVolume), 'pointerup');
    onUpdateSettings.mockClear();
    await click(button('APLICAR'));
    expect(onUpdateSettings).toHaveBeenCalledExactlyOnceWith({ ...defaultSettings, sfxVolume: 0.4 });
    expect(onUpdateSettings.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
  });

  it('B fecha', async () => {
    await mount();
    const frame = () =>
      act(async () => {
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((callback) => callback(0));
      });
    await frame();
    expect(onClose).not.toHaveBeenCalled();
    pad.buttons[1].pressed = true;
    await frame();
    expect(onClose).toHaveBeenCalledOnce();
  });
});

it('setas e espaço não chegam aos atalhos do Phaser na window; as outras teclas chegam', async () => {
  await mount();
  const onKey = vi.fn();
  window.addEventListener('keydown', onKey);
  const press = (key: string) =>
    act(async () => slider(s.sfxVolume).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
  await press('ArrowRight');
  await press(' ');
  expect(onKey).not.toHaveBeenCalled();
  await press('m');
  expect(onKey).toHaveBeenCalledOnce();
  window.removeEventListener('keydown', onKey);
});

describe('UI-14 áudio que saiu do menu', () => {
  beforeEach(() => useGameStore.setState({ isMuted: false, isSoundTestOpen: false }));

  it('MD-6 a chave Som liga e desliga o áudio', async () => {
    const toggle = vi.spyOn(soundEngine, 'toggleMute').mockReturnValueOnce(true).mockReturnValueOnce(false);
    await mount();
    const sound = () => find('button[role="switch"]', s.sound);
    expect(sound().getAttribute('aria-checked')).toBe('true');

    await click(sound());
    expect(useGameStore.getState().isMuted).toBe(true);
    expect(sound().getAttribute('aria-checked')).toBe('false');
    await click(sound());
    expect(useGameStore.getState().isMuted).toBe(false);
    expect(toggle).toHaveBeenCalledTimes(2);
    expect(onUpdateSettings).not.toHaveBeenCalled();
  });

  it('MD-6 o botão Teste de Áudio abre a janela e não fecha os Ajustes', async () => {
    await mount();
    await click(button(s.soundTest));
    expect(useGameStore.getState().isSoundTestOpen).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});

it('AJ-8 a SettingsScene não tem texto nem input', () => {
  const source = readFileSync('src/game/scenes/SettingsScene.ts', 'utf8');
  expect(source).not.toMatch(/\.text\(|setInteractive|\binput\b|savedState/);
});
