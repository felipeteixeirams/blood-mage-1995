import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Player } from './Player';
import type { RelicItem } from '../../types/game';
import relicsData from '../../data/relics.json';
import { useGameStore } from '../../store/gameStore';

/** CMB-30: custo em sangue cobrado pelo Player real (sem o construtor, que exige cena). */
vi.mock('phaser', () => ({
  default: { Physics: { Arcade: { Sprite: class {} } } },
}));
vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

const { playerStats, equipment } = useGameStore.getState();
const initial = structuredClone({ playerStats, equipment });
const martyrAmulet = (relicsData as unknown as RelicItem[]).find((r) => r.id === 'amuleto_do_martir')!;

function makePlayer(hp: number): Player {
  const player = Object.create(Player.prototype) as Player;
  Object.assign(player, {
    stats: { ...structuredClone(initial.playerStats), hp, maxHp: 200, mana: 50 },
    aimVector: { x: 1, y: 0 },
    skillCooldowns: {},
  });
  return player;
}

type Cast = (player: Player) => boolean;
// id, conjuração, custo base, com rune_famine, com o amuleto (-20%), com os dois
const cases: Array<[string, Cast, number, number, number, number]> = [
  ['blood_bolt', (p) => p.castBloodBolt(1000), 0, 0, 0, 0],
  ['hellfire_nova', (p) => p.castNova(), 12, 24, 10, 19],
  ['syphon_soul', (p) => p.castSyphon(), 20, 40, 16, 32],
  ['bone_shield', (p) => p.castBoneShield(), 24, 48, 19, 38],
  ['crimson_scythe', (p) => p.castCrimsonScythe(), 11, 22, 9, 18],
  ['blood_ritual_circle', (p) => p.castRitualCircle(), 14, 28, 11, 22],
  ['hemomancy_beam', (p) => p.castHemomancyBeam(), 30, 60, 24, 48],
  ['blood_tendrils', (p) => p.castBloodTendrils(), 23, 46, 18, 37],
  ['corpse_burst', (p) => p.castCorpseBurst(), 30, 60, 24, 48],
];

function setModifiers(runeFamine: boolean, amulet: boolean) {
  useGameStore.setState({
    activeModifiers: runeFamine ? ['rune_famine'] : [],
    equipment: { ...initial.equipment, relics: amulet ? [martyrAmulet] : [] },
  });
}

beforeEach(() => setModifiers(false, false));

describe('SG-1: a conjuração desconta o custo em HP uma única vez', () => {
  it.each(cases)('SG-1: %s', (_id, cast, base, famine, discounted, both) => {
    const charges = [[false, false, base], [true, false, famine], [false, true, discounted], [true, true, both]] as const;
    for (const [runeFamine, amulet, cost] of charges) {
      setModifiers(runeFamine, amulet);
      const player = makePlayer(100);
      expect(cast(player)).toBe(true);
      expect(player.stats).toMatchObject({ hp: 100 - cost, mana: 50 });
    }
  });
});

describe('SG-2: conjuração que falha não cobra', () => {
  it.each(cases.filter(([, , cost]) => cost > 0))('SG-2: %s sem HP suficiente ou em recarga', (_id, cast, cost) => {
    const poor = makePlayer(cost - 1);
    expect(cast(poor)).toBe(false);
    expect(poor.stats).toMatchObject({ hp: cost - 1, mana: 50 });

    const cooling = makePlayer(100);
    expect(cast(cooling)).toBe(true);
    expect(cast(cooling)).toBe(false);
    expect(cooling.stats).toMatchObject({ hp: 100 - cost, mana: 50 });
  });
});
