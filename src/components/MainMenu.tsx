import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { soundEngine } from '../utils/soundEngine';
import Phaser from 'phaser';
import { useGameStore } from '../store/gameStore';
import { TitleScene, BASE_W, BASE_H } from '../game/scenes/TitleScene';
import { StartScreen } from './menu/StartScreen';
import { TitleMenu } from './menu/TitleMenu';

interface MainMenuProps {
  onStartCampaign: () => void;
  onStartArcade: () => void;
  onContinueGame: () => void;
  onOpenSettings: () => void;
  onOpenHighScores: () => void;
  onOpenAchievements: () => void;
  onOpenTalents?: () => void;
  onOpenBestiary?: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  /** Aviso "Recomeçar Campanha", que vive no App e não na store. */
  isCampaignConfirmOpen: boolean;
}

/** B fecha as janelas que não tratam gamepad; as demais tratam o próprio B. */
function closeWindowWithoutGamepad(): void {
  const store = useGameStore.getState();
  if (store.isSoundTestOpen) store.setSoundTestOpen(false);
  else if (store.isHighScoresOpen) store.setHighScoresOpen(false);
  else if (store.isSettingsOpen) store.setSettingsOpen(false);
  else return;
  soundEngine.playButtonClick();
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onStartCampaign,
  onStartArcade,
  onContinueGame,
  onOpenSettings,
  onOpenHighScores,
  onOpenAchievements,
  onOpenBestiary,
  onOpenTalents,
  isMuted,
  onToggleMute,
  isCampaignConfirmOpen,
}) => {
  const { setBestiaryOpen, setTalentsOpen, setSoundTestOpen } = useGameStore.getState();
  const hasStoreWindow = useGameStore(
    (s) =>
      s.isSettingsOpen ||
      s.isHighScoresOpen ||
      s.isAchievementsOpen ||
      s.isTalentsOpen ||
      s.isBestiaryOpen ||
      s.isInventoryOpen ||
      s.isPrestigeOpen ||
      s.isObservabilityOpen ||
      s.isSoundTestOpen,
  );
  const isWindowOpen = hasStoreWindow || isCampaignConfirmOpen;
  const [screen, setScreen] = useState<'start' | 'menu'>('start');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Só a arte: textos, botões e input ficam no React por cima.
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: BASE_W,
      height: BASE_H,
      backgroundColor: "#0b0a09",
      pixelArt: true,
      roundPixels: true,
      audio: {
        noAudio: true,
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [TitleScene],
    });

    return () => game.destroy(true);
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="relative w-full h-full min-h-screen bg-[#0b0a09] flex items-center justify-center overflow-hidden select-none"
    >
      {/* 1. Arte animada do título (canvas Phaser) */}
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full flex items-center justify-center z-0"
      />

      {/* 2. Etiqueta do jogo */}
      <div className="absolute top-4 left-4 z-20 pointer-events-none">
        <div className="flex items-center gap-2 bg-black/80 px-3 py-1.5 rounded border border-[#3a2d1d] shadow-sm">
          <ShieldAlert className="w-4 h-4 text-red-500 animate-pulse" />
          <span className="text-xs font-pixel text-[#a88d5b]">BLOODMAGE 1995</span>
        </div>
      </div>

      {/* 3. Convite ou menu */}
      {screen === 'start' ? (
        <StartScreen
          isWindowOpen={isWindowOpen}
          onOpenMenu={() => {
            soundEngine.playButtonClick();
            setScreen('menu');
          }}
          onStartCampaign={onStartCampaign}
          onStartArcade={onStartArcade}
          onCloseWindow={closeWindowWithoutGamepad}
        />
      ) : (
        <TitleMenu
          isWindowOpen={isWindowOpen}
          isMuted={isMuted}
          onContinueGame={onContinueGame}
          onStartCampaign={onStartCampaign}
          onStartArcade={onStartArcade}
          onOpenTalents={onOpenTalents ?? (() => setTalentsOpen(true))}
          onOpenBestiary={onOpenBestiary ?? (() => setBestiaryOpen(true))}
          onOpenAchievements={onOpenAchievements}
          onOpenHighScores={onOpenHighScores}
          onOpenSettings={onOpenSettings}
          onOpenSoundTest={() => setSoundTestOpen(true)}
          onToggleMute={onToggleMute}
          onBack={() => setScreen('start')}
          onCloseWindow={closeWindowWithoutGamepad}
        />
      )}
    </motion.div>
  );
};
