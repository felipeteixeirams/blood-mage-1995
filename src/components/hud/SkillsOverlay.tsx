import React from 'react';
import {
  Flame, HeartPulse, Shield, Sword, CircleDot, Zap, Lock, Activity, Skull, Wind,
} from 'lucide-react';
import { PlayerStats, SpellConfig } from '../../types/game';
import spellsData from '../../data/spells.json';
import { useGameStore } from '../../store/gameStore';
import { SkillPresetEditor } from './SkillPresetEditor';
import { soundEngine } from '../../utils/soundEngine';
import { CombatFeel } from '../../game/systems/CombatFeel';
import { getSpellBloodCost } from '../../utils/spellCost';

type SkillKey = 'nova' | 'syphon' | 'bone_shield' | 'crimson_scythe' | 'blood_ritual_circle' | 'hemomancy_beam' | 'blood_tendrils' | 'corpse_burst';

const SPELL_TO_SKILLKEY: Record<string, SkillKey> = {
  hellfire_nova: 'nova',
  syphon_soul: 'syphon',
  bone_shield: 'bone_shield',
  crimson_scythe: 'crimson_scythe',
  blood_ritual_circle: 'blood_ritual_circle',
  hemomancy_beam: 'hemomancy_beam',
  blood_tendrils: 'blood_tendrils',
  corpse_burst: 'corpse_burst',
};

const ICON_MAP: Record<string, React.ElementType> = {
  flame: Flame,
  'heart-pulse': HeartPulse,
  shield: Shield,
  sword: Sword,
  'circle-dot': CircleDot,
  zap: Zap,
  activity: Activity,
  skull: Skull,
};

const COLOR_ACTIVE: Record<string, string> = {
  hellfire_nova: 'bg-emerald-950/80 border-emerald-600 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.35)]',
  syphon_soul: 'bg-purple-950/80 border-purple-600 text-purple-300 shadow-[0_0_12px_rgba(147,51,234,0.35)]',
  bone_shield: 'bg-zinc-900/80 border-[#b8860b]/60 text-amber-200 shadow-[0_0_12px_rgba(184,134,11,0.25)]',
  crimson_scythe: 'bg-red-950/80 border-red-700 text-red-300 shadow-[0_0_12px_rgba(239,68,68,0.4)]',
  blood_ritual_circle: 'bg-rose-950/80 border-rose-700 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.4)]',
  hemomancy_beam: 'bg-orange-950/80 border-orange-600 text-orange-200 shadow-[0_0_12px_rgba(251,146,60,0.4)]',
  blood_tendrils: 'bg-red-950/80 border-red-600 text-red-200 shadow-[0_0_12px_rgba(220,38,38,0.4)]',
  corpse_burst: 'bg-rose-950/90 border-rose-800 text-rose-200 shadow-[0_0_12px_rgba(153,27,27,0.5)]',
};

type ButtonSize = 'small' | 'medium' | 'large';

/** Tamanhos fixos, iguais em qualquer largura de tela. */
const SIZE_STYLE: Record<ButtonSize, { px: number; button: string; icon: string; cooldownText: string }> = {
  small: { px: 48, button: 'w-12 h-12 text-[7.5px]', icon: 'w-5 h-5', cooldownText: 'text-[11px]' },
  medium: { px: 56, button: 'w-14 h-14 text-[8.5px]', icon: 'w-6 h-6', cooldownText: 'text-[11px]' },
  large: { px: 96, button: 'w-24 h-24 text-xs', icon: 'w-10 h-10', cooldownText: 'text-[16px]' },
};

/** Arco padrão, em px a partir do canto inferior do lado das skills (índice = posição no preset). */
const ARC_SLOTS = [
  { side: 0, bottom: 0 },
  { side: 131, bottom: 84 },
  { side: 84, bottom: 131 },
  { side: 20, bottom: 148 },
];
const DASH_SLOT = { side: 144, bottom: 16 };

