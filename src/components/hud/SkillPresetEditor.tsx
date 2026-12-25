import React, { useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import {
  Flame, HeartPulse, Shield, Sword, CircleDot, Zap,
} from 'lucide-react';
import { SpellConfig } from '../../types/game';
import spellsData from '../../data/spells.json';
import { useGameStore } from '../../store/gameStore';
import { soundEngine } from '../../utils/soundEngine';
import { useGamepadUINavigation } from '../../hooks/useGamepadUINavigation';

const ICON_MAP: Record<string, React.ElementType> = {
  flame: Flame,
  'heart-pulse': HeartPulse,
  shield: Shield,
  sword: Sword,
  'circle-dot': CircleDot,
  zap: Zap,
};

const COLOR_MAP: Record<string, string> = {
  hellfire_nova: 'border-emerald-500 text-emerald-300',
  syphon_soul: 'border-purple-500 text-purple-300',
  bone_shield: 'border-slate-300 text-slate-200',
  crimson_scythe: 'border-red-500 text-red-300',
  blood_ritual_circle: 'border-rose-500 text-rose-300',
  hemomancy_beam: 'border-orange-400 text-orange-300',
};

const MAX_SLOTS = 4;
const ALL_SKILLS = Object.keys(spellsData).filter(id => id !== 'blood_bolt');

export const SkillPresetEditor: React.FC = () => {
  const { skillPreset, setSkillPreset, isSkillEditorOpen: open, setSkillEditorOpen } = useGameStore();
  const panelRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setSkillEditorOpen(false), [setSkillEditorOpen]);

  useGamepadUINavigation({ containerRef: panelRef, isActive: open, onClose: close, startClicks: false });

  // Desmontar fecha o painel: ele não reabre quando o HUD volta.
  useEffect(() => () => setSkillEditorOpen(false), [setSkillEditorOpen]);

  const toggle = (spellId: string) => {
    soundEngine.playButtonClick();
    if (skillPreset.includes(spellId)) {
      setSkillPreset(skillPreset.filter(id => id !== spellId));
    } else if (skillPreset.length < MAX_SLOTS) {
      setSkillPreset([...skillPreset, spellId]);
    }
  };

  const typedSpells = spellsData as Record<string, SpellConfig>;

  if (!open) return null;

  // No `body`: dentro do cluster de skills o painel herdaria a opacidade dos
  // controles e ficaria sob o minimapa e a zona do joystick.
  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent?.stopImmediatePropagation?.();
      }}
    >
      <div
        ref={panelRef}
        className="w-52 max-h-full overflow-y-auto touch-pan-y bg-[#130b10]/97 border-2 border-amber-800/80 rounded-xl p-3 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] font-pixel text-amber-400">SKILLS NO HUD ({skillPreset.length}/{MAX_SLOTS})</span>
          <button onClick={close} aria-label="Fechar" className="text-gray-500 hover:text-white cursor-pointer"><X size={12} /></button>
        </div>

        <div className="flex flex-col gap-1.5">
          {ALL_SKILLS.map(spellId => {
            const spell = typedSpells[spellId];
            if (!spell) return null;
            const selected = skillPreset.includes(spellId);
            const blocked = !selected && skillPreset.length >= MAX_SLOTS;
            const IconComp = ICON_MAP[spell.icon] || Flame;
            const colorClass = COLOR_MAP[spellId] || 'border-gray-500 text-gray-300';

            return (
              <button
                key={spellId}
                onClick={() => toggle(spellId)}
                disabled={blocked}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left transition-all cursor-pointer
                  ${selected
                    ? `${colorClass} bg-black/60`
                    : blocked
                      ? 'border-gray-800 text-gray-600 opacity-50 cursor-not-allowed'
                      : 'border-gray-700/60 text-gray-400 hover:border-gray-500'
                  }`}
              >
                <IconComp size={13} />
                <span className="text-[9px] font-pixel flex-1">{spell.name}</span>
                {selected && <Check size={11} className="shrink-0 text-emerald-400" />}
              </button>
            );
          })}
        </div>

        <p className="text-[8px] font-retro text-gray-600 mt-2 text-center">
          Toque para selecionar / remover
        </p>
      </div>
    </div>,
    document.body
  );
};
