import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { registerSW } from 'virtual:pwa-register';
import { reloadWholePage } from './components/LandscapeHost';
import { SplashScreen } from './components/SplashScreen';
import { MainMenu } from './components/MainMenu';
import { PauseMenu } from './components/PauseMenu';
import { ModalBase } from './components/ui/ModalBase';
import type { GameScene } from './game/scenes/GameScene';
import { PlayerStats, UpgradeOption } from './types/game';
import { tryLockLandscape, initOrientationGestureHandler } from './utils/orientation';
import { bindEscapeKey } from './game/systems/PlayerInputSystem';

// Lazy-loaded: Phaser + all game systems, the gameplay HUD, and every modal
// only render after the splash/menu, so none of that code (nor its
// transitive imports — Phaser itself, GameScene and everything it pulls in)
// needs to be in the initial bundle. Each becomes its own chunk, fetched once
// the main menu opens. See docs/engineering/performance.md.

/**
 * O jogo e todas as janelas, carregados já no menu: outra janela do jogo pode ativar uma
 * versão nova e apagar estes arquivos do cache a qualquer momento.
 */
const moduleLoaders: (() => Promise<unknown>)[] = [];

function lazyModule<Props>(load: () => Promise<{ default: React.ComponentType<Props> }>) {
  moduleLoaders.push(load);
  return lazy(load);
}

