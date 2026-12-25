/** HUD-02: menu de pausa único, HUD real por baixo e gamepad falso. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

import { bindEscapeKey } from '../game/systems/PlayerInputSystem';
import { useGameStore } from '../store/gameStore';
import { GameplayHUD } from './GameplayHUD';
import { PauseMenu } from './PauseMenu';

const A = 0;
const B = 1;
const START = 9;
const RIGHT = 15;

const CONTRACTS = [
  { id: 'c1', label: 'Caçada Rubra', description: 'Abata 10 inimigos', progress: 3, target: 10, completed: false },
];
const ROOM = { index: 0, x: 0, y: 0, width: 10, height: 10, type: 'spawn', explored: true, hasPlayer: true, hasChest: false };
const WINDOWS = [
  ['INVENTÁRIO', 'isInventoryOpen'],
  ['TALENTOS', 'isTalentsOpen'],
  ['PRESTÍGIO', 'isPrestigeOpen'],
  ['RECORDES', 'isRecordsOpen'],
  ['SKILLS NO HUD', 'isSkillEditorOpen'],
  ['AJUSTES RÁPIDOS', 'isQuickSettingsOpen'],
  ['CONFIG', 'isSettingsOpen'],
] as const;

let root: Root;
let container: HTMLDivElement;
let frames: Map<number, FrameRequestCallback>;
let nextFrameId: number;
let pad: { connected: boolean; axes: number[]; buttons: { pressed: boolean }[] };
let unbindEscape: () => void;

const store = () => useGameStore.getState();
const patch = (state: Partial<ReturnType<typeof store>>) => act(async () => useGameStore.setState(state));
const text = () => document.body.textContent ?? '';
const isPauseMenu = () => text().includes('JOGO PAUSADO');
const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (el) => (el.getAttribute('aria-label') ?? el.textContent?.trim()) === name
  )!;
const click = (name: string) => act(async () => button(name).click());
const focused = () => document.querySelector('[data-gamepad-focused]')?.textContent;
const escape = () =>
  act(async () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
const frame = () =>
  act(async () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(performance.now()));
  });
async function tap(index: number) {
  await frame();
  pad.buttons[index].pressed = true;
  await frame();
  pad.buttons[index].pressed = false;
  await frame();
}
/** O hook aplica o foco inicial 50 ms depois de ativar. */
const waitFocus = () => act(async () => new Promise((resolve) => setTimeout(resolve, 70)));

