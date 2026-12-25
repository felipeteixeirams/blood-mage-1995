import { useEffect, useRef } from 'react';

/** Índices do Standard Gamepad usados no título. */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  SELECT: 8,
  START: 9,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
} as const;

export type PadButton = keyof typeof PAD;

const PAD_BUTTONS = Object.keys(PAD) as PadButton[];

interface TitleInputOptions {
  isWindowOpen: boolean;
  /** Trata a tecla e devolve `true` se a consumiu. Não é chamada com janela aberta. */
  onKey: (e: KeyboardEvent) => boolean;
  /** Ação de cada botão na borda de descida. Não é chamada com janela aberta. */
  onButton: Partial<Record<PadButton, () => void>>;
  /** B com janela aberta. */
  onCloseWindow: () => void;
}

export const hasModifier = (e: KeyboardEvent): boolean => e.ctrlKey || e.altKey || e.metaKey;

/** Teclado e gamepad de uma tela do título, enquanto ela estiver montada. */
export function useTitleInput(options: TitleInputOptions): void {
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const { isWindowOpen, onKey } = optionsRef.current;
      if (isWindowOpen) return;
      if (onKey(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (e.repeat) {
        // Tecla segurada desde a tela anterior: nem atalho da App, nem clique nativo no botão focado.
        e.stopImmediatePropagation();
        if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
      }
    };

    // Um botão já segurado quando a tela aparece só vale depois de solto.
    const wasPressed = new Set<PadButton>(PAD_BUTTONS);
    let windowWasOpen = false;
    let frame = 0;

    const poll = () => {
      // Antes das ações: uma delas pode desmontar a tela e cancelar este quadro.
      frame = requestAnimationFrame(poll);

      const { isWindowOpen, onButton, onCloseWindow } = optionsRef.current;
      // Janela fechada neste mesmo quadro: o botão que a fechou não vale para o título.
      const ignoreButtons = isWindowOpen || windowWasOpen;
      windowWasOpen = isWindowOpen;

      const gamepad = navigator.getGamepads?.()[0];
      if (!gamepad?.connected) return;

      let action: (() => void) | undefined;
      for (const button of PAD_BUTTONS) {
        const pressed = gamepad.buttons[PAD[button]]?.pressed ?? false;
        if (!pressed) {
          wasPressed.delete(button);
        } else if (!wasPressed.has(button)) {
          wasPressed.add(button);
          if (!ignoreButtons) action ??= onButton[button];
          else if (isWindowOpen && button === 'B') action ??= onCloseWindow;
        }
      }
      action?.();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    frame = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      cancelAnimationFrame(frame);
    };
  }, []);
}
