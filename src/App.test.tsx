import { readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RegisterSWOptions } from 'virtual:pwa-register';
import type { PlayerStats } from './types/game';

const { registerSW, updateSW, reloadWholePage } = vi.hoisted(() => ({
  registerSW: vi.fn(),
  updateSW: vi.fn(() => Promise.resolve()),
  reloadWholePage: vi.fn(),
}));

vi.mock('virtual:pwa-register', () => ({ registerSW }));
vi.mock('./components/LandscapeHost', () => ({ reloadWholePage }));
vi.mock('./components/SplashScreen', () => ({
  SplashScreen: ({ onComplete }: { onComplete: () => void }) => <button onClick={onComplete}>splash</button>,
}));
vi.mock('./components/MainMenu', () => ({ MainMenu: () => <div>menu principal</div> }));
vi.mock('./components/PauseMenu', () => ({ PauseMenu: () => null }));
vi.mock('./game/PhaserGame', () => ({ PhaserGame: () => null }));
vi.mock('./components/GameplayHUD', () => ({ GameplayHUD: () => null }));
vi.mock('./components/GameOverModal', () => ({ GameOverModal: () => null }));

import App from './App';
import { useGameStore } from './store/gameStore';
import { logger } from './utils/logger';

const NOTICE = 'Atualização disponível';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

