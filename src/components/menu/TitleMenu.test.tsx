/** UI-07 e UI-14: tela inicial e menu do título (TI-1 a TI-9, TI-12 e MD-1 a MD-5) com a store real e gamepad falso. */
import { readFileSync } from 'node:fs';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    AUTO: 0,
    Scale: { FIT: 0, CENTER_BOTH: 0 },
    Game: class {
      destroy() {}
    },
  },
}));
vi.mock('../../game/scenes/TitleScene', () => ({ TitleScene: class {}, BASE_W: 960, BASE_H: 540 }));
vi.mock('../../game/scenes/RecordsScene', () => ({ RecordsScene: class {}, BASE_W: 960, BASE_H: 540 }));

import { useGamepadUINavigation } from '../../hooks/useGamepadUINavigation';
import { useGameStore } from '../../store/gameStore';
import { defaultCampaignState, defaultSettings, saveCampaignState } from '../../utils/localStorage';
import { soundEngine } from '../../utils/soundEngine';
import { HighScoresModal } from '../HighScoresModal';
import { MainMenu } from '../MainMenu';
import { SettingsPanel } from '../SettingsPanel';

const A = 0, B = 1, X = 2, Y = 3, SELECT = 8, START = 9, UP = 12, DOWN = 13;

const MAIN = ['CONTINUAR', 'CAMPANHA', 'ARCADE', 'GRIMÓRIO', 'AJUSTES', 'Fechar'];
const GRIMOIRE = ['TALENTOS', 'BESTIÁRIO', 'CONQUISTAS', 'RECORDES', 'VOLTAR', 'Fechar'];

const actions = {
  onStartCampaign: vi.fn(),
  onStartArcade: vi.fn(),
  onContinueGame: vi.fn(),
  onOpenSettings: vi.fn(),
  onOpenHighScores: vi.fn(),
  onOpenAchievements: vi.fn(),
  onOpenTalents: vi.fn(),
  onToggleMute: vi.fn(),
};
const WINDOWS = [
  'isSettingsOpen',
  'isHighScoresOpen',
  'isAchievementsOpen',
  'isTalentsOpen',
  'isBestiaryOpen',
  'isInventoryOpen',
  'isPrestigeOpen',
  'isObservabilityOpen',
  'isSoundTestOpen',
] as const;
const closedWindows = Object.fromEntries(WINDOWS.map((name) => [name, false]));

let root: Root;
let container: HTMLElement;
let pad: { connected: boolean; axes: number[]; buttons: { pressed: boolean }[] };
let frames: Map<number, FrameRequestCallback>;
let nextFrameId: number;

const buttons = () => [...container.querySelectorAll('button')];
const names = () => buttons().map((b) => b.getAttribute('aria-label') ?? b.textContent);
const button = (name: string) => buttons()[names().indexOf(name)];
const isMenu = () => container.querySelector('[role="dialog"][aria-label="Menu principal"]') !== null;
const focused = () => names()[buttons().indexOf(document.activeElement as HTMLButtonElement)];
const calledActions = () => Object.entries(actions).filter(([, fn]) => fn.mock.calls.length > 0).map(([name]) => name);

const render = (isCampaignConfirmOpen = false) =>
  act(async () =>
    root.render(<MainMenu {...actions} isMuted={false} isCampaignConfirmOpen={isCampaignConfirmOpen} />),
  );
const patch = (state: Partial<ReturnType<typeof useGameStore.getState>>) => act(async () => useGameStore.setState(state));

const frame = () =>
  act(async () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(performance.now()));
  });
async function press(index: number) {
  pad.buttons[index].pressed = true;
  await frame();
}
async function release(index: number) {
  pad.buttons[index].pressed = false;
  await frame();
}
async function tap(index: number) {
  await press(index);
  await release(index);
}
async function key(name: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  await act(async () => (document.activeElement ?? document.body).dispatchEvent(event));
  return event;
}
const pointerDown = (el: Element) =>
  act(async () => el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true })));
const click = (el: HTMLElement) => act(async () => el.click());
async function touch(el: HTMLElement) {
  await pointerDown(el);
  await click(el);
}

