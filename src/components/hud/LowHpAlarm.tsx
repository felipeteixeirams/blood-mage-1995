import React, { useEffect } from 'react';
import { isSimulationBlocked, selectEffectiveMaxHp, useGameStore } from '../../store/gameStore';
import { CombatFeel } from '../../game/systems/CombatFeel';
import { soundEngine } from '../../utils/soundEngine';

const LOW_HP_RATIO = 0.25;
const BEAT_MS = 1000;

const beat = () => {
  soundEngine.playHeartbeat();
  CombatFeel.triggerVibration('low_hp');
};

/** Alarme de vida baixa: borda vermelha, batimento e vibração. */
export const LowHpAlarm: React.FC = () => {
  const flashesEnabled = useGameStore((s) => s.settings.flashesEnabled);
  const active = useGameStore(
    (s) =>
      s.playerStats.hp > 0 &&
      s.playerStats.hp / selectEffectiveMaxHp(s) <= LOW_HP_RATIO &&
      !s.playerStats.isUnconscious &&
      !s.playerStats.isDefinitivelyDead &&
      !isSimulationBlocked(s)
  );

  useEffect(() => {
    if (!active) return;
    beat();
    const id = setInterval(beat, BEAT_MS);
    return () => clearInterval(id);
  }, [active]);

  if (!active) return null;

  return (
    <div
      data-testid="low-hp-border"
      className="fixed inset-0 pointer-events-none z-[90]"
      style={{
        border: '3px solid #ef4444',
        boxShadow: 'inset 0 0 48px 12px rgba(220,38,38,0.85)',
        ...(flashesEnabled === false
          ? { opacity: 0.7 }
          : { animation: `lowHpPulse ${BEAT_MS}ms ease-in-out infinite` }),
      }}
    />
  );
};
