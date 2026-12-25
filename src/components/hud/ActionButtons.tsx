import React from 'react';
import { Pause } from 'lucide-react';

export interface ActionButtonsProps {
  onPauseToggle: () => void;
}

/** Botão único do combate; inventário, talentos e o resto abrem pelo `PauseMenu`. */
export const ActionButtons: React.FC<ActionButtonsProps> = ({ onPauseToggle }) => (
  <button
    className="w-12 h-12 shrink-0 bg-[#0c0a09]/95 border-2 border-[#b8860b] text-white hover:bg-[#1c140e] shadow-[2px_2px_4px_rgba(0,0,0,0.8)] transition active:scale-95 cursor-pointer touch-manipulation select-none pointer-events-auto flex items-center justify-center"
    onPointerDown={(e) => {
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
    }}
    onClick={onPauseToggle}
    title="Pausar"
    aria-label="Pausar"
  >
    <Pause size={20} />
  </button>
);