async function openMenu() {
  await frame();
  await key('x');
  await frame();
  expect(isMenu()).toBe(true);
}

const CAMPAIGN_KEY = 'bloodmage_1995_campaign_state';

beforeEach(async () => {
  localStorage.removeItem(CAMPAIGN_KEY);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  frames = new Map();
  nextFrameId = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(nextFrameId, callback);
    return nextFrameId++;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false })) };
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] });
  useGameStore.setState({ ...closedWindows, gameState: 'menu' });
  Object.values(actions).forEach((fn) => fn.mockReset());
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await render();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('tela inicial', () => {
  it('TI-1 só tem o convite, e o menu tem os itens na ordem da spec', async () => {
    expect(names()).toEqual(['PRESSIONE PARA INICIAR']);
    // MD-8: sem o selo do canto.
    expect(container.textContent).not.toContain('BLOODMAGE 1995');

    await openMenu();

    expect(names()).toEqual(MAIN);
  });

  it('MD-1 o menu é uma lista única com os cinco itens, sem título', async () => {
    await openMenu();
    expect(names()).toEqual(MAIN);
    const list = button('CONTINUAR').parentElement!;
    expect([...list.querySelectorAll('button')]).toEqual(buttons().slice(0, 5));
    expect(container.querySelector('h1, h2, h3')).toBeNull();
    expect(useGameStore.getState().isTitleMenuOpen).toBe(true);
    await key('Escape');
    expect(useGameStore.getState().isTitleMenuOpen).toBe(false);
  });

  it('CP-2 MD-3 com progresso de campanha o menu foca CONTINUAR', async () => {
    saveCampaignState({ ...defaultCampaignState, chapter: 2 });
    await openMenu();
    expect(focused()).toBe('CONTINUAR');
  });

  it('CP-1 com save sem progresso de campanha o menu foca CAMPANHA', async () => {
    saveCampaignState(defaultCampaignState);
    await openMenu();
    expect(focused()).toBe('CAMPANHA');
  });

  it.each([['ausente', null], ['ilegível', '{'], ['fora do esquema', '{"x":1}']])(
    'MD-4 com campanha salva %s o menu foca CAMPANHA',
    async (_name, raw) => {
      if (raw !== null) localStorage.setItem(CAMPAIGN_KEY, raw);
      await openMenu();
      expect(focused()).toBe('CAMPANHA');
    },
  );

  it('TI-2 clique começado no botão abre o menu', async () => {
    await touch(buttons()[0]);
    expect(isMenu()).toBe(true);
  });

  it('TI-3 clique cujo pointerdown foi em outro lugar não abre o menu', async () => {
    await pointerDown(document.body);
    await click(buttons()[0]);
    expect(isMenu()).toBe(false);
  });

  it.each(['Enter', ' ', 'o', 'M', 'c', 'p', 'Escape', 'Tab', 'ArrowDown'])(
    'TI-4 a tecla "%s" abre o menu sem outra ação',
    async (name) => {
      const shortcut = vi.fn();
      window.addEventListener('keydown', shortcut);
      const event = await key(name);
      window.removeEventListener('keydown', shortcut);

      expect(isMenu()).toBe(true);
      expect(event.defaultPrevented).toBe(true);
      expect(shortcut).not.toHaveBeenCalled();
      expect(calledActions()).toEqual([]);
    },
  );

  it.each<[string, KeyboardEventInit]>([
    ['Shift', {}], ['Control', {}], ['Alt', {}], ['Meta', {}], ['CapsLock', {}], ['F1', {}], ['F12', {}],
    ['a', { repeat: true }], ['r', { ctrlKey: true }], ['a', { altKey: true }], ['a', { metaKey: true }],
  ])('TI-4 %s %o não abre o menu', async (name, init) => {
    const event = await key(name, init);
    expect(isMenu()).toBe(false);
    expect(event.defaultPrevented).toBe(false);
  });

  it('TI-4 a tecla que pulou o Splash, ainda segurada, não aciona atalho da App', async () => {
    const shortcut = vi.fn();
    window.addEventListener('keydown', shortcut);
    await key('m', { repeat: true });
    await key('m');
    await key('m', { repeat: true });
    window.removeEventListener('keydown', shortcut);
    expect(shortcut).not.toHaveBeenCalled();
  });

  it.each([['A', A], ['Start', START], ['X', X], ['Y', Y], ['Select', SELECT]])(
    'TI-5 %s já segurado só vale depois de solto',
    async (_name, index) => {
      pad.buttons[index].pressed = true;
      await frame();
      await frame();
      expect(isMenu()).toBe(false);
      expect(calledActions()).toEqual([]);

      await release(index);
      await press(index);
      expect(isMenu() || calledActions().length > 0).toBe(true);
    },
  );

  it.each([['A', A], ['Y', Y], ['Select', SELECT]])('TI-6 %s abre o menu', async (_name, index) => {
    await frame();
    await tap(index);
    expect(isMenu()).toBe(true);
    expect(calledActions()).toEqual([]);
  });

  it.each([['Start', START, 'onStartCampaign'], ['X', X, 'onStartArcade']])(
    'TI-6 %s começa a partida',
    async (_name, index, action) => {
      await frame();
      await tap(index);
      expect(calledActions()).toEqual([action]);
      expect(isMenu()).toBe(false);
    },
  );

  it('TI-6 D-pad e B não fazem nada', async () => {
    await frame();
    for (const index of [UP, DOWN, B]) await tap(index);
    expect(isMenu()).toBe(false);
    expect(calledActions()).toEqual([]);
  });
});