const PhaserGame = lazyModule(() => import('./game/PhaserGame').then((m) => ({ default: m.PhaserGame })));
const GameplayHUD = lazyModule(() => import('./components/GameplayHUD').then((m) => ({ default: m.GameplayHUD })));
const LevelUpModal = lazyModule(() => import('./components/LevelUpModal').then((m) => ({ default: m.LevelUpModal })));
const CodexModal = lazyModule(() => import('./components/CodexModal').then((m) => ({ default: m.CodexModal })));
const SettingsModal = lazyModule(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const HighScoresModal = lazyModule(() => import('./components/HighScoresModal').then((m) => ({ default: m.HighScoresModal })));
const GameOverModal = lazyModule(() => import('./components/GameOverModal').then((m) => ({ default: m.GameOverModal })));
const InventoryModal = lazyModule(() => import('./components/InventoryModal').then((m) => ({ default: m.InventoryModal })));
const TalentsModal = lazyModule(() => import('./components/TalentsModal').then((m) => ({ default: m.TalentsModal })));
const PrestigeModal = lazyModule(() => import('./components/PrestigeModal').then((m) => ({ default: m.PrestigeModal })));
const AchievementsModal = lazyModule(() => import('./components/AchievementsModal').then((m) => ({ default: m.AchievementsModal })));
const ObservabilityModal = lazyModule(() => import('./components/ObservabilityModal').then((m) => ({ default: m.ObservabilityModal })));
const SoundTestModal = lazyModule(() => import('./components/SoundTestModal').then((m) => ({ default: m.SoundTestModal })));
import { soundEngine } from './utils/soundEngine';
import { useGameStore } from './store/gameStore';
import { telemetry } from './utils/telemetry';
import { logger } from './utils/logger';

const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
/** Sem ativação neste prazo, o jogador pode tentar de novo. */
const UPDATE_ACTIVATION_LIMIT_MS = 30_000;

function checkForUpdate(registration: ServiceWorkerRegistration | null): void {
  registration?.update().catch((error: unknown) => {
    logger.info('PWA', 'Update check failed', { error });
  });
}

function preloadModules(): void {
  for (const load of moduleLoaders) {
    // O módulo ainda tenta carregar ao ser usado.
    load().catch((error: unknown) => logger.warn('PWA', 'Module preload failed', { error }));
  }
}

export default function App() {
  const [isBooting, setIsBooting] = useState(true);
  const [showCampaignConfirm, setShowCampaignConfirm] = useState(false);
  /** Chave do Phaser: partida nova remonta o jogo mesmo sem passar pelo menu. */
  const [matchId, setMatchId] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).useGameStore = useGameStore;
    }
  }, []);
  const [isUpdateReady, setIsUpdateReady] = useState(false);
  /** "Depois" vale até a próxima abertura do app. */
  const [isUpdateDismissed, setIsUpdateDismissed] = useState(false);
  /** Confirmada e aguardando a ativação, por até UPDATE_ACTIVATION_LIMIT_MS. */
  const [isUpdating, setIsUpdating] = useState(false);
  /** Confirmada aqui e já ativada: falta recarregar, só no menu. */
  const [isReloadPending, setIsReloadPending] = useState(false);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    gameState, setGameState,
    settings, updateSettings,
    highScores, addHighScore,
    isMuted, toggleMute,
    isBestiaryOpen, setBestiaryOpen,
    isSettingsOpen, setSettingsOpen,
    isHighScoresOpen, setHighScoresOpen,
    isAchievementsOpen, setAchievementsOpen,
    isInventoryOpen, setInventoryOpen,
    isTalentsOpen, setTalentsOpen,
    isPrestigeOpen, setPrestigeOpen,
    isObservabilityOpen, setObservabilityOpen,
    isSoundTestOpen, setSoundTestOpen,
    levelUpData, setLevelUpData,
    gameOverStats, setGameOverStats,
  } = useGameStore();

  const isMainMenuOpen = !isBooting && gameState === 'menu' && !gameOverStats;

  const gameSceneRef = useRef<GameScene | null>(null);

  useEffect(() => {
    soundEngine.setVolumes(settings.sfxVolume, settings.bgmVolume);
  }, [settings]);

  // Dynamic BGM low-pass muffle effect when UI menus / modals are open
  useEffect(() => {
    const isAnyModalOpen =
      isBestiaryOpen ||
      isSettingsOpen ||
      isHighScoresOpen ||
      isAchievementsOpen ||
      isInventoryOpen ||
      isTalentsOpen ||
      isPrestigeOpen ||
      isObservabilityOpen ||
      isSoundTestOpen ||
      levelUpData !== null ||
      gameOverStats !== null;

    soundEngine.setBGMMuffled(isAnyModalOpen);
  }, [
    isBestiaryOpen,
    isSettingsOpen,
    isHighScoresOpen,
    isAchievementsOpen,
    isInventoryOpen,
    isTalentsOpen,
    isPrestigeOpen,
    isObservabilityOpen,
    isSoundTestOpen,
    levelUpData,
    gameOverStats,
  ]);

  // Gamepad connection listeners
  useEffect(() => {
    const handleConnected = () => {
      useGameStore.getState().setGamepadConnected(true);
    };
    const handleDisconnected = () => {
      const gps = navigator.getGamepads ? navigator.getGamepads() : [];
      const anyConnected = Array.from(gps).some(g => g !== null);
      useGameStore.getState().setGamepadConnected(anyConnected);
    };

    window.addEventListener('gamepadconnected', handleConnected);
    window.addEventListener('gamepaddisconnected', handleDisconnected);

    // Initial check
    if (navigator.getGamepads) {
      const gps = navigator.getGamepads();
      if (Array.from(gps).some(g => g !== null)) {
        handleConnected();
      }
    }

    return () => {
      window.removeEventListener('gamepadconnected', handleConnected);
      window.removeEventListener('gamepaddisconnected', handleDisconnected);
    };
  }, []);

  // Único registro do service worker. A versão nova espera a confirmação do jogador.
  useEffect(() => {
    let updateTimer: ReturnType<typeof setInterval> | undefined;
    try {
      updateSWRef.current = registerSW({
        onNeedRefresh() {
          setIsUpdateReady(true);
        },
        // Sem isto, confirmar numa janela recarregaria as outras, até no meio da partida.
        // Quem recarrega é só a janela que confirmou (handleUpdateApp).
        onNeedReload() {},
        onRegisteredSW(_swUrl: string, registration?: ServiceWorkerRegistration) {
          swRegistrationRef.current = registration ?? null;
          clearInterval(updateTimer);
          updateTimer = setInterval(() => checkForUpdate(swRegistrationRef.current), UPDATE_CHECK_INTERVAL_MS);
        },
        onOfflineReady() {
          logger.info('PWA', 'PWA offline ready');
        },
        onRegisterError(error: unknown) {
          logger.warn('PWA', 'Service worker registration failed or ignored', { error });
        },
      });
    } catch (e) {
      logger.warn('PWA', 'Failed to register service worker', { error: e });
    }
    return () => clearInterval(updateTimer);
  }, []);

  const isInMatch = gameState !== 'menu';
  useEffect(() => {
    // No começo da partida, tenta de novo o que falhou no menu.
    if (isMainMenuOpen || isInMatch) preloadModules();
  }, [isMainMenuOpen, isInMatch, matchId]);

  useEffect(() => {
    if (!isUpdating) return;
    const timer = setTimeout(() => setIsUpdating(false), UPDATE_ACTIVATION_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [isUpdating]);

  // A ativação pode terminar com a partida já começada: a recarga espera a volta ao menu.
  useEffect(() => {
    if (isReloadPending && isMainMenuOpen) reloadWholePage();
  }, [isReloadPending, isMainMenuOpen]);

  // Ao voltar da partida para o menu principal, procura versão nova uma vez.
  const hasLeftMenuRef = useRef(false);
  useEffect(() => {
    if (gameState !== 'menu') {
      hasLeftMenuRef.current = true;
    } else if (isMainMenuOpen && hasLeftMenuRef.current) {
      hasLeftMenuRef.current = false;
      checkForUpdate(swRegistrationRef.current);
    }
  }, [gameState, isMainMenuOpen]);

  // Keyboard hotkeys for modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // No menu, O é do título (`useTitleInput`).
      if ((e.key === 'o' || e.key === 'O') && gameState !== 'menu') {
        soundEngine.playButtonClick();
        setObservabilityOpen(!useGameStore.getState().isObservabilityOpen);
      } else if (e.key === 'm' || e.key === 'M') {
        soundEngine.playButtonClick();
        setSoundTestOpen(!useGameStore.getState().isSoundTestOpen);
      }

      if (gameState !== 'playing') return;

      if (e.key === 'i' || e.key === 'I') {
        soundEngine.playButtonClick();
        setInventoryOpen(!useGameStore.getState().isInventoryOpen);
      } else if (e.key === 't' || e.key === 'T') {
        soundEngine.playButtonClick();
        setTalentsOpen(!useGameStore.getState().isTalentsOpen);
      } else if (e.key === 'p' || e.key === 'P') {
        soundEngine.playButtonClick();
        setPrestigeOpen(!useGameStore.getState().isPrestigeOpen);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, setInventoryOpen, setTalentsOpen, setPrestigeOpen, setObservabilityOpen, setSoundTestOpen]);

  // ESC fecha a janela aberta ou alterna a pausa (PlayerInputSystem).
  useEffect(() => bindEscapeKey(), []);

  // Auto-attempt landscape orientation lock on user gesture without blocking
  useEffect(() => {
    const cleanup = initOrientationGestureHandler();
    return cleanup;
  }, []);

  const beginMatch = () => {
    tryLockLandscape();
    useGameStore.getState().resetDeathState();
    setLevelUpData(null);
    setMatchId((id) => id + 1);
    setGameState('playing');
  };

  const executeStartCampaign = () => {
    const store = useGameStore.getState();
    store.resetCampaignProgress();
    store.setGameMode('campaign');
    store.setCampaignZone('safe_house');
    store.startRun();
    beginMatch();
    setShowCampaignConfirm(false);
    telemetry.trackEvent('campaign_start');
  };

  const handleStartCampaign = () => {
    const store = useGameStore.getState();
    const hasExistingProgress =
      store.campaignState.currentZone !== 'safe_house' ||
      Object.keys(store.campaignState.quests).length > 0 ||
      store.campaignState.unlockedSpellIds.length > 0;
    if (hasExistingProgress) {
      setShowCampaignConfirm(true);
    } else {
      executeStartCampaign();
    }
  };

  const handleStartArcade = () => {
    const store = useGameStore.getState();
    store.setGameMode('arcade');
    store.startRun();
    beginMatch();
    telemetry.trackEvent('arcade_start');
  };

  const handleContinueGame = () => {
    beginMatch();
    telemetry.trackEvent('game_continue');
  };

  const handleSelectUpgrade = (option: UpgradeOption) => {
    if (gameSceneRef.current) {
      gameSceneRef.current.applyUpgradeChoice(option);
    }
    setLevelUpData(null);
    telemetry.trackEvent('upgrade_selected', { upgradeId: option.id });
  };

  const handleGameOver = (stats: PlayerStats) => {
    setGameOverStats(stats);
    setGameState('dead');
    telemetry.trackEvent('game_over', { wave: stats.wave, score: stats.score, kills: stats.kills });

    // Format time
    const m = Math.floor(stats.timeSurvivedSeconds / 60).toString().padStart(2, '0');
    const s = Math.floor(stats.timeSurvivedSeconds % 60).toString().padStart(2, '0');

    // Save record to local storage via store
    addHighScore({
      score: stats.score,
      kills: stats.kills,
      wave: stats.wave,
      timeSurvived: `${m}:${s}`,
      levelReached: stats.level,
    });
  };

  const getCooldownRemaining = (spellId: string): number => {
    if (gameSceneRef.current?.player?.getCooldownRemaining) {
      return gameSceneRef.current.player.getCooldownRemaining(spellId);
    }
    return 0;
  };

  const handleUpdateApp = async () => {
    setIsUpdating(true);
    const waiting = swRegistrationRef.current?.waiting;
    if (!waiting) {
      // Outra janela já ativou a versão nova: basta recarregar.
      setIsReloadPending(true);
      return;
    }
    // Não depende de `controllerchange`, que não ocorre numa página ainda sem
    // service worker no controle (primeira visita).
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') setIsReloadPending(true);
    });
    await updateSWRef.current?.();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* Standalone CRT Scanline Overlay - pointer-events-none ensures touch & click pass through */}
      {settings.crtFilter && (
        <div className="fixed inset-0 pointer-events-none z-[120] crt-overlay" />
      )}

      {isBooting && <SplashScreen onComplete={() => setIsBooting(false)} />}

      {isMainMenuOpen && isUpdateReady && !isUpdateDismissed && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopImmediatePropagation();
          }}
          className="fixed inset-x-4 bottom-4 z-[130] rounded-xl border border-amber-700 bg-black/95 p-4 text-white shadow-[0_0_30px_rgba(255,190,0,0.25)] backdrop-blur-sm"
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <p className="font-pixel text-sm uppercase text-amber-200">Atualização disponível</p>
              <p className="text-xs text-gray-300">Uma nova versão do jogo está pronta. Atualize agora para carregar a versão mais recente.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleUpdateApp}
                disabled={isUpdating}
                className="rounded-full bg-amber-500 px-4 py-2 text-xs font-pixel uppercase tracking-[0.18em] text-black shadow-lg hover:bg-amber-400 transition disabled:opacity-60 disabled:hover:bg-amber-500"
              >
                {isUpdating ? 'Atualizando...' : 'Atualizar agora'}
              </button>
              <button
                onClick={() => setIsUpdateDismissed(true)}
                disabled={isUpdating}
                className="rounded-full border border-gray-600 bg-black/90 px-4 py-2 text-xs font-pixel uppercase tracking-[0.18em] text-gray-200 hover:border-amber-500 hover:text-amber-200 transition disabled:opacity-60 disabled:hover:border-gray-600 disabled:hover:text-gray-200"
              >
                Depois
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1. Main Menu Overlay */}
      {isMainMenuOpen && (
        <MainMenu
          onStartCampaign={handleStartCampaign}
          onStartArcade={handleStartArcade}
          onContinueGame={handleContinueGame}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHighScores={() => setHighScoresOpen(true)}
          onOpenAchievements={() => setAchievementsOpen(true)}
          onOpenTalents={() => setTalentsOpen(true)}
          isMuted={isMuted}
          onToggleMute={toggleMute}
          isCampaignConfirmOpen={showCampaignConfirm}
        />
      )}

      {/* 2. Active Game Phaser Canvas
          BUG FIX (2026-08-25): antes, esse bloco só montava com
          gameState === 'playing'. Pausar mudava o gameState para 'paused',
          o que desmontava <PhaserGame> — e o cleanup do PhaserGame chama
          currentGame.destroy(true), destruindo o Phaser.Game inteiro
          (GameScene, masmorra, posição do jogador, tudo). Ao continuar, um
          Phaser.Game NOVO era criado do zero, reiniciando o jogador no
          spawn — exatamente o bug relatado ("volta pro ponto inicial como
          se resetasse"). Agora o Phaser.Game permanece montado durante a
          pausa; quem efetivamente congela a simulação é GameScene.isPaused
          (setado logo abaixo, em PhaserGame.tsx), que já existia e já era
          respeitado em update() — só nunca tinha sido ligado a nada.
          Na morte (`dead`) ele também fica montado, para o jogador renascer. */}
      {gameState !== 'menu' && (
        <Suspense key={matchId} fallback={null}>
          <PhaserGame
            gameSceneRef={gameSceneRef}
            onGameOver={handleGameOver}
          />
          {/* Gameplay HUD */}
          {gameState !== 'dead' && (
            <GameplayHUD
              getCooldownRemaining={getCooldownRemaining}
            />
          )}
        </Suspense>
      )}

      {/* 3. Pause Screen Overlay */}
      <PauseMenu />

      {/* 4. Level Up Upgrade Modal */}
      {levelUpData && (
        <Suspense fallback={null}>
          <LevelUpModal
            level={levelUpData.level}
            options={levelUpData.choices}
            onSelectOption={handleSelectUpgrade}
          />
        </Suspense>
      )}

      {/* 5. Game Over Modal */}
      {gameOverStats && (
        <Suspense fallback={null}>
          <GameOverModal
            stats={gameOverStats}
            onRestart={handleStartArcade}
            onGoHome={() => setGameState('menu')}
          />
        </Suspense>
      )}

      {/* 6. Aux Modals */}
      <AnimatePresence>
        {isBestiaryOpen && (
          <Suspense fallback={null}>
            <CodexModal onClose={() => setBestiaryOpen(false)} />
          </Suspense>
        )}
        {isSettingsOpen && (
          <Suspense fallback={null}>
            <SettingsModal
              settings={settings}
              onUpdateSettings={updateSettings}
              onClose={() => setSettingsOpen(false)}
            />
          </Suspense>
        )}
        {isHighScoresOpen && (
          <Suspense fallback={null}>
            <HighScoresModal
              scores={highScores}
              onClose={() => setHighScoresOpen(false)}
            />
          </Suspense>
        )}
        {isAchievementsOpen && (
          <Suspense fallback={null}>
            <AchievementsModal onClose={() => setAchievementsOpen(false)} />
          </Suspense>
        )}
        {isInventoryOpen && (
          <Suspense fallback={null}>
            <InventoryModal onClose={() => setInventoryOpen(false)} />
          </Suspense>
        )}
        {isTalentsOpen && (
          <Suspense fallback={null}>
            <TalentsModal onClose={() => setTalentsOpen(false)} />
          </Suspense>
        )}
        {isPrestigeOpen && (
          <Suspense fallback={null}>
            <PrestigeModal onClose={() => setPrestigeOpen(false)} />
          </Suspense>
        )}
        {isObservabilityOpen && (
          <Suspense fallback={null}>
            <ObservabilityModal onClose={() => setObservabilityOpen(false)} />
          </Suspense>
        )}
        {isSoundTestOpen && (
          <Suspense fallback={null}>
            <SoundTestModal isOpen={isSoundTestOpen} onClose={() => setSoundTestOpen(false)} />
          </Suspense>
        )}
        {showCampaignConfirm && (
          <ModalBase
            title="Recomeçar Campanha"
            subtitle="Atenção, Viajante"
            onClose={() => setShowCampaignConfirm(false)}
          >
            <div className="space-y-4 text-sm text-[#d4c5a9]">
              <p>
                Isso vai apagar seu progresso salvo na Campanha (missões, magias desbloqueadas e zona atual) e recomeçar do zero na Safe House. Deseja continuar?
              </p>
              <div className="flex justify-end gap-3 pt-4 border-t border-[#b8860b]/30">
                <button
                  onClick={() => setShowCampaignConfirm(false)}
                  className="px-4 py-2 bg-black/80 hover:bg-[#201a12] border border-[#6b5a3a] text-gray-300 font-pixel text-xs tracking-wider uppercase transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={executeStartCampaign}
                  className="px-4 py-2 bg-[#8c1f22] hover:bg-[#a82529] border border-[#d4af37] text-amber-100 font-pixel text-xs tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                >
                  Apagar e Recomeçar
                </button>
              </div>
            </div>
          </ModalBase>
        )}
      </AnimatePresence>
    </div>
  );
}
