import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Player } from '../objects/Player';
import type { GameScene } from '../scenes/GameScene';
import type { PlayerStats, SpellConfig } from '../../types/game';
import spellsData from '../../data/spells.json';
import { useGameStore } from '../../store/gameStore';
import { ScavengingSystem } from './ScavengingSystem';

/**
 * CMB-03 (bug-combate-desmaio-infectado): nenhum estado deixa o jogador preso.
 * Player real (sem o construtor, que exige cena Phaser) + store real, porque o
 * defeito estava justamente na troca de dados entre os dois a cada frame.
 */
vi.mock('phaser', () => ({
  default: { Physics: { Arcade: { Sprite: class {} } } },
}));

vi.mock('../../utils/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: () => () => undefined }),
}));

const FRAME_MS = 100;
const spells = spellsData as Record<string, SpellConfig>;
const initialStats = structuredClone(useGameStore.getState().playerStats);

function makePlayer(overrides: Partial<PlayerStats> = {}): Player {
  const player = Object.create(Player.prototype) as Player;
  const noop = () => player;
  Object.assign(player, {
    stats: { ...structuredClone(initialStats), maxHp: 200, hp: 200, ...overrides },
    x: 0,
    y: 0,
    aimVector: { x: 1, y: 0 },
    moveVector: { x: 0, y: 0, length: () => 0 },
    skillCooldowns: {},
    isInvulnerable: false,
    isBoneShieldActive: false,
    setVelocity: noop,
    setAlpha: noop,
    setTint: noop,
    clearTint: noop,
    setAngle: noop,
  });
  useGameStore.getState().setPlayerStats({ ...player.stats });
  return player;
}

function unconscious(status: Partial<PlayerStats['statusConditions']>, antibiotics = 0): Player {
  return makePlayer({
    hp: 0,
    isUnconscious: true,
    knockoutCount: 1,
    statusConditions: { bleeding: false, poison: false, infection: false, ...status },
    curatives: { bandages: 0, antidotes: 0, antibiotics },
  });
}

function advance(player: Player, ms: number) {
  for (let t = FRAME_MS; t <= ms; t += FRAME_MS) player.updatePlayer(t, FRAME_MS);
}

function makeSystem(player: Player) {
  const scene = { player, spawnFloatingText: vi.fn() };
  return { scene, system: new ScavengingSystem(scene as unknown as GameScene) };
}

beforeEach(() => {
  useGameStore.setState({ playerStats: structuredClone(initialStats), activeModifiers: [] });
});

describe('DI-1: regeneração desmaiado e infectado', () => {
  it('DI-1: infectado regenera 1% do HP máximo por segundo', () => {
    const player = unconscious({ infection: true });
    advance(player, 1000);
    expect(player.stats.hp).toBeCloseTo(0.01 * player.getEffectiveMaxHp(), 5);
    expect(player.stats.isUnconscious).toBe(true);
  });

  it('DI-1: sem infecção continua em 2% por segundo', () => {
    const player = unconscious({});
    advance(player, 1000);
    expect(player.stats.hp).toBeCloseTo(0.02 * player.getEffectiveMaxHp(), 5);
  });

  it.each([
    { infection: true },
    { infection: true, poison: true },
    { infection: true, bleeding: true, poison: true },
  ])('DI-1: sem antibiótico, acorda em até 6 s com %o', (status) => {
    const player = unconscious(status);
    // Para ao acordar: o frame de jogador acordado exige cena real.
    let elapsed = 0;
    while (player.stats.isUnconscious && elapsed < 6000) {
      elapsed += FRAME_MS;
      player.updatePlayer(elapsed, FRAME_MS);
    }
    expect(player.stats.isUnconscious).toBe(false);
    expect(useGameStore.getState().playerStats.isUnconscious).toBe(false);
  });
});

