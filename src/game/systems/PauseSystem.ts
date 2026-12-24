import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { isSimulationBlocked, useGameStore } from '../../store/gameStore';
import { CombatFeel } from './CombatFeel';

/**
 * Congela a partida enquanto `isSimulationBlocked`: física, relógio, tweens,
 * animações e joysticks. `sync` roda no início de cada quadro e compara com o
 * estado real da cena, então quem retoma a física por fora (renascer) não fura
 * a pausa.
 */
export class PauseSystem {
  private scene: GameScene | null = null;
  private sceneStep: GameScene['sys']['step'] | null = null;
  private blocked = false;
  /** false: a física já estava parada (hit-stop ou morte) e quem a parou é que a retoma. */
  private ownsPhysicsPause = false;
  private simTime = 0;
  private clockOffset = 0;

  public sync(scene: GameScene): void {
    if (!scene.sys.isActive()) return;
    if (!this.scene) this.attach(scene);

    const store = useGameStore.getState();
    const blocked = isSimulationBlocked(store);
    if (blocked && !this.blocked) this.freeze(scene);
    else if (!blocked && this.blocked) this.release(scene);
    this.blocked = blocked;

    scene.isPaused = blocked || store.gameState !== 'playing';
    if (blocked && !scene.physics.world.isPaused) {
      scene.physics.pause();
      this.ownsPhysicsPause = true;
    }
  }

  /** Chamar ao sair da partida. A cena é destruída em seguida e não volta a rodar. */
  public dispose(): void {
    if (!this.scene || !this.sceneStep) return;
    this.scene.sys.step = this.sceneStep;
    this.scene = null;
    this.sceneStep = null;
    // Sair com o relógio parado mata o timer que encerra o hit-stop, e a trava
    // é estática: sem isto não haveria hit-stop nas partidas seguintes.
    CombatFeel['isFreezeActive'] = false;
  }

  /**
   * Inimigos e ataques comparam prazos com o `time` do quadro, que no Phaser é o
   * relógio real. A cena passa a receber um tempo que não anda durante a pausa.
   */
  private attach(scene: GameScene): void {
    const step = scene.sys.step;
    this.scene = scene;
    this.sceneStep = step;
    scene.sys.step = (time, delta) => {
      if (this.blocked) {
        this.clockOffset = time - this.simTime;
        step.call(scene.sys, this.simTime, 0);
      } else {
        this.simTime = time - this.clockOffset;
        step.call(scene.sys, this.simTime, delta);
      }
    };
    this.simTime = scene.time.now;
  }

  private freeze(scene: GameScene): void {
    this.ownsPhysicsPause = false;
    scene.time.paused = true;
    scene.tweens.pauseAll();
    scene.anims.pauseAll();
    scene.virtualJoystick?.reset();
    scene.aimJoystick?.reset();

    const { touchMoveInput, touchAimInput, setTouchMoveInput, setTouchAimInput } = useGameStore.getState();
    if (touchMoveInput.x !== 0 || touchMoveInput.y !== 0) setTouchMoveInput(0, 0);
    if (touchAimInput.x !== 0 || touchAimInput.y !== 0) setTouchAimInput(0, 0);
  }

  private release(scene: GameScene): void {
    if (this.ownsPhysicsPause) scene.physics.resume();
    this.ownsPhysicsPause = false;
    scene.time.paused = false;
    // O gerenciador de tweens mede o relógio real: descarta o tempo da pausa.
    scene.tweens.getDelta(true);
    scene.tweens.resumeAll();
    scene.anims.resumeAll();
    // Teclas apertadas na janela não viram feitiço ao voltar.
    scene.input.keyboard?.keys.forEach((key) => Phaser.Input.Keyboard.JustDown(key));
    // Idem para o gamepad: botão ainda segurado só vale depois de solto.
    if (scene['skillSystem']) scene['skillSystem']['lastGamepadButtonStates'] = new Array<boolean>(12).fill(true);
  }
}
