import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/** `bindEscapeKey` (o que o App liga), ModalBase e store reais. */
import { ModalBase } from '../../components/ui/ModalBase';
import { useGameStore } from '../../store/gameStore';
import { bindEscapeKey } from './PlayerInputSystem';

let root: Root;
let unbind: () => void;

/** Como no App: a janela só existe enquanto a flag da store está ligada. */
function Achievements() {
  const isOpen = useGameStore((s) => s.isAchievementsOpen);
  if (!isOpen) return null;
  return (
    <ModalBase title="Conquistas" onClose={() => useGameStore.getState().setAchievementsOpen(false)}>
      <div />
    </ModalBase>
  );
}

const pressEscape = async (init: KeyboardEventInit = {}) => {
  await act(async () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, ...init }));
  });
};
const open = async (patch: Partial<ReturnType<typeof useGameStore.getState>>) => {
  await act(async () => {
    useGameStore.setState(patch);
  });
};
const state = () => useGameStore.getState();

beforeAll(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  unbind = bindEscapeKey();
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(<Achievements />));
});

beforeEach(async () => {
  await open({ gameState: 'playing', isInventoryOpen: false, isAchievementsOpen: false, isQuickSettingsOpen: false, levelUpData: null });
});

afterAll(async () => {
  await act(async () => root.unmount());
  unbind();
  vi.unstubAllGlobals();
});

describe('GP-2: ESC alterna a pausa', () => {
  it('GP-2: ESC pausa e ESC de novo continua', async () => {
    await pressEscape();
    expect(state().gameState).toBe('paused');
    await pressEscape();
    expect(state().gameState).toBe('playing');
  });

  it('GP-2: tecla segurada (repeat) não alterna de novo', async () => {
    await pressEscape();
    await pressEscape({ repeat: true });
    expect(state().gameState).toBe('paused');
  });
});

describe('GP-3: ESC fecha só a janela aberta', () => {
  it('GP-3: inventário fecha e o jogo não pausa', async () => {
    await open({ isInventoryOpen: true });
    await pressEscape();
    expect(state()).toMatchObject({ isInventoryOpen: false, gameState: 'playing' });
  });

  it('GP-3: janela com ModalBase (ESC próprio) fecha sem pausar', async () => {
    await open({ isAchievementsOpen: true });
    expect(document.body.textContent).toContain('Conquistas');
    await pressEscape();
    expect(state()).toMatchObject({ isAchievementsOpen: false, gameState: 'playing' });
  });

  it('GP-3: com duas janelas, fecha uma por vez, a do topo primeiro', async () => {
    await open({ isAchievementsOpen: true, isInventoryOpen: true });
    await pressEscape();
    expect(state()).toMatchObject({ isInventoryOpen: false, isAchievementsOpen: true, gameState: 'playing' });
  });

  it('GP-3: janela sobre o jogo pausado fecha e o jogo segue pausado', async () => {
    await open({ gameState: 'paused', isInventoryOpen: true });
    await pressEscape();
    expect(state()).toMatchObject({ isInventoryOpen: false, gameState: 'paused' });
  });

  it('GP-3: desligado, o ESC não age mais', async () => {
    unbind();
    await pressEscape();
    expect(state().gameState).toBe('playing');
    unbind = bindEscapeKey();
  });

  it('GP-3: no level up, que exige escolha, ESC não faz nada', async () => {
    await open({ levelUpData: { level: 2, choices: [] } });
    await pressEscape();
    expect(state().gameState).toBe('playing');
    expect(state().levelUpData).not.toBeNull();
  });

  it.each([
    ['loja de NPC', { activeNPC: 'cleric' as const }, () => state().activeNPC === null],
    ['ajustes rápidos', { isQuickSettingsOpen: true }, () => !state().isQuickSettingsOpen],
    ['records', { isRecordsOpen: true }, () => !state().isRecordsOpen],
    ['edição de HUD', { isEditingHUD: true }, () => !state().isEditingHUD],
  ])('GP-3: %s fecha sem pausar', async (_name, patch, isClosed) => {
    await open(patch);
    await pressEscape();
    expect(isClosed()).toBe(true);
    expect(state().gameState).toBe('playing');
  });
});

describe('GP-3: ajustes rápidos', () => {
  it('GP-3: sob o diálogo de records, o painel fecha por último', async () => {
    await open({ isQuickSettingsOpen: true, isRecordsOpen: true });
    await pressEscape();
    expect(state()).toMatchObject({ isRecordsOpen: false, isQuickSettingsOpen: true, gameState: 'playing' });
  });

  it('GP-3: pausar mantém o painel; sair da partida o fecha', async () => {
    await open({ isQuickSettingsOpen: true });
    await act(async () => state().setGameState('paused'));
    expect(state().isQuickSettingsOpen).toBe(true);
    await act(async () => state().setGameState('menu'));
    expect(state().isQuickSettingsOpen).toBe(false);
  });
});
