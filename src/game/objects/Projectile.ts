import Phaser from 'phaser';
import { ObjectPool } from '../systems/ObjectPool';

const LIFESPAN_MS = 2500;

/**
 * Cobre a cadência base do ataque básico (150 ms) com todos os tiros vivos até
 * o fim da vida: ceil(2500 / 150) + 1. Bônus de projétil/recarga ainda expandem.
 */
export const PLAYER_PROJECTILE_POOL_SIZE = 18;

/**
 * Projectile — projétil de sangue (player) ou energia (inimigos).
 * Suporta pooling (Fase 5/ObjectPool): em vez de destroy(), o projétil
 * é desativado com releaseToPool() e devolvido ao pool para reuso.
 */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  public damage: number = 20;
  public isEnemyProjectile: boolean = false;
  public statusEffectOnHit?: { type: 'bleeding' | 'poison' | 'infection'; chance: number };
  private lifespanTimer: number = 3000;
  private onExpired?: (proj: Projectile) => void;
  /** Já devolvido ao pool: impede devolução dupla sem perder o `onExpired`. */
  private released: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number, key: string = 'proj_blood_bolt') {
    super(scene, x, y, key);
    if ((scene as any).lightingSystem) { (scene as any).lightingSystem.applyLightPipeline(this); }
    scene.add.existing(this);
    scene.physics.add.existing(this);
  }

  /**
   * Registrar callback de expiração (chamado pelo pool quando a vida acaba).
   */
  public setOnExpired(cb: (proj: Projectile) => void): void {
    this.onExpired = cb;
  }

  /**
   * Interface PooledObject: ativa/posiciona o objeto quando obtido do pool.
   * A lógica de disparo completa é aplicada via fire() pelos chamadores.
   */
  public activate(x: number, y: number, ..._args: unknown[]): void {
    this.released = false;
    this.setPosition(x, y);
    this.setActive(true);
    this.setVisible(true);
  }

  /**
   * Interface PooledObject: desativa o objeto (corpo físico parado, invisível).
   */
  public deactivate(): void {
    this.released = true;
    this.releaseGlow();
    this.setActive(false);
    this.setVisible(false);
    this.setVelocity(0, 0);
    this.body?.reset(0, 0);
  }

  /** Libera a luz e a vaga de bloom, que são limitadas e disputadas com itens e chefes. */
  private releaseGlow(): void {
    (this.scene as any)?.lightingPolish?.releaseGlow(this);
  }

  /**
   * Interface PooledObject: zera estado para reuso.
   */
  public reset(): void {
    this.damage = 20;
    this.isEnemyProjectile = false;
    this.statusEffectOnHit = undefined;
    this.lifespanTimer = LIFESPAN_MS;
  }

  public fire(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    isEnemy: boolean = false,
    statusEffectOnHit?: { type: 'bleeding' | 'poison' | 'infection'; chance: number }
  ) {
    this.released = false;
    this.setPosition(x, y);
    this.setActive(true);
    this.setVisible(true);
    this.damage = damage;
    this.isEnemyProjectile = isEnemy;
    this.statusEffectOnHit = statusEffectOnHit;
    this.lifespanTimer = LIFESPAN_MS;

    this.setRotation(angle);
    this.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
  }

  /**
   * Devolve o projétil ao pool (desativa corpo físico, esconde e zera estado).
   * O `onExpired` permanece registrado: o mesmo projétil expira muitas vezes.
   */
  public releaseToPool(): void {
    if (this.released) return;
    this.released = true;
    this.releaseGlow();
    this.setActive(false);
    this.setVisible(false);
    this.setVelocity(0, 0);
    this.setPosition(0, 0);
    this.body?.reset(0, 0);
    this.onExpired?.(this);
  }

  public updateProjectile(time: number, delta: number) {
    if (!this.active) return;
    this.lifespanTimer -= delta;
    if (this.lifespanTimer <= 0) {
      this.releaseToPool();
      return;
    }

    // Projétil terrestre colide e se dissipa ao atingir uma falésia de Delta Z >= 2
    const dungeonGen = (this.scene as any)?.dungeonGenerator;
    if (dungeonGen && this.body) {
      const dtSec = delta / 1000;
      const nextX = this.x + this.body.velocity.x * dtSec;
      const nextY = this.y + this.body.velocity.y * dtSec;

      if (!dungeonGen.isTraversable(this.x, this.y, nextX, nextY)) {
        this.releaseToPool();
      }
    }
  }

  /**
   * Hook chamado pelo Physics Group (runChildUpdate: true).
   */
  public update(_time: number, delta: number) {
    this.updateProjectile(_time, delta);
  }
}

/** Cria um pool cujos projéteis entram em `group` e voltam ao pool ao expirar. */
export function createProjectilePool({ scene, group, textureKey, size }: {
  scene: Phaser.Scene;
  group: Phaser.Physics.Arcade.Group;
  textureKey: string;
  size: number;
}): ObjectPool<Projectile> {
  const pool: ObjectPool<Projectile> = new ObjectPool<Projectile>(() => {
    const proj = new Projectile(scene, 0, 0, textureKey);
    proj.setOnExpired((p) => {
      p.clearTint(); // a faísca refletida tinge o projétil
      pool.release(p);
    });
    group.add(proj);
    proj.deactivate();
    return proj;
  }, size);
  return pool;
}
