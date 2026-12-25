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

/** Coluna esquerda: CONTINUAR, CAMPANHA e ARCADE. */
const PLAY_COUNT = 3;

const FOCUS_RING = 'outline-2 outline-transparent hover:outline-[#f0d8a8] focus:outline-[#f0d8a8]';
const BUTTON_BASE = `w-full shrink-0 px-3 py-2 rounded border font-pixel text-xs cursor-pointer touch-manipulation ${FOCUS_RING}`;
const PLAY_STYLE = `${BUTTON_BASE} min-h-[56px] border-[#D4AF37] bg-[#8C1F22] text-[#FFF1D6]`;
const ITEM_STYLE = `${BUTTON_BASE} min-h-[48px] border-[#6b5a3a] bg-[#17131A] text-[#E8E2D4]`;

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

  const renderItem = (item: MenuItem, index: number) => (
    <button
      key={index}
      {...buttonProps(index, item.action)}
      aria-label={item.ariaLabel}
      className={index < PLAY_COUNT ? PLAY_STYLE : ITEM_STYLE}
    >
      {item.label}
    </button>
  );

  return (
    <div
      role="dialog"
      aria-label="Grimório & Opções"
      inert={isWindowOpen}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
      }}
      className="fixed inset-0 z-40 flex flex-col gap-2 bg-[#0E0B10] text-[#E8E2D4] select-none pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]"
    >
      <h2 className="h-12 shrink-0 px-14 flex items-center justify-center text-center font-cinzel font-bold text-lg text-[#E8C25E]">
        GRIMÓRIO & OPÇÕES
      </h2>
      <div className="mx-auto w-full max-w-3xl flex-1 min-h-0 grid grid-cols-2 grid-rows-[minmax(0,1fr)] gap-3">
        <div className="flex flex-col gap-2 p-1">{items.slice(0, PLAY_COUNT).map(renderItem)}</div>
        <div className="min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2 p-1">
          {items.slice(PLAY_COUNT).map((item, offset) => renderItem(item, PLAY_COUNT + offset))}
        </div>
      </div>
      {/* Último no DOM para manter a ordem de foco; desenhado no canto do cabeçalho. */}
      <button
        {...buttonProps(closeIndex, onBack)}
        aria-label="Fechar"
        className={`absolute top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))] w-12 h-12 flex items-center justify-center rounded border border-[#6b5a3a] bg-[#17131A] text-[#E8E2D4] cursor-pointer touch-manipulation ${FOCUS_RING}`}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
};
