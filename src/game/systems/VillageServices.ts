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
  // A compra de curativo grava na store, com a simulação parada: só ela tem a quantidade nova.
  stats.curatives = store.playerStats.curatives;
  stats.statusConditions = store.playerStats.statusConditions;

  switch (service) {
    case 'heal':
      stats.hp = player.getHpCap();
      stats.mana = stats.maxMana;
      break;
    case 'purify':
      stats.statusConditions = { bleeding: false, poison: false, infection: false };
      break;
    case 'curatives':
      break; // já copiados acima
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