beforeEach(async () => {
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
  // O jsdom não calcula leiaute: sem isto o hook descarta os botões como invisíveis.
  vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
  HTMLElement.prototype.scrollIntoView = () => {};

  useGameStore.setState({
    ...Object.fromEntries(WINDOWS.map(([, flag]) => [flag, false])),
    isEditingHUD: false,
    gameState: 'playing',
    activeContracts: CONTRACTS,
    minimapRooms: [],
    playerStats: { ...store().playerStats, kills: 37, score: 4210, floorDepth: 3 },
  });
  unbindEscape = bindEscapeKey();
  container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () =>
    root.render(
      <>
        <GameplayHUD getCooldownRemaining={() => 0} />
        <PauseMenu />
      </>
    )
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  unbindEscape();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('em jogo', () => {
  it('PM-1 o HUD não mostra abates, pontos nem contratos', () => {
    expect(text()).not.toMatch(/ABATES|PONTOS|CONTRATOS|Caçada Rubra|37|4210/);
    expect(isPauseMenu()).toBe(false);
  });

  it('PM-1 o andar só aparece na faixa quando não há minimapa', async () => {
    const floors = () => text().match(/PISO 3/g)?.length ?? 0;
    expect(floors()).toBe(1);
    await patch({ minimapRooms: [ROOM] as ReturnType<typeof store>['minimapRooms'] });
    expect(button('Ampliar minimapa')).toBeDefined();
    expect(floors()).toBe(1);
    await patch({ settings: { ...store().settings, minimapVisible: false } });
    expect(button('Ampliar minimapa')).toBeUndefined();
    expect(floors()).toBe(1);
    await patch({ settings: { ...store().settings, minimapVisible: true } });
  });

  it('PM-2 "Pausar" é o único botão de menu e abre a pausa', async () => {
    const titles = ['Recordes', 'Inventário [I]', 'Talentos [T]', 'Ajustes Rápidos', 'Editar skills no HUD'];
    for (const title of titles) expect(document.querySelector(`[title="${title}"]`)).toBeNull();
    expect(document.querySelectorAll('[title="Pausar"]')).toHaveLength(1);
    await click('Pausar');
    expect(store().gameState).toBe('paused');
    expect(isPauseMenu()).toBe(true);
  });
});

describe('pausado', () => {
  beforeEach(() => patch({ gameState: 'paused' }));

  const menuButtons = () =>
    [...button('CONTINUAR').parentElement!.querySelectorAll('button')].map((el) => el.textContent);

  it('PM-3 mostra os nove botões na ordem, abates e pontos', () => {
    expect(menuButtons()).toEqual([
      'CONTINUAR', 'INVENTÁRIO', 'TALENTOS', 'PRESTÍGIO', 'RECORDES', 'SKILLS NO HUD', 'AJUSTES RÁPIDOS', 'CONFIG', 'SAIR',
    ]);
    expect(text()).toContain('ABATES: 37');
    expect(text()).toContain('PONTOS: 4210');
  });

  it.each([['CONTINUAR', 'playing'], ['SAIR', 'menu']])('PM-3 %s leva o jogo a %s', async (name, state) => {
    await click(name);
    expect(store().gameState).toBe(state);
    expect(isPauseMenu()).toBe(false);
  });

  it('PM-4 lista os contratos, sem recolher', async () => {
    expect(text()).toContain('CONTRATOS (0/1)');
    expect(text()).toContain('Caçada Rubra');
    expect(document.querySelector('[title="Recolher painel"]')).toBeNull();
    await patch({ activeContracts: [] });
    expect(text()).not.toContain('CONTRATOS');
  });

  it.each(WINDOWS)('PM-5 %s abre sem despausar e fechar volta à pausa', async (name, flag) => {
    await click(name);
    expect(store()).toMatchObject({ [flag]: true, gameState: 'paused' });
    await escape();
    expect(store()).toMatchObject({ [flag]: false, gameState: 'paused' });
    expect(isPauseMenu()).toBe(true);
  });

  it.each(['isRecordsOpen', 'isSkillEditorOpen', 'isQuickSettingsOpen', 'isEditingHUD'] as const)(
    'PM-5 com %s a pausa não é desenhada por cima',
    async (flag) => {
      await patch({ [flag]: true });
      expect(isPauseMenu()).toBe(false);
    }
  );

  it('PM-6 EDITAR abre o modo de edição sem a pausa, e salvar volta ao jogo', async () => {
    await click('AJUSTES RÁPIDOS');
    await click('EDITAR');
    expect(store()).toMatchObject({ isEditingHUD: true, isQuickSettingsOpen: false, gameState: 'playing' });
    expect(text()).toContain('MODO DE EDIÇÃO DE HUD');
    expect(isPauseMenu()).toBe(false);
    await click('SALVAR LAYOUT');
    expect(isPauseMenu()).toBe(false);
  });

  it('PM-7 o foco começa em CONTINUAR; Start não clica e A clica', async () => {
    await waitFocus();
    expect(focused()).toBe('CONTINUAR');
    await tap(RIGHT);
    expect(focused()).toBe('INVENTÁRIO');
    await tap(START);
    expect(store()).toMatchObject({ isInventoryOpen: false, gameState: 'paused' });
    await tap(A);
    expect(store().isInventoryOpen).toBe(true);
  });

  it('PM-7 com janela por cima, o gamepad não aciona a pausa', async () => {
    await waitFocus();
    await patch({ isSettingsOpen: true });
    await tap(A);
    expect(store().gameState).toBe('paused');
  });

  it.each([
    ['RECORDES', 'isRecordsOpen'],
    ['AJUSTES RÁPIDOS', 'isQuickSettingsOpen'],
    ['SKILLS NO HUD', 'isSkillEditorOpen'],
  ] as const)('PM-8 em %s, Start não age e B fecha', async (name, flag) => {
    await click(name);
    await waitFocus();
    await tap(START);
    expect(store()[flag]).toBe(true);
    await tap(B);
    expect(store()).toMatchObject({ [flag]: false, gameState: 'paused' });
    expect(isPauseMenu()).toBe(true);
  });

  it('PM-8 o pointerdown nas janelas não chega ao jogo', async () => {
    const onWindow = vi.fn();
    window.addEventListener('pointerdown', onWindow);
    const press = (name: string) =>
      act(async () => button(name).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })));
    await press('CONTINUAR');
    for (const name of ['RECORDES', 'AJUSTES RÁPIDOS', 'SKILLS NO HUD']) {
      await click(name);
      await press('Fechar');
      await escape();
    }
    window.removeEventListener('pointerdown', onWindow);
    expect(onWindow).not.toHaveBeenCalled();
  });
});