/** Até esta altura o arco padrão encolhe para não cobrir o topo do HUD. */
const SHORT_SCREEN_MAX_HEIGHT = 359;

const readViewport = () => ({ width: window.innerWidth, height: window.innerHeight });

interface SkillsOverlayProps {
  stats: PlayerStats;
  onSkillClick: (skillKey: SkillKey) => void;
  getCooldownRemaining: (spellId: string) => number;
}

export const SkillsOverlay: React.FC<SkillsOverlayProps> = ({
  stats,
  onSkillClick,
  getCooldownRemaining,
}) => {
  const { skillPreset, isEditingHUD, settings, updateSettings, dashCooldownMs, dashCooldownMaxMs, activeModifiers, getRelicModifiers } = useGameStore();
  const { spellCostDiscount } = getRelicModifiers();
  const typedSpells = spellsData as Record<string, SpellConfig>;

  const [viewport, setViewport] = React.useState(readViewport);
  React.useEffect(() => {
    const onResize = () => setViewport(readViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Maior recarga restante vista por magia na recarga atual: base do leque (já vem com as reduções).
  const cooldownPeakRef = React.useRef<Record<string, number>>({});

  const arcPosition = ({ side, bottom }: { side: number; bottom: number }): React.CSSProperties =>
    settings.leftHandedMode
      ? { position: 'absolute', bottom, left: side }
      : { position: 'absolute', bottom, right: side };

  const dragStateRef = React.useRef({
    spellId: '',
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    active: false,
    hasDragged: false
  });

  // HUD layout edit drag reference
  const editDragRef = React.useRef({
    spellId: '',
    offsetX: 0,
    offsetY: 0,
    active: false
  });

  const checkIsLocked = (spellId: string): boolean => {
    return !useGameStore.getState().isCampaignSpellUnlocked(spellId);
  };

  const getBloodCost = (spell: SpellConfig): number => getSpellBloodCost(spell, { activeModifiers, spellCostDiscount });

  const checkCanCast = (spellId: string): boolean => {
    const spell = typedSpells[spellId];
    if (!spell) return false;
    if (checkIsLocked(spellId)) return false;
    if (getCooldownRemaining(spellId) > 0) return false;
    if (stats.hp < getBloodCost(spell)) return false;
    return true;
  };

  // Padrão: o primeiro do preset (ataque principal) é grande, os demais médios.
  const defaultSize = (spellId: string): ButtonSize => (skillPreset.indexOf(spellId) === 0 ? 'large' : 'medium');

  const setButtonSize = (spellId: string, size: ButtonSize) => {
    const currentLayout = settings.hudLayout || {};
    const currentItem = currentLayout[spellId] || { x: window.innerWidth - 120, y: window.innerHeight - 120, size: defaultSize(spellId) };
    updateSettings({
      ...settings,
      hudLayout: {
        ...currentLayout,
        [spellId]: {
          ...currentItem,
          size
        }
      }
    });
  };

  const handleEditPointerDown = (e: React.PointerEvent<HTMLButtonElement>, spellId: string) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    editDragRef.current = {
      spellId,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      active: true
    };
  };

  const handleEditPointerMove = (e: React.PointerEvent<HTMLButtonElement>, spellId: string) => {
    const d = editDragRef.current;
    if (!d.active || d.spellId !== spellId) return;

    const x = e.clientX - d.offsetX;
    const y = e.clientY - d.offsetY;

    const currentLayout = settings.hudLayout || {};
    const currentItem = currentLayout[spellId] || { x, y, size: defaultSize(spellId) };

    updateSettings({
      ...settings,
      hudLayout: {
        ...currentLayout,
        [spellId]: {
          ...currentItem,
          x,
          y
        }
      }
    });
  };

  const handleEditPointerUp = (e: React.PointerEvent<HTMLButtonElement>, spellId: string) => {
    const d = editDragRef.current;
    if (!d.active || d.spellId !== spellId) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    d.active = false;
  };

  const renderSkill = (spellId: string) => {
    const spell = typedSpells[spellId];
    if (!spell) return null;

    const skillKey = SPELL_TO_SKILLKEY[spellId];
    if (!skillKey) return null;

    const cd = getCooldownRemaining(spellId);
    const isLocked = checkIsLocked(spellId);
    const canCast = checkCanCast(spellId);
    const bloodCost = getBloodCost(spell);
    const Icon = ICON_MAP[spell.icon] || Flame;
    const activeCls = COLOR_ACTIVE[spellId] || 'bg-gray-900 border-gray-600 text-gray-300';

    const cdPeak = cd > 0 ? Math.max(cd, cooldownPeakRef.current[spellId] ?? 0) : 0;
    cooldownPeakRef.current[spellId] = cdPeak;
    const cdPct = cd > 0 ? cd / cdPeak : 0;

    // Layout values
    const layout = settings.hudLayout?.[spellId];

    // Find index in preset to determine default arc position
    const presetIndex = skillPreset.indexOf(spellId);

    const size: ButtonSize = layout?.size ?? defaultSize(spellId);
    const { px, button: sizeClasses, icon: iconSize, cooldownText } = SIZE_STYLE[size];

    const arcSlot = ARC_SLOTS[presetIndex];
    // Posição salva: só limitada à tela na exibição, sem regravar.
    const positionStyle: React.CSSProperties = layout
      ? {
          position: 'fixed',
          left: Math.max(0, Math.min(layout.x, viewport.width - px)),
          top: Math.max(0, Math.min(layout.y, viewport.height - px)),
          zIndex: 100,
        }
      : { ...(arcSlot ? arcPosition(arcSlot) : { position: 'relative' }), zIndex: 100 };

    if (isEditingHUD) {
      return (
        <button
          key={spellId}
          onPointerDown={(e) => handleEditPointerDown(e, spellId)}
          onPointerMove={(e) => handleEditPointerMove(e, spellId)}
          onPointerUp={(e) => handleEditPointerUp(e, spellId)}
          className={`absolute border-2 border-dashed border-[#b8860b] bg-[#1e1713] text-[#e8c76a] flex flex-col items-center justify-center gap-0.5 select-none cursor-move rounded-full ${sizeClasses}`}
          style={positionStyle}
        >
          <Icon className={iconSize} />
          <span className="text-[6px] font-pixel block font-sans">MOVER</span>

          {/* Size picker */}
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 flex gap-1 bg-[#0c0a09] border border-[#b8860b]/60 p-0.5 rounded shadow z-50 pointer-events-auto">
            <span
              onClick={(e) => { e.stopPropagation(); setButtonSize(spellId, 'small'); }}
              className={`px-1 text-[8px] cursor-pointer hover:text-white ${size === 'small' ? 'text-[#e8c76a] font-bold' : 'text-gray-500'}`}
            >
              S
            </span>
            <span
              onClick={(e) => { e.stopPropagation(); setButtonSize(spellId, 'medium'); }}
              className={`px-1 text-[8px] cursor-pointer hover:text-white ${size === 'medium' ? 'text-[#e8c76a] font-bold' : 'text-gray-500'}`}
            >
              M
            </span>
            <span
              onClick={(e) => { e.stopPropagation(); setButtonSize(spellId, 'large'); }}
              className={`px-1 text-[8px] cursor-pointer hover:text-white ${size === 'large' ? 'text-[#e8c76a] font-bold' : 'text-gray-500'}`}
            >
              L
            </span>
          </div>
        </button>
      );
    }

    if (isLocked) {
      return (
        <button
          key={spellId}
          onPointerDown={(e) => {
            e.stopPropagation();
            CombatFeel.triggerVibration('cooldown_warning');
          }}
          className={`absolute rounded-full border-2 border-dashed border-gray-800 bg-black/70
            flex flex-col items-center justify-center gap-0.5 grayscale opacity-60
            cursor-not-allowed touch-manipulation select-none ${sizeClasses}`}
          style={positionStyle}
          title="Feitiço não descoberto"
          aria-label={`${spell.name} (bloqueado)`}
        >
          <Lock className={`${iconSize} text-gray-500 drop-shadow-[1px_1px_2px_rgba(0,0,0,0.9)]`} />
          <span className="text-[7px] font-pixel text-gray-500 font-bold leading-none">???</span>
        </button>
      );
    }

    return (
      <button
        key={spellId}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.nativeEvent?.stopImmediatePropagation?.();
          if (!canCast) {
            if (cd > 0) {
              CombatFeel.triggerVibration('cooldown_warning');
            }
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          dragStateRef.current = {
            spellId,
            startX: e.clientX,
            startY: e.clientY,
            currentX: e.clientX,
            currentY: e.clientY,
            active: true,
            hasDragged: false
          };
          // Comando tipado via store — ver docs/architecture/state-management.md
          useGameStore.getState().setDragAim({ spellId, phase: 'start', dx: 0, dy: 0, isDrag: false });
        }}
        onPointerMove={(e) => {
          const d = dragStateRef.current;
          if (!d.active || d.spellId !== spellId) return;
          const dx = e.clientX - d.startX;
          const dy = e.clientY - d.startY;
          if (Math.hypot(dx, dy) > 15) {
            d.hasDragged = true;
          }
          d.currentX = e.clientX;
          d.currentY = e.clientY;
          useGameStore.getState().setDragAim({ spellId, phase: 'move', dx, dy, isDrag: d.hasDragged });
        }}
        onPointerUp={(e) => {
          const d = dragStateRef.current;
          if (!d.active || d.spellId !== spellId) return;
          e.currentTarget.releasePointerCapture(e.pointerId);
          d.active = false;
          const dx = d.currentX - d.startX;
          const dy = d.currentY - d.startY;

          useGameStore.getState().setDragAim({ spellId, phase: 'end', dx, dy, isDrag: d.hasDragged });

          if (!d.hasDragged) {
            soundEngine.playButtonClick();
            onSkillClick(skillKey);
          }
        }}
        onPointerCancel={(e) => {
          const d = dragStateRef.current;
          if (!d.active || d.spellId !== spellId) return;
          e.currentTarget.releasePointerCapture(e.pointerId);
          d.active = false;
          useGameStore.getState().setDragAim({ spellId, phase: 'end', dx: 0, dy: 0, isDrag: false });
        }}
        className={`absolute rounded-full border-2 flex flex-col items-center justify-center gap-0.5
          transition-all active:scale-95 cursor-pointer touch-manipulation select-none
          ${!canCast
            ? 'bg-black/80 border-gray-900 text-gray-700 opacity-50'
            : `${activeCls} hover:brightness-110`
          } ${sizeClasses}`}
        style={positionStyle}
        title={`${spell.name}: ${spell.description}`}
        aria-label={spell.name}
      >
        {/* Stone-carved icon overlay feel */}
        <Icon className={`${iconSize} drop-shadow-[1px_1px_2px_rgba(0,0,0,0.9)]`} />

        {bloodCost > 0 && (
          <span className="text-[7px] font-pixel text-red-400 font-bold leading-none">-{bloodCost} HP</span>
        )}

        {/* Cooldown overlay */}
        {cd > 0 && (
          <>
            <div
              className="absolute inset-0 rounded-full"
              style={{
                background: `conic-gradient(rgba(0,0,0,0.78) ${cdPct * 360}deg, transparent ${cdPct * 360}deg)`,
              }}
            />
            <span className={`absolute inset-0 flex items-center justify-center font-pixel ${cooldownText} text-[#e8c76a] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,1)]`}>
              {(cd / 1000).toFixed(1)}s
            </span>
          </>
        )}
      </button>
    );
  };

  const renderDash = () => {
    const isCooling = dashCooldownMs > 0;
    const progress = isCooling ? Math.min(1, dashCooldownMs / dashCooldownMaxMs) : 0;
    const isReady = !isCooling && !stats.isUnconscious;

    return (
      <button
        type="button"
        // pointerdown, não click: o segundo dedo (joystick pressionado) não gera click.
        onPointerDown={(e) => {
          e.stopPropagation();
          e.nativeEvent.stopImmediatePropagation();
          if (!isReady) {
            if (isCooling) CombatFeel.triggerVibration('cooldown_warning');
            return;
          }
          soundEngine.playButtonClick();
          useGameStore.getState().setActiveSkillTrigger('dash');
        }}
        // Na base, ao lado do ataque principal; espelha junto com o arco no modo canhoto.
        className={`w-16 h-16 rounded-full border-2 flex flex-col items-center justify-center gap-0.5
          active:scale-95 cursor-pointer touch-none select-none
          ${isReady ? 'bg-sky-950/80 border-sky-600 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.35)]' : 'bg-black/80 border-gray-900 text-gray-600'}`}
        style={{ ...arcPosition(DASH_SLOT), zIndex: 100 }}
        title="Esquiva"
        aria-label={isCooling ? 'Esquiva (recarregando)' : 'Esquiva'}
      >
        <Wind className="w-7 h-7 drop-shadow-[1px_1px_2px_rgba(0,0,0,0.9)]" />
        <span className="text-[7px] font-pixel font-bold leading-none">ESQUIVA</span>
        {isCooling && (
          <>
            <div
              data-testid="dash-cooldown-ring"
              data-progress={progress.toFixed(2)}
              className="absolute inset-0 rounded-full"
              style={{
                background: `conic-gradient(rgba(0,0,0,0.78) ${progress * 360}deg, transparent ${progress * 360}deg)`,
              }}
            />
            <span className="absolute inset-0 flex items-center justify-center font-pixel text-[11px] text-[#e8c76a] font-bold drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
              {(dashCooldownMs / 1000).toFixed(1)}s
            </span>
          </>
        )}
      </button>
    );
  };

  const slots = [...skillPreset, ...Array(Math.max(0, 4 - skillPreset.length)).fill(null)];

  // Com layout salvo não há transform: ele quebraria o `position: fixed` dos botões.
  const hasSavedLayout = Object.keys(settings.hudLayout ?? {}).length > 0;
  const arcScale: React.CSSProperties | undefined =
    !hasSavedLayout && viewport.height <= SHORT_SCREEN_MAX_HEIGHT
      ? { transform: 'scale(0.85)', transformOrigin: settings.leftHandedMode ? 'bottom left' : 'bottom right' }
      : undefined;

  return (
    <div className="flex flex-col items-end gap-2 pointer-events-auto">
      {/* Painel "Skills no HUD", aberto pela pausa; fora do modo de edição */}
      {!isEditingHUD && <SkillPresetEditor />}

      {/* Arc layout container */}
      <div data-testid="skill-arc" className="relative w-52 h-52" style={arcScale}>
        {!isEditingHUD && renderDash()}
        {slots.map((spellId, idx) => {
          if (spellId) {
            return renderSkill(spellId);
          }
          
          // Slot vazio segue o mesmo tamanho e a mesma posição do arco
          return (
            <div
              key={`empty-${idx}`}
              data-testid={`empty-slot-${idx}`}
              className={`rounded-full border-2 border-dashed border-gray-800 bg-black/35 flex items-center justify-center text-gray-700 font-bold ${SIZE_STYLE[idx === 0 ? 'large' : 'medium'].button}`}
              style={arcPosition(ARC_SLOTS[idx])}
            >
              +
            </div>
          );
        })}
      </div>
    </div>
  );
};
