import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { GameSettings } from '../types/game';
import Phaser from 'phaser';
import { SettingsScene, BASE_W, BASE_H } from '../game/scenes/SettingsScene';
import { SettingsPanel } from './SettingsPanel';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onClose,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    // Só a arte: textos, opções e input ficam no SettingsPanel por cima.
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: canvasRef.current,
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
      scene: [SettingsScene],
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.registry.set("crtFilter", settings.crtFilter);
  }, [settings.crtFilter]);

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Configurações do Bloodmage 1995"
      onPointerDown={(e) => {
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
      }}
    >
      <div
        className="relative aspect-video shadow-2xl"
        style={{ width: 'min(100vw - 16px, (100dvh - 16px) * 16 / 9)' }}
      >
        <div ref={canvasRef} className="absolute inset-0 pointer-events-none" />
        <SettingsPanel settings={settings} onUpdateSettings={onUpdateSettings} onClose={onClose} />
      </div>
    </motion.div>
  );
};
