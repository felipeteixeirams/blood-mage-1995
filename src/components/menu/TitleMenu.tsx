import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { soundEngine } from '../../utils/soundEngine';
import { hasModifier, useTitleInput } from './useTitleInput';

export interface TitleMenuProps {
  isWindowOpen: boolean;
  isMuted: boolean;
  onContinueGame: () => void;
  onStartCampaign: () => void;
  onStartArcade: () => void;
  onOpenTalents: () => void;
  onOpenBestiary: () => void;
  onOpenAchievements: () => void;
  onOpenHighScores: () => void;
  onOpenSettings: () => void;
  onOpenSoundTest: () => void;
  onToggleMute: () => void;
  onBack: () => void;
  onCloseWindow: () => void;
}

interface MenuItem {
  label: string;
  ariaLabel?: string;
  action: () => void;
}

/** CAMPANHA. */
const INITIAL_INDEX = 1;

const FOCUS_RING = 'outline-none focus:border-[#f0d8a8] focus:bg-[#2a1712] focus:ring-2 focus:ring-[#f59e0b]';

export const TitleMenu: React.FC<TitleMenuProps> = (props) => {
  const { isWindowOpen, isMuted, onContinueGame, onStartCampaign, onBack, onCloseWindow } = props;
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const focusedIndexRef = useRef(INITIAL_INDEX);

  const items: MenuItem[] = [
    { label: 'CONTINUAR', action: onContinueGame },
    { label: 'CAMPANHA', action: onStartCampaign },
    { label: 'ARCADE', action: props.onStartArcade },
    { label: 'ÁRVORE DE TALENTOS', action: props.onOpenTalents },
    { label: 'BESTIÁRIO & LORE', action: props.onOpenBestiary },
    { label: 'CONQUISTAS', action: props.onOpenAchievements },
    { label: 'RECORDES', action: props.onOpenHighScores },
    { label: 'AJUSTES', action: props.onOpenSettings },
    { label: 'TESTE DE ÁUDIO', action: props.onOpenSoundTest },
    { label: `SOM: ${isMuted ? 'DESLIGADO' : 'LIGADO'}`, ariaLabel: 'Alternar Áudio', action: props.onToggleMute },
  ];
  const closeIndex = items.length;

  const run = (action: () => void) => {
    if (isWindowOpen) return;
    soundEngine.playButtonClick();
    action();
  };

  const moveFocus = (step: number) => {
    const total = closeIndex + 1;
    buttonsRef.current[(focusedIndexRef.current + step + total) % total]?.focus();
  };
  const focusNext = () => moveFocus(1);
  const focusPrevious = () => moveFocus(-1);
  const clickFocused = () => buttonsRef.current[focusedIndexRef.current]?.click();
  const goBack = () => run(onBack);

  // Foco ao abrir o menu e ao voltar de uma janela (que o tirou daqui).
  useEffect(() => {
    if (!isWindowOpen) buttonsRef.current[focusedIndexRef.current]?.focus();
  }, [isWindowOpen]);

  useTitleInput({
    isWindowOpen,
    onCloseWindow,
    onKey: (e) => {
      if (hasModifier(e)) return false;
      const key = e.key.toLowerCase();
      if (key === 'arrowdown' || key === 'arrowright') focusNext();
      else if (key === 'arrowup' || key === 'arrowleft') focusPrevious();
      else if (e.repeat) return false;
      else if (key === 'enter' || key === ' ') clickFocused();
      else if (key === 'c') run(onContinueGame);
      else if (key === 'p') run(onStartCampaign);
      else if (key === 'o' || key === 'escape') goBack();
      else return false;
      return true;
    },
    onButton: {
      A: clickFocused,
      START: clickFocused,
      B: goBack,
      SELECT: goBack,
      UP: focusPrevious,
      LEFT: focusPrevious,
      DOWN: focusNext,
      RIGHT: focusNext,
    },
  });

  const buttonProps = (index: number, action: () => void) => ({
    type: 'button' as const,
    ref: (element: HTMLButtonElement | null) => {
      buttonsRef.current[index] = element;
    },
    onFocus: () => {
      focusedIndexRef.current = index;
    },
    onClick: () => run(action),
  });

  return (
    <div
      role="dialog"
      aria-label="Grimório & Opções"
      inert={isWindowOpen}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
      }}
      className="fixed inset-0 z-40 bg-[#0E0B10] text-[#E8E2D4] select-none"
    >
      <div className="h-full overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-md px-4 py-4 flex flex-col gap-2">
          <h2 className="h-12 flex items-center justify-center text-center font-cinzel font-bold text-lg text-[#e8c25e]">
            GRIMÓRIO & OPÇÕES
          </h2>
          {items.map((item, index) => (
            <button
              key={index}
              {...buttonProps(index, item.action)}
              aria-label={item.ariaLabel}
              className={`w-full min-h-[48px] shrink-0 px-4 py-2 rounded border border-[#6b5a3a] bg-black/60 hover:bg-[#24170d] font-pixel text-xs text-[#E8E2D4] cursor-pointer touch-manipulation ${FOCUS_RING}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <button
        {...buttonProps(closeIndex, onBack)}
        aria-label="Fechar"
        className={`absolute top-4 right-4 w-12 h-12 flex items-center justify-center rounded border border-[#6b5a3a] bg-black/60 hover:bg-[#24170d] text-[#E8E2D4] cursor-pointer touch-manipulation ${FOCUS_RING}`}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
};
