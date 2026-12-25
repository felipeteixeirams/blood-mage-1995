import React, { useEffect, useMemo, useRef } from 'react';
import { motion } from 'motion/react';
import { HighScoreRecord } from '../types/game';
import { soundEngine } from '../utils/soundEngine';
import { buildRecordEntries } from '../utils/recordEntries';
import { useGamepadUINavigation } from '../hooks/useGamepadUINavigation';
import Phaser from 'phaser';
import { RecordsScene, BASE_W, BASE_H } from '../game/scenes/RecordsScene';

interface HighScoresModalProps {
  scores: HighScoreRecord[];
  onClose: () => void;
}

const stopPointer = (e: React.PointerEvent) => {
  e.stopPropagation();
  e.nativeEvent?.stopImmediatePropagation?.();
};

// Linhas em 6% da caixa: cabeçalho e 8 recordes cabem entre 25% e 80% sem rolar.
const CELL = 'h-[6cqh] px-[1cqw] py-0 border-y';

export const HighScoresModal: React.FC<HighScoresModalProps> = ({ scores, onClose }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const artRef = useRef<HTMLDivElement>(null);
  const records = useMemo(() => buildRecordEntries(scores), [scores]);

  useGamepadUINavigation({ containerRef: dialogRef, onClose, startClicks: false });

  useEffect(() => {
    if (!artRef.current) return;

    // Só a arte: textos, botão e input ficam no React por cima.
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: artRef.current,
      width: BASE_W,
      height: BASE_H,
      backgroundColor: "#07080b",
      pixelArt: true,
      roundPixels: true,
      audio: {
        noAudio: true,
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [RecordsScene],
    });

    return () => game.destroy(true);
  }, []);

  return (
    <motion.div
      ref={dialogRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 select-none pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Salão de Recordes do Bloodmage 1995"
      onPointerDown={stopPointer}
    >
      <div
        className="relative shrink-0 aspect-[16/9] shadow-2xl [container-type:size]"
        style={{ width: 'min(100vw - 16px, (100dvh - 16px) * 16 / 9)' }}
      >
        <div ref={artRef} className="absolute inset-0 pointer-events-none" />

        <h2 className="absolute inset-x-0 top-[12%] -translate-y-1/2 text-center font-serif font-bold text-[2.9cqw] leading-none text-[#E8C25E] [text-shadow:0_3px_5px_#000,0_0_3px_#2A1608]">
          SALÃO DOS RECORDES
        </h2>

        <div className="absolute top-[25%] bottom-[20%] left-1/2 -translate-x-1/2 w-[68.75%] overflow-y-auto">
          <table className="w-full border-collapse font-mono text-[clamp(11px,1.7cqw,22px)] leading-none">
            <thead>
              <tr className="h-[6cqh] font-bold text-[#8F8A76]">
                <th className="px-[1cqw] py-0 text-left w-[8%]">#</th>
                <th className="px-[1cqw] py-0 text-left">BRUXO</th>
                <th className="px-[1cqw] py-0 text-center w-[16%]">NÍVEL</th>
                <th className="px-[1cqw] py-0 text-right w-[24%]">PONTOS</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record, i) => {
                const top = i < 3;
                const cell = `${CELL} ${top ? 'border-[#7A1420]' : 'border-[#2A2C33]'}`;
                return (
                  <tr
                    key={i}
                    data-top={top || undefined}
                    className={top ? 'bg-[#1C1218]/90 text-[#F0D8A8]' : 'bg-[#101116]/80 text-[#B9B1A0]'}
                  >
                    <td className={`${cell} border-l font-bold ${top ? 'text-[#E0B34A]' : 'text-[#7F7A6C]'}`}>
                      {i + 1}
                    </td>
                    <td className={`${cell} font-bold`}>{record.name}</td>
                    <td className={`${cell} text-center`}>{record.level}</td>
                    <td className={`${cell} border-r text-right font-bold ${top ? 'text-[#FFDF9A]' : 'text-[#C9A227]'}`}>
                      {record.score.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playButtonClick();
            onClose();
          }}
          className="absolute bottom-[3%] left-1/2 -translate-x-1/2 min-h-12 w-[23%] min-w-40 rounded-[5px] border-[3px] border-[#767A86] bg-[#1A1B21] font-mono font-bold text-[clamp(14px,2cqw,24px)] text-[#DDD0A6] cursor-pointer hover:border-[#E0C25A] hover:bg-[#2A2B33] hover:text-[#FFEEC0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E0C25A]"
        >
          VOLTAR
        </button>
      </div>
    </motion.div>
  );
};