describe('menu', () => {
  beforeEach(openMenu);

  it.each([
    ['CONTINUAR', 'onContinueGame'],
    ['CAMPANHA', 'onStartCampaign'],
    ['ARCADE', 'onStartArcade'],
    ['AJUSTES', 'onOpenSettings'],
  ])('TI-6 clique em %s', async (name, action) => {
    await touch(button(name));
    expect(calledActions()).toEqual([action]);
  });

  it('MD-5 GRIMÓRIO exibe os cinco itens do Grimório, com o foco em TALENTOS', async () => {
    await touch(button('GRIMÓRIO'));
    expect(names()).toEqual(GRIMOIRE);
    expect(focused()).toBe('TALENTOS');
  });

  it.each([
    ['TALENTOS', 'onOpenTalents'],
    ['CONQUISTAS', 'onOpenAchievements'],
    ['RECORDES', 'onOpenHighScores'],
  ])('TI-6 clique em %s', async (name, action) => {
    await touch(button('GRIMÓRIO'));
    await touch(button(name));
    expect(calledActions()).toEqual([action]);
  });

  it('TI-6 clique em BESTIÁRIO abre a janela', async () => {
    await touch(button('GRIMÓRIO'));
    await touch(button('BESTIÁRIO'));
    expect(useGameStore.getState().isBestiaryOpen).toBe(true);
  });

  it.each(['Escape', 'o'])('MD-5 %s no Grimório volta à lista principal, com o foco em GRIMÓRIO', async (name) => {
    await touch(button('GRIMÓRIO'));
    await key(name);
    expect(names()).toEqual(MAIN);
    expect(focused()).toBe('GRIMÓRIO');
  });

  it.each([['B', B], ['Select', SELECT]])(
    'MD-5 %s no Grimório volta só um nível, mesmo segurado',
    async (_name, index) => {
      await frame();
      await touch(button('GRIMÓRIO'));
      await press(index);
      await frame();
      await frame();
      expect(names()).toEqual(MAIN);
      expect(focused()).toBe('GRIMÓRIO');
      await release(index);
      await tap(index);
      expect(isMenu()).toBe(false);
    },
  );

  it('MD-5 o A segurado que abriu o Grimório não aciona TALENTOS', async () => {
    await frame();
    await key('ArrowDown');
    await key('ArrowDown');
    await press(A);
    await frame();
    expect(names()).toEqual(GRIMOIRE);
    expect(calledActions()).toEqual([]);
    await release(A);
    await tap(A);
    expect(calledActions()).toEqual(['onOpenTalents']);
  });

  it.each([
    ['GRIMÓRIO', 'RECORDES', GRIMOIRE, 'onOpenHighScores'],
    ['VOLTAR', 'AJUSTES', MAIN, 'onOpenSettings'],
  ])('R-1 toque duplo em %s não aciona %s; um toque depois aciona', async (first, second, list, action) => {
    let now = 10_000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    // Toque e mouse chegam com `detail` > 0; `el.click()` é o caminho de teclado e gamepad.
    const pointerTap = async (name: string) => {
      await pointerDown(button(name));
      await act(async () => button(name).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })));
    };
    if (first === 'VOLTAR') {
      await pointerTap('GRIMÓRIO');
      now += 1000;
    }

    await pointerTap(first);
    now += 150;
    await pointerTap(second);
    expect(names()).toEqual(list);
    expect(calledActions()).toEqual([]);

    now += 250;
    await pointerTap(second);
    expect(calledActions()).toEqual([action]);
    clock.mockRestore();
  });

  it('R-1 teclado e gamepad agem logo após a troca de lista', async () => {
    await touch(button('GRIMÓRIO'));
    await key('Enter');
    await frame();
    await tap(A);
    expect(actions.onOpenTalents).toHaveBeenCalledTimes(2);
  });

  it('MD-5 VOLTAR volta à lista principal e o X fecha o menu', async () => {
    await touch(button('GRIMÓRIO'));
    await touch(button('VOLTAR'));
    expect(names()).toEqual(MAIN);
    await touch(button('GRIMÓRIO'));
    await touch(button('Fechar'));
    expect(isMenu()).toBe(false);
  });

  it('MD-5 B da janela aberta pelo Grimório não volta à lista principal', async () => {
    await touch(button('GRIMÓRIO'));
    await patch({ isTalentsOpen: true });
    await frame();
    pad.buttons[B].pressed = true;
    await patch({ isTalentsOpen: false });
    await frame();
    await frame();
    expect(names()).toEqual(GRIMOIRE);
    expect(focused()).toBe('TALENTOS');
  });

  it('TI-6 Fechar volta à tela inicial', async () => {
    await touch(button('Fechar'));
    expect(isMenu()).toBe(false);
  });

  it('TI-6 setas e D-pad movem o foco em ciclo a partir de CAMPANHA', async () => {
    expect(focused()).toBe('CAMPANHA');
    await key('ArrowDown');
    expect(focused()).toBe('ARCADE');
    await tap(UP);
    await tap(UP);
    expect(focused()).toBe('CONTINUAR');
    await key('ArrowUp');
    expect(focused()).toBe('Fechar');
    await tap(DOWN);
    expect(focused()).toBe('CONTINUAR');
  });

  it.each(['Enter', ' '])('TI-6 "%s" aciona o item focado uma vez', async (name) => {
    await key('ArrowDown');
    await key(name);
    await key(name, { repeat: true });
    expect(actions.onStartArcade).toHaveBeenCalledTimes(1);
    expect(calledActions()).toEqual(['onStartArcade']);
  });

  it.each([['A', A], ['Start', START]])('TI-6 %s aciona o item focado', async (_name, index) => {
    await tap(index);
    expect(calledActions()).toEqual(['onStartCampaign']);
  });

  it('TI-6 C continua, P abre a Campanha, X e Y não fazem nada', async () => {
    await tap(X);
    await tap(Y);
    expect(calledActions()).toEqual([]);
    expect(isMenu()).toBe(true);
    await key('c');
    expect(calledActions()).toEqual(['onContinueGame']);
    await key('P');
    expect(calledActions()).toEqual(['onStartCampaign', 'onContinueGame']);
  });

  it.each(['o', 'Escape'])('TI-6 a tecla %s volta à tela inicial', async (name) => {
    await key(name);
    expect(isMenu()).toBe(false);
  });

  it.each([['B', B], ['Select', SELECT]])('TI-6 %s volta à tela inicial', async (_name, index) => {
    await press(index);
    expect(isMenu()).toBe(false);
    await frame();
    expect(isMenu()).toBe(false);
  });

  it('TI-6 M segue para o atalho global', async () => {
    const shortcut = vi.fn();
    window.addEventListener('keydown', shortcut);
    await key('m');
    window.removeEventListener('keydown', shortcut);
    expect(shortcut).toHaveBeenCalledTimes(1);
  });

  it('TI-7 o A que abriu o menu não aciona item enquanto segurado', async () => {
    await key('Escape');
    await frame();
    await press(A);
    expect(isMenu()).toBe(true);
    await frame();
    await frame();
    expect(calledActions()).toEqual([]);

    await release(A);
    await press(A);
    expect(calledActions()).toEqual(['onStartCampaign']);
  });

  it('TI-7 useGamepadUINavigation ignora o A segurado na abertura e ao reativar', async () => {
    const onClick = vi.fn();
    function Modal({ isActive }: { isActive: boolean }) {
      const containerRef = useRef<HTMLDivElement>(null);
      useGamepadUINavigation({ containerRef, isActive });
      return (
        <div ref={containerRef}>
          <button onClick={onClick}>X</button>
        </div>
      );
    }
    // O jsdom não calcula leiaute: sem isto o hook descarta o botão como invisível.
    const offsetParent = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    // Também ausente no jsdom; o hook o chama 50 ms depois de abrir.
    HTMLElement.prototype.scrollIntoView = () => {};
    const renderModal = (isActive: boolean) => act(async () => root.render(<Modal isActive={isActive} />));

    pad.buttons[A].pressed = true;
    await renderModal(true);
    await frame();
    await frame();
    expect(onClick).not.toHaveBeenCalled();
    await release(A);
    await tap(A);
    expect(onClick).toHaveBeenCalledTimes(1);

    await renderModal(false);
    pad.buttons[A].pressed = true;
    await renderModal(true);
    await frame();
    await frame();
    expect(onClick).toHaveBeenCalledTimes(1);
    offsetParent.mockRestore();
  });
});

