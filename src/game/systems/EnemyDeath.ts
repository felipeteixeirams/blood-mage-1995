import type { Enemy } from '../objects/Enemy';
import type { GameScene } from '../scenes/GameScene';

const LOW_HP_RATIO = 0.15;

export interface EnemyDamageSource {
  /** Feitiço/arma que causou o dano. Ausente em dano contínuo, armadilhas e barris. */
  killerSpellId?: string;
  /** Sobrescreve o cálculo de "HP baixo antes do golpe" (execução). */
  wasLowHp?: boolean;
  sourceX?: number;
  sourceY?: number;
  isCrit?: boolean;
  /** Tick de status: não toca som nem flash de golpe. */
  isDamageOverTime?: boolean;
  /** Feedback do golpe; roda depois do dano e antes da morte, com o inimigo ainda ativo. */
  onHit?: (isDead: boolean) => void;
}

/**
 * Caminho único de dano em inimigo: quem causa dano não precisa lembrar de
 * tratar o retorno de `takeDamage`. Retorna `true` se este dano matou.
 */
export function applyEnemyDamage({
  enemy,
  amount,
  source = {},
}: {
  enemy: Enemy;
  amount: number;
  source?: EnemyDamageSource;
}): boolean {
  if (!enemy.active) return false;

  const { killerSpellId, sourceX, sourceY, isCrit, isDamageOverTime, onHit } = source;
  const wasLowHp =
    source.wasLowHp ?? (killerSpellId !== undefined && enemy.hp <= enemy.maxHp * LOW_HP_RATIO);

  const isDead = enemy.takeDamage(amount, sourceX, sourceY, isCrit, false, { isDamageOverTime });
  onHit?.(isDead);

  if (isDead) {
    (enemy.scene as GameScene).handleEnemyDeath(enemy, killerSpellId, wasLowHp);
  }
  return isDead;
}
