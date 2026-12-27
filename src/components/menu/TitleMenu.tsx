import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import titleLogoUrl from '../../assets/ui/title-logo.png';
import { hasSavedCampaign } from '../../utils/localStorage';
import { soundEngine } from '../../utils/soundEngine';
import { hasModifier, useTitleInput } from './useTitleInput';

export interface TitleMenuProps {
  isWindowOpen: boolean;
  onContinueGame: () => void;
  onStartCampaign: () => void;
  onStartArcade: () => void;
  onOpenTalents: () => void;
  onOpenBestiary: () => void;
  onOpenAchievements: () => void;
  onOpenHighScores: () => void;
  onOpenSettings: () => void;
  onBack: () => void;
  onCloseWindow: () => void;
}

interface MenuItem {
  label: string;
  action: () => void;
}

type List = 'main' | 'grimoire';

const CONTINUE_INDEX = 0;
const CAMPAIGN_INDEX = 1;
/** Posição de GRIMÓRIO na lista principal, para o foco voltar a ele. */
const GRIMOIRE_INDEX = 3;
/** Após trocar de lista, o 2º toque de um toque duplo cai no item novo, no mesmo ponto: é ignorado. */
const SWITCH_GUARD_MS = 350;

/** Gota em pixel art 9x14: cada linha é `[x, largura]`. */
const DROP_ROWS: readonly (readonly [number, number])[] = [
  [4, 1], [4, 1], [3, 3], [3, 3], [2, 5], [2, 5], [1, 7], [1, 7], [0, 9], [0, 9], [0, 9], [1, 7], [2, 5],
];

const BloodDrop: React.FC = () => (
  <svg aria-hidden="true" viewBox="-1 -1 11 15" shapeRendering="crispEdges" className="title-drop">
    {DROP_ROWS.map(([x, width], y) => (
      <rect key={`edge-${y}`} x={x - 1} y={y - 1} width={width + 2} height={3} fill="#170203" />
    ))}
    {DROP_ROWS.map(([x, width], y) => (
      <rect key={y} x={x} y={y} width={width} height={1} fill="#c4161c" />
    ))}
    <rect x={2} y={8} width={1} height={3} fill="#ff9a86" />
  </svg>
);

/** A Press Start 2P desenha "Ó" e "Á" encolhidos: vai a letra sem acento, e o acento é um bloco por CSS. */
const MenuLabel: React.FC<{ label: string }> = ({ label }) => {
  const accent = label.search(/[ÁÓ]/);
  return (
    <span className="title-label">
      <span className="title-text">{label.replace('Ó', 'O').replace('Á', 'A')}</span>
      {accent >= 0 && <span aria-hidden="true" className="title-accent" style={{ left: `${accent + 0.31}em` }} />}
    </span>
  );
};

export const TitleMenu: React.FC<TitleMenuProps> = (props) => {
  const { isWindowOpen, onContinueGame, onStartCampaign, onBack, onCloseWindow } = props;
  // Lido uma vez, ao abrir o menu.
  const [initialIndex] = useState(() => (hasSavedCampaign() ? CONTINUE_INDEX : CAMPAIGN_INDEX));
  const [list, setList] = useState<List>('main');
  const [focusedIndex, setFocusedIndex] = useState(initialIndex);
  const buttonsRef = useRef<(HTMLButtonElement | null)[]>([]);
  const focusedIndexRef = useRef(initialIndex);
  const switchedAtRef = useRef(-Infinity);

  const openList = (next: List, index: number) => {
    switchedAtRef.current = performance.now();
    focusedIndexRef.current = index;
    setFocusedIndex(index);
    setList(next);
  };
  const openGrimoire = () => openList('grimoire', 0);
  const openMain = () => openList('main', GRIMOIRE_INDEX);

  const items: MenuItem[] =
    list === 'main'
      ? [
          { label: 'CONTINUAR', action: onContinueGame },
          { label: 'CAMPANHA', action: onStartCampaign },
          { label: 'ARCADE', action: props.onStartArcade },
          { label: 'GRIMÓRIO', action: openGrimoire },
          { label: 'AJUSTES', action: props.onOpenSettings },
        ]
      : [
          { label: 'TALENTOS', action: props.onOpenTalents },
          { label: 'BESTIÁRIO', action: props.onOpenBestiary },
          { label: 'CONQUISTAS', action: props.onOpenAchievements },
          { label: 'RECORDES', action: props.onOpenHighScores },
          { label: 'VOLTAR', action: openMain },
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
  const goBack = () => run(list === 'grimoire' ? openMain : onBack);

  // Foco ao abrir o menu, ao trocar de lista e ao voltar de uma janela (que o tirou daqui).
  useEffect(() => {
    if (!isWindowOpen) buttonsRef.current[focusedIndexRef.current]?.focus();
  }, [isWindowOpen, list]);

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
      setFocusedIndex(index);
    },
    onClick: (e: React.MouseEvent) => {
      // `detail` 0 é teclado ou gamepad (`click()`), que não têm toque duplo.
      if (e.detail > 0 && performance.now() - switchedAtRef.current < SWITCH_GUARD_MS) return;
      run(action);
    },
  });

  return (
    <div
      role="dialog"
      aria-label="Menu principal"
      inert={isWindowOpen}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
      }}
      className="title-menu fixed inset-0 z-40 select-none"
    >
      <img src={titleLogoUrl} alt="Bloodmage 1995" draggable={false} className="title-logo" />
      <div className="title-list">
        {items.map((item, index) => (
          <button
            // A lista na chave: trocar de lista recria os botões.
            key={`${list}-${index}`}
            {...buttonProps(index, item.action)}
            aria-label={item.label}
            data-focused={index === focusedIndex}
            className="title-item"
          >
            <span className="relative">
              {index === focusedIndex && <BloodDrop />}
              <MenuLabel label={item.label} />
            </span>
          </button>
        ))}
      </div>
      {/* Último no DOM para manter a ordem de foco; desenhado no canto. */}
      <button {...buttonProps(closeIndex, onBack)} aria-label="Fechar" className="title-close">
        <X aria-hidden="true" strokeWidth={5} strokeLinecap="square" className="w-5 h-5" />
      </button>
    </div>
  );
};
