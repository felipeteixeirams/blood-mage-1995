import React, { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { RecordsScene } from './scenes/RecordsScene';
import { PauseSystem } from './systems/PauseSystem';
import { useGameStore } from '../store/gameStore';
import { PlayerStats, UpgradeOption } from '../types/game';

interface PhaserGameProps {
  gameSceneRef: React.MutableRefObject<GameScene | null>;
  /** Owned by App — called once when the game ends. Handles score persistence,
   *  telemetry, and state transition. PhaserGame does not duplicate this logic. */
  onGameOver: (stats: PlayerStats) => void;
}

/** Solta o que o Phaser 4.2.1 ainda segura depois de `Game.destroy()`. */
function releasePhaserLeftovers(game: Phaser.Game): void {
  // O contexto WebGL fica ativo até o coletor de lixo passar, e o navegador derruba o
  // contexto mais antigo ao atingir o limite.
  if (game.renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer) {
    game.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  // Câmera estática de `Graphics.generateTexture`: a renderList dela nunca é esvaziada e
  // prende todas as cenas que geraram textura.
  Phaser.GameObjects.Graphics.TargetCamera = new Phaser.Cameras.Scene2D.BaseCamera(
    0,
    0,
    1,
    1,
  ) as Phaser.Cameras.Scene2D.Camera;
}

export const PhaserGame: React.FC<PhaserGameProps> = ({
  gameSceneRef,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const phaserGameRef = useRef<Phaser.Game | null>(null);

  const {
    setPlayerStats: onStatsUpdate,
    queueLevelUp,
    touchMoveInput,
    touchAimInput,
    activeSkillTrigger,
    setActiveSkillTrigger: onSkillTriggerProcessed,
    respawnRequested,
    setRespawnRequested: onRespawnProcessed,
    villageServiceRequest,
    setVillageServiceRequest: onVillageServiceProcessed,
    prestigeResetRequested,
    setPrestigeResetRequested: onPrestigeResetProcessed,
    cosmeticTintVersion,
    activeCurativeTrigger,
    setActiveCurativeTrigger: onCurativeProcessed,
    dragAim,
  } = useGameStore();

  const onLevelUp = (level: number, choices: UpgradeOption[]) => {
    queueLevelUp({ level, choices });
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: containerRef.current.clientWidth || window.innerWidth,
      height: containerRef.current.clientHeight || window.innerHeight,
      backgroundColor: '#0a0508',
      pixelArt: true,
      audio: {
        noAudio: true,
      },
      input: {
        activePointers: 3,
      },
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [BootScene, GameScene],
    };

    const game = new Phaser.Game(config);
    phaserGameRef.current = game;

    // Store callbacks in the Phaser registry synchronously right after creation —
    // before BootScene or GameScene runs — so GameScene.init() always finds them.
    game.registry.set('reactCallbacks', { onStatsUpdate, onLevelUp, onGameOver });

    // Keep the scene ref for touch/skill passthrough once scenes are running.
    const updateGameSceneRef = () => {
      if (game.scene) {
        const scene = game.scene.getScene('GameScene') as GameScene;
        if (scene) {
          gameSceneRef.current = scene;
        }
      }
    };

    // Roda no início de cada quadro, antes das cenas: a pausa vale no mesmo quadro.
    const pauseSystem = new PauseSystem();
    const onStep = () => {
      if (!gameSceneRef.current) {
        updateGameSceneRef();
      }
      if (gameSceneRef.current) pauseSystem.sync(gameSceneRef.current);
    };

    game.events.on('ready', updateGameSceneRef);
    game.events.on('step', onStep);

    return () => {
      gameSceneRef.current = null;
      phaserGameRef.current = null;
      game.events.off('ready', updateGameSceneRef);
      game.events.off('step', onStep);
      pauseSystem.dispose();

      game.events.once('destroy', () => releasePhaserLeftovers(game));

      // destroy() só marca o jogo: quem destrói é o próximo passo do loop. Não pare o
      // loop aqui, ou a destruição nunca acontece. Um jogo que ainda está iniciando
      // (isRunning false) se destrói sozinho no primeiro passo.
      game.destroy(true);
      if (game.isRunning && !game.loop.running) {
        game.step(performance.now(), 0);
      }
    };
  }, []);

  // Update touch vectors inside GameScene
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (gameSceneRef.current) {
      gameSceneRef.current.setTouchInputs(
        touchMoveInput.x,
        touchMoveInput.y,
        touchAimInput.x,
        touchAimInput.y
      );
    }
  }, [touchMoveInput, touchAimInput]);

  // Handle skill hotkey / button trigger
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (activeSkillTrigger && gameSceneRef.current) {
      gameSceneRef.current.triggerSkill(activeSkillTrigger);
      onSkillTriggerProcessed(null);
    }
  }, [activeSkillTrigger]);

  // Handle player respawn command (ver docs/architecture/state-management.md)
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (respawnRequested && gameSceneRef.current) {
      gameSceneRef.current.respawnPlayer();
      onRespawnProcessed(false);
    }
  }, [respawnRequested]);

  // Serviço da vila: o diálogo pausa a simulação, então o pedido é aplicado aqui.
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (villageServiceRequest && gameSceneRef.current) {
      gameSceneRef.current.applyVillageService(villageServiceRequest);
      onVillageServiceProcessed(null);
    }
  }, [villageServiceRequest]);

  // Handle prestige reset sync (ver
  // docs/architecture/state-management.md) — mesmo padrão de respawnRequested.
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (prestigeResetRequested && gameSceneRef.current) {
      gameSceneRef.current.applyPrestigeReset();
      onPrestigeResetProcessed(false);
    }
  }, [prestigeResetRequested]);

  // Handle cosmetic palette change (ver docs/architecture/state-management.md).
  // cosmeticTintVersion é só um contador — o valor em si não importa, só a mudança.
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (cosmeticTintVersion > 0 && gameSceneRef.current) {
      gameSceneRef.current.applyCosmeticTint();
    }
  }, [cosmeticTintVersion]);

  // Handle curative UI clicks (ver docs/architecture/state-management.md)
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (activeCurativeTrigger && gameSceneRef.current) {
      gameSceneRef.current.useCurativeItem(activeCurativeTrigger);
      onCurativeProcessed(null);
    }
  }, [activeCurativeTrigger]);

  // Handle drag-to-aim gesture (start/move/end) — a única ponte de alta
  // frequência; mesmo padrão de touchMoveInput/touchAimInput, já validado
  // para rodar a cada pointermove sem lag perceptível. Ver
  // docs/architecture/state-management.md.
  useEffect(() => {
    if (!gameSceneRef.current && phaserGameRef.current?.scene) {
      const scene = phaserGameRef.current.scene.getScene('GameScene') as GameScene;
      if (scene) {
        gameSceneRef.current = scene;
      }
    }
    if (!dragAim.spellId || !dragAim.phase || !gameSceneRef.current) return;

    const payload = { spellId: dragAim.spellId, dx: dragAim.dx, dy: dragAim.dy, isDrag: dragAim.isDrag };
    if (dragAim.phase === 'start') {
      gameSceneRef.current.handleDragAimStart(payload);
    } else if (dragAim.phase === 'move') {
      gameSceneRef.current.handleDragAimMove(payload);
    } else if (dragAim.phase === 'end') {
      gameSceneRef.current.handleDragAimEnd(payload);
    }
  }, [dragAim]);

  return (
    <div
      ref={containerRef}
      id="phaser-container"
      className="w-full h-full absolute inset-0 overflow-hidden rendering-pixelated"
    />
  );
};
