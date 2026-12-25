import React from 'react';
import { PlayerStats } from '../../types/game';
import { useGameStore } from '../../store/gameStore';

interface GameStatsProps {
  stats: PlayerStats;
}

const BIOME_NAMES: Record<string, string> = {
  fosso_chagas: 'FOSSO DAS CHAGAS',
  catacumbas_martires: 'CATACUMBAS DOS MÁRTIRES',
  santuario_sangue: 'SANTUÁRIO DE SANGUE',
};

export const GameStats: React.FC<GameStatsProps> = ({ stats }) => {
  const { currentBiome, bloodCrystals, minimapRooms, settings } = useGameStore();
  // Com o minimapa na tela, o andar está no cabeçalho dele.
  const hasMinimap = settings.minimapVisible && minimapRooms.length > 0;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="bg-[#0c0a09]/80 border border-[#b8860b]/30 px-2 py-1 max-w-[110px] text-right font-pixel text-[8px] leading-snug backdrop-blur shadow-[2px_2px_8px_rgba(0,0,0,0.85)] flex flex-col items-end gap-0.5">
      <span className="text-[#e8c76a] font-bold">{BIOME_NAMES[currentBiome] || 'CALABOUÇO'}</span>
      {!hasMinimap && <span className="text-[7px] text-[#e8c76a]">PISO {stats.floorDepth || 1}</span>}
      <span className="text-rose-300">💎 {bloodCrystals}</span>
      <span className="text-blue-300">{formatTime(stats.timeSurvivedSeconds)}</span>
    </div>
  );
};
