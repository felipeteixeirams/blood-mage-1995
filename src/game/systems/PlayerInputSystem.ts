import { useGameStore } from '../../store/gameStore';
import InputManager from './InputManager';

export interface InputVector {
  x: number;
  y: number;
}

type GameStore = ReturnType<typeof useGameStore.getState>;

/** Fecha a janela do topo (ordem de empilhamento de App.tsx e do HUD). */
function closeTopWindow(store: GameStore): boolean {
  if (store.isSoundTestOpen) store.setSoundTestOpen(false);
  else if (store.isObservabilityOpen) store.setObservabilityOpen(false);
  else if (store.isPrestigeOpen) store.setPrestigeOpen(false);
  else if (store.isTalentsOpen) store.setTalentsOpen(false);
  else if (store.isInventoryOpen) store.setInventoryOpen(false);
  else if (store.isAchievementsOpen) store.setAchievementsOpen(false);
  else if (store.isHighScoresOpen) store.setHighScoresOpen(false);
  else if (store.isSettingsOpen) store.setSettingsOpen(false);
  else if (store.isBestiaryOpen || store.isCodexOpen) store.setBestiaryOpen(false);
  else if (store.isRecordsOpen) store.setRecordsOpen(false);
  else if (store.activeNPC) store.setActiveNPC(null);
  else if (store.campaignState.activeDialogueTree) store.closeDialogue();
  // O painel fica no HUD abaixo (no DOM) dos records e do diálogo.
  else if (store.isQuickSettingsOpen) store.setQuickSettingsOpen(false);
  else if (store.isSkillEditorOpen) store.setSkillEditorOpen(false);
  else if (store.isEditingHUD) store.setEditingHUD(false);
  else return false;
  return true;
}

/** Level up e game over são janelas que só fecham por uma escolha do jogador. */
function hasBlockingWindow(store: GameStore): boolean {
  return store.levelUpData !== null || store.gameOverStats !== null;
}

export function hasOpenWindow(store: GameStore): boolean {
  return (
    hasBlockingWindow(store) ||
    store.isSoundTestOpen ||
    store.isObservabilityOpen ||
    store.isPrestigeOpen ||
    store.isTalentsOpen ||
    store.isInventoryOpen ||
    store.isAchievementsOpen ||
    store.isHighScoresOpen ||
    store.isSettingsOpen ||
    store.isBestiaryOpen ||
    store.isCodexOpen ||
    store.isRecordsOpen ||
    store.activeNPC !== null ||
    store.campaignState.activeDialogueTree !== null ||
    store.isQuickSettingsOpen ||
    store.isSkillEditorOpen ||
    store.isEditingHUD
  );
}

function togglePause(): void {
  const { gameState, setGameState } = useGameStore.getState();
  if (gameState === 'playing') setGameState('paused');
  else if (gameState === 'paused') setGameState('playing');
}

/** ESC: fecha a janela aberta; sem janela, alterna a pausa. */
function handleEscape(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.repeat) return;
  const store = useGameStore.getState();
  // A tecla já fechou uma janela: o ESC próprio do ModalBase não fecha outra.
  if (closeTopWindow(store)) e.stopImmediatePropagation();
  else if (!hasBlockingWindow(store)) togglePause();
}

/**
 * Liga o ESC e devolve a função que desliga. Na fase de captura, para ler o
 * estado antes de o ModalBase fechar a própria janela.
 */
export function bindEscapeKey(): () => void {
  window.addEventListener('keydown', handleEscape, true);
  return () => window.removeEventListener('keydown', handleEscape, true);
}

/**
 * Movimento (uma fonte por quadro, a de maior magnitude) e botão de pausa do
 * gamepad. O chamador preenche `keyboard` e `touch`; nada é alocado por quadro.
 */
export class PlayerInputSystem {
  public readonly keyboard: InputVector = { x: 0, y: 0 };
  public readonly touch: InputVector = { x: 0, y: 0 };
  private readonly gamepad: InputVector = { x: 0, y: 0 };
  private readonly move: InputVector = { x: 0, y: 0 };
  // true: Start ainda segurado desde o menu não pausa ao entrar no jogo.
  private startWasDown = true;
  private windowWasOpen = false;

  public resolveMovement(): Readonly<InputVector> {
    InputManager.readMoveStick(this.gamepad);
    let best = this.keyboard;
    if (magnitudeSq(this.touch) > magnitudeSq(best)) best = this.touch;
    if (magnitudeSq(this.gamepad) > magnitudeSq(best)) best = this.gamepad;
    this.move.x = best.x;
    this.move.y = best.y;
    return this.move;
  }

  /**
   * Start alterna a pausa na borda de descida. Com janela aberta (ou recém
   * fechada), o Start é do menu: `useGamepadUINavigation` o usa como clique.
   */
  public pollPauseButton(): void {
    const down = InputManager.isGamepadConnected() && InputManager.isButtonPressed('start');
    const windowOpen = hasOpenWindow(useGameStore.getState());
    if (down && !this.startWasDown && !windowOpen && !this.windowWasOpen) togglePause();
    this.startWasDown = down;
    this.windowWasOpen = windowOpen;
  }
}

function magnitudeSq(v: InputVector): number {
  return v.x * v.x + v.y * v.y;
}