class FakeWorker extends EventTarget {
  state = 'installed';
  setState(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

describe('App: atualização só com confirmação', () => {
  let container: HTMLDivElement;
  let root: Root;
  let registration: { waiting: FakeWorker | null; update: ReturnType<typeof vi.fn> };

  const swOptions = () => registerSW.mock.calls[0][0] as RegisterSWOptions;
  const button = (label: string) =>
    [...container.querySelectorAll('button')].find((element) => element.textContent?.trim() === label);
  const click = (label: string) => act(async () => button(label)!.click());
  const setGameState = (state: 'menu' | 'playing' | 'paused' | 'dead') =>
    act(async () => useGameStore.getState().setGameState(state));
  const render = () => act(async () => root.render(<App />));
  const announceUpdate = () => act(async () => swOptions().onNeedRefresh!());
  const openMenu = async () => {
    await render();
    await click('splash');
    await act(async () => swOptions().onRegisteredSW('/sw.js', registration));
  };

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    logger.setRemoteEnabled(false);
    registerSW.mockReset().mockReturnValue(updateSW);
    updateSW.mockClear();
    reloadWholePage.mockClear();
    registration = { waiting: new FakeWorker(), update: vi.fn(() => Promise.resolve()) };
    useGameStore.setState({ gameState: 'menu', gameOverStats: null });
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    useGameStore.setState({ gameState: 'menu', gameOverStats: null });
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('AT-1 o build não ativa a versão nova sozinho', () => {
    expect(readFileSync('vite.config.ts', 'utf8')).not.toMatch(/skipWaiting|clientsClaim|autoUpdate/);
  });

  it('AT-1 sem confirmação, não ativa nem recarrega', async () => {
    await openMenu();
    await announceUpdate();
    await click('Depois');
    expect(updateSW).not.toHaveBeenCalled();
    expect(reloadWholePage).not.toHaveBeenCalled();
  });

  it('AT-2 não mostra o aviso na partida, na pausa nem na morte, e lembra dele no menu', async () => {
    await openMenu();
    for (const state of ['playing', 'paused', 'dead'] as const) {
      await setGameState(state);
      await announceUpdate();
      expect(container.textContent).not.toContain(NOTICE);
    }
    await setGameState('menu');
    expect(container.textContent).toContain(NOTICE);
  });

  it('AT-2 versão ativada por outra janela não recarrega a partida', async () => {
    await openMenu();
    await setGameState('playing');
    await announceUpdate();
    // Sem `onNeedReload`, o registerSW recarrega a página por conta própria.
    await act(async () => swOptions().onNeedReload());
    expect(reloadWholePage).not.toHaveBeenCalled();
  });

  it('AT-3 mostra o aviso no menu principal, sem splash nem fim de jogo', async () => {
    await render();
    await announceUpdate();
    expect(container.textContent).not.toContain(NOTICE);

    await click('splash');
    expect(container.textContent).toContain(NOTICE);

    await act(async () => useGameStore.setState({ gameOverStats: {} as PlayerStats }));
    expect(container.textContent).not.toContain(NOTICE);
  });

  it('AT-3 "Depois" esconde o aviso até a próxima abertura', async () => {
    await openMenu();
    await announceUpdate();
    await click('Depois');
    await announceUpdate();
    await setGameState('playing');
    await setGameState('menu');
    expect(container.textContent).not.toContain(NOTICE);
  });

  it('AT-3 procura versão nova a cada 6 h e uma vez ao voltar ao menu', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await openMenu();
    expect(registration.update).not.toHaveBeenCalled();

    await setGameState('playing');
    expect(registration.update).not.toHaveBeenCalled();
    await setGameState('menu');
    expect(registration.update).toHaveBeenCalledTimes(1);

    await act(async () => vi.advanceTimersByTime(SIX_HOURS_MS));
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it('AT-4 confirmar ativa a versão nova e recarrega a página inteira', async () => {
    await openMenu();
    await announceUpdate();
    await click('Atualizar agora');
    expect(updateSW).toHaveBeenCalledTimes(1);
    expect(reloadWholePage).not.toHaveBeenCalled();

    await act(async () => registration.waiting!.setState('activating'));
    expect(reloadWholePage).not.toHaveBeenCalled();
    await act(async () => registration.waiting!.setState('activated'));
    expect(reloadWholePage).toHaveBeenCalledTimes(1);
  });

  const updateButton = () => button('Atualizar agora') ?? button('Atualizando...');
  const activate = () => act(async () => registration.waiting!.setState('activated'));

  it('AG-1 ao confirmar, o botão mostra "Atualizando..." e fica desabilitado', async () => {
    await openMenu();
    await announceUpdate();
    expect(updateButton()!.disabled).toBe(false);
    await click('Atualizar agora');
    expect(updateButton()!.textContent).toBe('Atualizando...');
    expect(updateButton()!.disabled).toBe(true);
    await click('Atualizando...');
    expect(updateSW).toHaveBeenCalledTimes(1);
  });

  it('AG-7 enquanto mostra "Atualizando...", "Depois" fica desabilitado e não esconde o aviso', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await openMenu();
    await announceUpdate();
    expect(button('Depois')!.disabled).toBe(false);
    await click('Atualizar agora');
    expect(button('Depois')!.disabled).toBe(true);
    await click('Depois');
    expect(container.textContent).toContain(NOTICE);
    await act(async () => vi.advanceTimersByTime(30_000));
    expect(button('Depois')!.disabled).toBe(false);
  });

  it('AG-2 sem ativação em 30 segundos, o botão volta e pode tentar de novo', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await openMenu();
    await announceUpdate();
    await click('Atualizar agora');
    await act(async () => vi.advanceTimersByTime(29_999));
    expect(updateButton()!.disabled).toBe(true);
    await act(async () => vi.advanceTimersByTime(1));
    expect(updateButton()!.textContent).toBe('Atualizar agora');
    expect(updateButton()!.disabled).toBe(false);
    expect(reloadWholePage).not.toHaveBeenCalled();

    await click('Atualizar agora');
    expect(updateButton()!.disabled).toBe(true);
    expect(updateSW).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTime(29_999));
    expect(updateButton()!.disabled).toBe(true);
    await activate();
    expect(reloadWholePage).toHaveBeenCalledTimes(1);
  });

  it('AG-3 AG-4 ativação durante a partida só recarrega na volta ao menu', async () => {
    await openMenu();
    await announceUpdate();
    await click('Atualizar agora');
    await setGameState('playing');
    await activate();
    for (const state of ['paused', 'playing', 'dead'] as const) await setGameState(state);
    expect(reloadWholePage).not.toHaveBeenCalled();

    await setGameState('menu');
    expect(reloadWholePage).toHaveBeenCalledTimes(1);
  });

  it('AG-4 voltar ao menu antes da ativação não recarrega; quando ela termina, sim', async () => {
    await openMenu();
    await announceUpdate();
    await click('Atualizar agora');
    await setGameState('playing');
    await setGameState('menu');
    expect(reloadWholePage).not.toHaveBeenCalled();
    await activate();
    expect(reloadWholePage).toHaveBeenCalledTimes(1);
  });

  it('AT-4 versão já ativada por outra janela: confirmar só recarrega', async () => {
    await openMenu();
    await announceUpdate();
    registration.waiting = null;
    await click('Atualizar agora');
    expect(updateSW).not.toHaveBeenCalled();
    expect(reloadWholePage).toHaveBeenCalledTimes(1);
  });

  it('AT-5 registra o service worker uma única vez', async () => {
    await openMenu();
    await setGameState('playing');
    await setGameState('menu');
    expect(registerSW).toHaveBeenCalledTimes(1);
    expect(readFileSync('src/main.tsx', 'utf8')).not.toContain('serviceWorker');
  });

  it('AT-6 falha no registro vai para o logger e o menu continua', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    const error = new Error('registro recusado');
    await render();
    await act(async () => swOptions().onRegisterError(error));
    await click('splash');
    expect(warn).toHaveBeenCalledWith('PWA', expect.any(String), { error });
    expect(container.textContent).toContain('menu principal');
  });

  it('AT-6 registerSW que lança também não derruba o App', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    const error = new Error('indisponível');
    registerSW.mockImplementation(() => {
      throw error;
    });
    await render();
    await click('splash');
    expect(warn).toHaveBeenCalledWith('PWA', expect.any(String), { error });
    expect(container.textContent).toContain('menu principal');
  });
});