describe('com janela aberta', () => {
  const expectIgnored = async (onMenu: boolean) => {
    for (const name of ['Enter', ' ', 'c', 'p', 'o', 'Escape', 'ArrowDown']) await key(name);
    for (const index of [A, START, X, Y, SELECT]) await tap(index);
    for (const el of buttons()) await touch(el);
    expect(calledActions()).toEqual([]);
    expect(isMenu()).toBe(onMenu);
  };

  it.each(WINDOWS)('TI-8 %s sobre a tela inicial e sobre o menu', async (flag) => {
    await frame();
    await patch({ [flag]: true });
    await expectIgnored(false);
    await patch({ [flag]: false });
    await openMenu();
    await patch({ [flag]: true });
    await expectIgnored(true);
  });

  it('TI-8 confirmação da Campanha', async () => {
    await openMenu();
    await render(true);
    await expectIgnored(true);
  });

  it('TI-9 B fecha isSoundTestOpen e o menu continua, com o foco de volta', async () => {
    await openMenu();
    await patch({ isSoundTestOpen: true });
    await frame();
    (document.activeElement as HTMLElement).blur();

    await press(B);
    expect(useGameStore.getState().isSoundTestOpen).toBe(false);
    await frame();
    await release(B);
    expect(isMenu()).toBe(true);
    expect(focused()).toBe('CAMPANHA');

    await tap(B);
    expect(isMenu()).toBe(false);
  });

  it('TI-9 B nos Ajustes é tratado só pelo painel: um fechamento, um clique', async () => {
    // O jsdom não calcula leiaute nem tem scrollIntoView; o hook do painel precisa dos dois.
    const offsetParent = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    HTMLElement.prototype.scrollIntoView = () => {};
    const click = vi.spyOn(soundEngine, 'playButtonClick').mockImplementation(() => {});
    const onClose = vi.fn(() => useGameStore.setState({ isSettingsOpen: false }));
    function WithSettings() {
      const isOpen = useGameStore((s) => s.isSettingsOpen);
      return (
        <>
          <MainMenu {...actions} isMuted={false} isCampaignConfirmOpen={false} />
          {isOpen && <SettingsPanel settings={defaultSettings} onUpdateSettings={vi.fn()} onClose={onClose} />}
        </>
      );
    }
    await act(async () => root.render(<WithSettings />));
    await openMenu();
    await patch({ isSettingsOpen: true });
    await frame();
    (document.activeElement as HTMLElement).blur();
    click.mockClear();

    await press(B);
    await frame();
    await release(B);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().isSettingsOpen).toBe(false);
    expect(isMenu()).toBe(true);
    expect(focused()).toBe('CAMPANHA');

    await tap(B);
    expect(isMenu()).toBe(false);
    click.mockRestore();
    offsetParent.mockRestore();
  });

  it('MD-6 Teste de Áudio sobre os Ajustes: o B tem um dono só e não fecha o painel junto', async () => {
    const offsetParent = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    HTMLElement.prototype.scrollIntoView = () => {};
    const click = vi.spyOn(soundEngine, 'playButtonClick').mockImplementation(() => {});
    const onClose = vi.fn(() => useGameStore.setState({ isSettingsOpen: false }));
    function WithSettings() {
      const isOpen = useGameStore((s) => s.isSettingsOpen);
      return (
        <>
          <MainMenu {...actions} isMuted={false} isCampaignConfirmOpen={false} />
          {isOpen && <SettingsPanel settings={defaultSettings} onUpdateSettings={vi.fn()} onClose={onClose} />}
        </>
      );
    }
    const soundTest = () => buttons().find((b) => b.textContent === 'Teste de Áudio')!;
    await act(async () => root.render(<WithSettings />));
    await openMenu();
    await patch({ isSettingsOpen: true });
    await frame();
    await touch(soundTest());
    expect(useGameStore.getState().isSoundTestOpen).toBe(true);
    await frame();
    click.mockClear();

    await press(B);
    await frame();
    await frame();
    expect(useGameStore.getState().isSoundTestOpen).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);

    await release(B);
    await tap(B);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(isMenu()).toBe(true);
    click.mockRestore();
    offsetParent.mockRestore();
  });

  it('R-1 B nos Recordes é tratado só pelo modal: um fechamento, um clique', async () => {
    // O jsdom não calcula leiaute nem tem scrollIntoView; o hook do modal precisa dos dois.
    const offsetParent = vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    HTMLElement.prototype.scrollIntoView = () => {};
    const click = vi.spyOn(soundEngine, 'playButtonClick').mockImplementation(() => {});
    const onClose = vi.fn(() => useGameStore.setState({ isHighScoresOpen: false }));
    function WithRecords() {
      const isOpen = useGameStore((s) => s.isHighScoresOpen);
      return (
        <>
          <MainMenu {...actions} isMuted={false} isCampaignConfirmOpen={false} />
          {isOpen && <HighScoresModal scores={[]} onClose={onClose} />}
        </>
      );
    }
    await act(async () => root.render(<WithRecords />));
    await openMenu();
    await patch({ isHighScoresOpen: true });
    await frame();
    click.mockClear();

    await press(B);
    await frame();
    await release(B);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(useGameStore.getState().isHighScoresOpen).toBe(false);
    expect(isMenu()).toBe(true);
    expect(focused()).toBe('CAMPANHA');
    click.mockRestore();
    offsetParent.mockRestore();
  });

  it('TI-9 B com outra janela fica para ela; fechada no mesmo quadro, o título não reage', async () => {
    await openMenu();
    await patch({ isTalentsOpen: true });
    await frame();
    await tap(B);
    expect(useGameStore.getState().isTalentsOpen).toBe(true);

    // A janela trata o B antes do título, no mesmo quadro.
    pad.buttons[B].pressed = true;
    await patch({ isTalentsOpen: false });
    await frame();
    await frame();
    expect(isMenu()).toBe(true);
  });
});

it('TI-12 TitleScene não tem texto, área interativa nem listener de input', () => {
  const source = readFileSync('src/game/scenes/TitleScene.ts', 'utf8');
  expect(source).not.toMatch(/add\s*\.text|setInteractive|this\.input|InputManager|addEventListener|registry/);
});
