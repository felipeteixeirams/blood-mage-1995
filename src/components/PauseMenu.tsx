import React, { useRef } from 'react';
import { ContractHUD } from './hud/ContractHUD';
import { hasOpenWindow } from '../game/systems/PlayerInputSystem';
import { useGamepadUINavigation } from '../hooks/useGamepadUINavigation';
import { useGameStore } from '../store/gameStore';
import { soundEngine } from '../utils/soundEngine';

const BUTTON = 'min-h-12 px-2 border rounded transition-colors cursor-pointer touch-manipulation';
const RESUME = `${BUTTON} bg-emerald-950 hover:bg-emerald-900 border-emerald-700 text-emerald-100 font-pixel text-[10px] md:text-xs`;
const WINDOW = `${BUTTON} bg-[#17131A] hover:bg-[#241d29] border-[#b8860b]/60 text-[#E8E2D4] font-pixel text-[10px] md:text-xs`;
const CONFIG = `${BUTTON} bg-black/80 hover:bg-gray-900 border-gray-800 text-gray-300 font-retro text-sm md:text-base`;
const QUIT = `${BUTTON} bg-red-950 hover:bg-red-900 border-red-800 text-red-200 font-retro text-sm md:text-base`;

const stopPointer = (e: React.PointerEvent) => {
  e.stopPropagation();
  e.nativeEvent?.stopImmediatePropagation?.();
};

const PausePanel: React.FC = () => {
  const { kills, score } = useGameStore((s) => s.playerStats);
  const hasContracts = useGameStore((s) => s.activeContracts.length > 0);
  const windowOpen = useGameStore(hasOpenWindow);
  const store = useGameStore.getState();
  const buttonsRef = useRef<HTMLDivElement>(null);

  // Start fica com o `PlayerInputSystem`, que retoma o jogo.
  useGamepadUINavigation({
    containerRef: buttonsRef,
    isActive: !windowOpen,
    horizontalGridColumns: 2,
    startClicks: false,
  });

  const windows: [label: string, open: () => void][] = [
    ['INVENTÁRIO', () => store.setInventoryOpen(true)],
    ['TALENTOS', () => store.setTalentsOpen(true)],
    ['PRESTÍGIO', () => store.setPrestigeOpen(true)],
    ['RECORDES', () => store.setRecordsOpen(true)],
    ['SKILLS NO HUD', () => store.setSkillEditorOpen(true)],
    ['AJUSTES RÁPIDOS', () => store.setQuickSettingsOpen(true)],
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 md:p-4"
      onPointerDown={stopPointer}
    >
      <div className="bg-[#120a0e] border-2 border-amber-900 rounded-xl p-4 max-w-2xl w-full max-h-full overflow-y-auto touch-pan-y text-center space-y-2">
        <h2 className="text-xl md:text-3xl font-gothic text-amber-200">JOGO PAUSADO</h2>
        <p className="font-pixel text-[10px] text-gray-300 flex justify-center gap-4">
          <span>ABATES: {kills}</span>
          <span>PONTOS: {score}</span>
        </p>
        <div className="flex items-start gap-3">
          <div ref={buttonsRef} className="flex-1 min-w-0 grid grid-cols-2 gap-2">
            <button className={RESUME} onClick={() => store.setGameState('playing')}>CONTINUAR</button>
            {windows.map(([label, open]) => (
              <button
                key={label}
                className={WINDOW}
                onClick={() => {
                  soundEngine.playButtonClick();
                  open();
                }}
              >
                {label}
              </button>
            ))}
            <button className={CONFIG} onClick={() => store.setSettingsOpen(true)}>CONFIG</button>
            <button className={QUIT} onClick={() => store.setGameState('menu')}>SAIR</button>
          </div>
          {hasContracts && (
            <div className="w-[220px] shrink-0">
              <ContractHUD alwaysOpen />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** Único menu de pausa. Some enquanto uma janela do HUD (que fica abaixo dele) está aberta. */
export const PauseMenu: React.FC = () => {
  const isVisible = useGameStore(
    (s) =>
      s.gameState === 'paused' &&
      !s.isQuickSettingsOpen &&
      !s.isRecordsOpen &&
      !s.isSkillEditorOpen &&
      !s.isEditingHUD
  );
  return isVisible ? <PausePanel /> : null;
};
