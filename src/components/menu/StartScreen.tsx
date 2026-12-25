import React, { useRef } from 'react';
import { BASE_H, BASE_W } from '../../game/scenes/TitleScene';
import { hasModifier, useTitleInput } from './useTitleInput';

interface StartScreenProps {
  isWindowOpen: boolean;
  onOpenMenu: () => void;
  onStartCampaign: () => void;
  onStartArcade: () => void;
  onCloseWindow: () => void;
}

const IGNORED_KEYS = /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|F([1-9]|1[0-2]))$/;

/** Área que o canvas da TitleScene ocupa (Scale.FIT), para o convite acompanhar a arte. */
const ART_WIDTH = `min(100vw, calc(100vh * ${BASE_W} / ${BASE_H}))`;

export const StartScreen: React.FC<StartScreenProps> = ({
  isWindowOpen,
  onOpenMenu,
  onStartCampaign,
  onStartArcade,
  onCloseWindow,
}) => {
  // O `click` do gesto que pulou o Splash pode cair aqui sem o `pointerdown`.
  const pressedRef = useRef(false);

  useTitleInput({
    isWindowOpen,
    onCloseWindow,
    onKey: (e) => {
      if (e.repeat || hasModifier(e) || IGNORED_KEYS.test(e.key)) return false;
      onOpenMenu();
      return true;
    },
    onButton: {
      A: onOpenMenu,
      Y: onOpenMenu,
      SELECT: onOpenMenu,
      START: onStartCampaign,
      X: onStartArcade,
    },
  });

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        pressedRef.current = true;
      }}
      onClick={() => {
        const pressed = pressedRef.current;
        pressedRef.current = false;
        if (pressed && !isWindowOpen) onOpenMenu();
      }}
      className="absolute inset-0 z-10 w-full h-full flex items-center justify-center cursor-pointer touch-manipulation outline-none"
    >
      <span className="relative block" style={{ width: ART_WIDTH, aspectRatio: `${BASE_W} / ${BASE_H}` }}>
        <span
          className="absolute inset-x-0 top-[79.6%] -translate-y-1/2 text-center font-mono font-bold text-[#f0d8a8] animate-pulse"
          style={{ fontSize: `max(14px, calc(${ART_WIDTH} * 0.023))`, textShadow: '0 3px 0 #2a0808' }}
        >
          PRESSIONE PARA INICIAR
        </span>
      </span>
    </button>
  );
};
