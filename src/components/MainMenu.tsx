import React, { useEffect, useRef, useState } from 'react';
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
  /** Recebidas do App e sem uso aqui: o som fica nos Ajustes, direto na store. */
  isMuted: boolean;
  onToggleMute: () => void;
  /** Aviso "Recomeçar Campanha", que vive no App e não na store. */
  isCampaignConfirmOpen: boolean;
}

// B fecha as janelas que não tratam gamepad.
// As demais (Recordes e Ajustes inclusive) tratam o próprio B; com os Ajustes
// abertos, o B do Teste de Áudio por cima deles é do SettingsPanel.
function closeWindowWithoutGamepad(): void {
  const store = useGameStore.getState();
  if (!store.isSoundTestOpen || store.isSettingsOpen) return;
  store.setSoundTestOpen(false);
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
  isCampaignConfirmOpen,
}) => {
  const { setBestiaryOpen, setTalentsOpen, setTitleMenuOpen } = useGameStore.getState();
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

  // A TitleScene esconde o logo dela enquanto o menu, que tem o próprio, está aberto.
  useEffect(() => {
    setTitleMenuOpen(screen === 'menu');
    return () => setTitleMenuOpen(false);
  }, [screen, setTitleMenuOpen]);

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
      {/* 1. Arte animada do título (canvas Phaser). Quem centraliza é o `autoCenter`
          do Phaser: centralizar também por flex deslocava a arte para o lado. */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full z-0" />

      {/* 2. Convite ou menu */}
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
          onContinueGame={onContinueGame}
          onStartCampaign={onStartCampaign}
          onStartArcade={onStartArcade}
          onOpenTalents={onOpenTalents ?? (() => setTalentsOpen(true))}
          onOpenBestiary={onOpenBestiary ?? (() => setBestiaryOpen(true))}
          onOpenAchievements={onOpenAchievements}
          onOpenHighScores={onOpenHighScores}
          onOpenSettings={onOpenSettings}
          onBack={() => setScreen('start')}
          onCloseWindow={closeWindowWithoutGamepad}
        />
      )}
    </motion.div>
  );
};
