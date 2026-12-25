import type { Player } from '../objects/Player';
import { useGameStore, type VillageService } from '../../store/gameStore';

const ARMOR_HP = 20;
const WEAPON_DAMAGE = 0.1;

/**
 * Aplica o serviço no Player vivo e só depois na store: a GameScene reenvia
 * `player.stats` a cada quadro e desfaria uma mudança feita só na store.
 */
export function applyVillageService(player: Player, service: VillageService): void {
  const store = useGameStore.getState();
  const { stats } = player;
  // Comprados ou purificados no diálogo, com a simulação parada: só a store os tem.
  stats.curatives = store.playerStats.curatives;
  stats.statusConditions = store.playerStats.statusConditions;

  switch (service) {
    case 'heal':
      stats.hp = player.getEffectiveMaxHp();
      stats.mana = stats.maxMana;
      break;
    case 'armor':
      stats.maxHp += ARMOR_HP;
      stats.hp += ARMOR_HP;
      break;
    case 'weapon':
      stats.damageMultiplier += WEAPON_DAMAGE;
      break;
  }
  store.setPlayerStats({ ...stats });
}
