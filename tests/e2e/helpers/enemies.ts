import type { Page } from '@playwright/test';
import type { GameScene } from '../../../src/game/scenes/GameScene';
import type { Enemy } from '../../../src/game/objects/Enemy';

/**
 * Tira de jogo os inimigos do andar atual, sem dar XP. O ataque automático mata sozinho e a
 * subida de nível pausa a partida no meio do roteiro.
 */
export async function disableEnemies(page: Page): Promise<void> {
  await page.evaluate(() => {
    const { gameScene } = window as unknown as { gameScene: GameScene };
    (gameScene.enemiesGroup.getChildren() as Enemy[]).forEach((enemy) => enemy.disableBody(true, true));
  });
}