describe('DI-2: antibiótico durante o desmaio', () => {
  it('DI-2: atalho consome o item e remove a infecção, inclusive nos frames seguintes', () => {
    const player = unconscious({ infection: true }, 1);
    makeSystem(player).system.useCurativeItem('antibiotics');

    expect(player.stats.statusConditions.infection).toBe(false);
    expect(player.stats.curatives.antibiotics).toBe(0);

    advance(player, 1000);
    const stored = useGameStore.getState().playerStats;
    expect(stored.statusConditions.infection).toBe(false);
    expect(stored.curatives.antibiotics).toBe(0);
    expect(player.stats.hp).toBeCloseTo(0.02 * player.getEffectiveMaxHp(), 5);
  });

  it('DI-2: uso direto na store (botão do HUD) não é desfeito pelo frame seguinte', () => {
    const player = unconscious({ infection: true }, 1);
    expect(useGameStore.getState().useCurative('antibiotics')).toBe(true);
    advance(player, FRAME_MS);

    const stored = useGameStore.getState().playerStats;
    expect(stored.statusConditions.infection).toBe(false);
    expect(stored.curatives.antibiotics).toBe(0);
    expect(player.stats.statusConditions.infection).toBe(false);
  });

  it('DI-2: sem antibiótico, avisa e mantém a infecção', () => {
    const player = unconscious({ infection: true });
    const { scene, system } = makeSystem(player);
    system.useCurativeItem('antibiotics');
    expect(player.stats.statusConditions.infection).toBe(true);
    expect(scene.spawnFloatingText).toHaveBeenCalledWith(0, -15, 'SEM CURATIVOS!', '#94a3b8', false);
  });
});

describe('DI-3: HP 0 leva a desmaio ou morte definitiva', () => {
  const casts: Array<[string, (p: Player) => boolean]> = [
    ['blood_bolt', (p) => p.castBloodBolt(1000)],
    ['hellfire_nova', (p) => p.castNova()],
    ['syphon_soul', (p) => p.castSyphon()],
    ['bone_shield', (p) => p.castBoneShield()],
    ['crimson_scythe', (p) => p.castCrimsonScythe()],
    ['blood_ritual_circle', (p) => p.castRitualCircle()],
    ['hemomancy_beam', (p) => p.castHemomancyBeam()],
    ['blood_tendrils', (p) => p.castBloodTendrils()],
    ['corpse_burst', (p) => p.castCorpseBurst()],
  ];

  function expectKnockedOut(player: Player) {
    expect(player.stats).toMatchObject({ hp: 0, isUnconscious: true, isDefinitivelyDead: false, knockoutCount: 1 });
    expect(useGameStore.getState().playerStats).toMatchObject({ hp: 0, isUnconscious: true, knockoutCount: 1 });
  }

  function expectDead(player: Player) {
    expect(player.stats).toMatchObject({ hp: 0, isUnconscious: false, isDefinitivelyDead: true });
    expect(useGameStore.getState().playerStats).toMatchObject({ hp: 0, isDefinitivelyDead: true });
  }

  it.each(casts)('DI-3: custo de %s que zera o HP desmaia', (id, cast) => {
    const player = makePlayer({ hp: spells[id].bloodCost });
    expect(cast(player)).toBe(true);
    expectKnockedOut(player);
  });

  it.each(casts)('DI-3: custo de %s que zera o HP no 3º nocaute mata', (id, cast) => {
    const player = makePlayer({ hp: spells[id].bloodCost, knockoutCount: 2 });
    expect(cast(player)).toBe(true);
    expectDead(player);
  });

  it('DI-3: custo que não zera o HP não desmaia', () => {
    const player = makePlayer({ hp: (spells.hellfire_nova.bloodCost ?? 0) + 1 });
    expect(player.castNova()).toBe(true);
    expect(player.stats).toMatchObject({ hp: 1, isUnconscious: false, knockoutCount: 0 });
  });

  it('DI-3: golpe letal desmaia e, no 3º nocaute, mata (contrato de takeDamage)', () => {
    const first = makePlayer({ hp: 5 });
    expect(first.takeDamage(10)).toBe(false);
    expectKnockedOut(first);

    const third = makePlayer({ hp: 5, knockoutCount: 2 });
    expect(third.takeDamage(10)).toBe(true);
    expectDead(third);
  });

  it('DI-3: dano contínuo de status desmaia e, no 3º nocaute, mata', () => {
    const poison = { bleeding: false, poison: true, infection: false };
    const tick = (p: Player) =>
      (p as unknown as { updateStatusConditions(delta: number): void }).updateStatusConditions(1000);

    const first = makePlayer({ hp: 1, statusConditions: poison });
    tick(first);
    expectKnockedOut(first);

    const third = makePlayer({ hp: 1, knockoutCount: 2, statusConditions: poison });
    tick(third);
    expectDead(third);
  });
});
