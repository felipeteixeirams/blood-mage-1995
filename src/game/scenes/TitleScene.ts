import Phaser from "phaser";
import {
  createEmberTexture,
  createGlowTexture,
  createScanlineTexture,
  createSpiralTexture,
} from "../../utils/uiTextures";
import { generateUITextures } from "../../utils/textureGenerator";
import { logger } from "../../utils/logger";
import { useGameStore } from "../../store/gameStore";

// Hybrid asset architecture (AGENTS.md): always try the real physical asset
// first. Vite resolves these to hashed URLs at build time; if a file is
// missing, corrupted, or fails to decode, Phaser's loader fires 'loaderror'
// for that key and create() below falls back to the procedural generator
// under the same texture key — never both at once.
import titleLogoUrl from "../../assets/ui/title-logo.png";
import gargoyleTopUrl from "../../assets/ui/gargoyle-top.png";
import gargoyleBottomUrl from "../../assets/ui/gargoyle-bottom.png";
import torchUrl from "../../assets/ui/torch.png";
import altarUrl from "../../assets/ui/altar.png";
import runeArchUrl from "../../assets/ui/rune-arch.png";
import stoneTileUrl from "../../assets/ui/stone-tile.jpg";
import rockTileUrl from "../../assets/ui/rock-tile.jpg";

export const BASE_W = 960;
export const BASE_H = 540;

/** Deterministic pseudo-noise in [-1, 1] — the heartbeat of every flame. */
function flicker(t: number, seed: number) {
  return (
    0.55 * Math.sin(t * 6.9 + seed) +
    0.28 * Math.sin(t * 14.3 + seed * 2.13) +
    0.17 * Math.sin(t * 27.7 + seed * 3.71)
  );
}

type Torch = {
  x: number;
  y: number;
  seed: number;
  glow: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  core: Phaser.GameObjects.Image;
  lit: Phaser.GameObjects.Image[];
  emitters: Phaser.GameObjects.Particles.ParticleEmitter[];
};

type Tintable = { setTint: (c: number) => unknown };

/** Blend two warm stone colours by a 0..1 light level. */
function warmTint(dark: number, bright: number, level: number) {
  const d = Phaser.Display.Color.IntegerToRGB(dark);
  const b = Phaser.Display.Color.IntegerToRGB(bright);
  const k = Phaser.Math.Clamp(level, 0, 1);
  return Phaser.Display.Color.GetColor(
    Math.round(d.r + (b.r - d.r) * k),
    Math.round(d.g + (b.g - d.g) * k),
    Math.round(d.b + (b.b - d.b) * k),
  );
}

/** Só a arte do título. Textos, botões e input: `src/components/menu/`. */
export class TitleScene extends Phaser.Scene {
  private time0 = 0;
  private spiralA!: Phaser.GameObjects.Image;
  private spiralB!: Phaser.GameObjects.Image;
  private portalHaze!: Phaser.GameObjects.Image;
  private logo!: Phaser.GameObjects.Image;
  private logoGlow!: Phaser.GameObjects.Image;
  private torches: Torch[] = [];
  private litProps: Phaser.GameObjects.Image[] = [];
  private sideLit: Tintable[][] = [];

  constructor() {
    super("title");
  }

  preload() {
    // Try the real Lovable art first — same pattern as GAME_ASSET_MANIFEST /
    // queueAssetLoading for the gameplay sprites. Do NOT call
    // generateUITextures() unconditionally here: that would occupy these
    // texture keys before the real load even runs, and Phaser refuses to
    // overwrite an existing texture key, so the fallback would win every
    // time regardless of whether the physical asset is valid.
    this.load.image("logo", titleLogoUrl);
    this.load.image("gargoyleTop", gargoyleTopUrl);
    this.load.image("gargoyleBottom", gargoyleBottomUrl);
    this.load.image("torch", torchUrl);
    this.load.image("altar", altarUrl);
    this.load.image("runeArch", runeArchUrl);
    this.load.image("stoneTile", stoneTileUrl);
    this.load.image("rockTile", rockTileUrl);

    this.load.on("loaderror", (fileObj: Phaser.Loader.File) => {
      logger.warn("ASSET_LOADER", `TitleScene: asset físico não encontrado [${fileObj?.key}] em '${fileObj?.url}'. Fallback procedural ativado.`, {
        key: fileObj?.key,
        url: fileObj?.url,
      });
    });
  }

  create() {
    const uiKeys = [
      "logo", "gargoyleTop", "gargoyleBottom", "torch", "altar", "runeArch", "stoneTile", "rockTile"
    ];
    const missingKeys = uiKeys.filter((k) => !this.textures.exists(k));
    if (missingKeys.length > 0) {
      logger.warn("ASSET_LOADER", `TitleScene: ${missingKeys.length} asset(s) de UI usando fallback procedural.`, { missingKeys });
      generateUITextures(this, missingKeys);
    }

    createSpiralTexture(this, "spiral", 720);
    createEmberTexture(this, "ember", 16);
    createScanlineTexture(this, "scanline");
    createGlowTexture(this, "torchGlow", 512, "rgba(255,176,74,0.85)", "rgba(214,96,20,0.28)");
    createGlowTexture(this, "fireCore", 128, "rgba(255,238,196,0.95)", "rgba(255,150,40,0.45)");
    createGlowTexture(this, "portalHaze", 512, "rgba(120,104,168,0.55)", "rgba(46,34,74,0.25)");
    createGlowTexture(this, "logoGlow", 512, "rgba(178,26,26,0.55)", "rgba(90,10,10,0.18)");
    createGlowTexture(this, "vignette", 512, "rgba(0,0,0,0)", "rgba(0,0,0,0.15)");

    this.buildBackdrop();
    this.buildPortal();
    this.buildPillars();
    this.buildFrame();
    this.buildTitle();
    this.buildTorches();
    this.buildOverlays();
  }

  /* ---------------------------------------------------------------- layers */

  private buildBackdrop() {
    const rock = this.add.tileSprite(0, 0, BASE_W, BASE_H, "rockTile").setOrigin(0);
    rock.setTileScale(0.5).setTint(0x4a4a4a).setDepth(0);

    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.45).fillRect(0, 0, BASE_W, BASE_H);
    g.setDepth(0);
  }

  private buildPortal() {
    const cx = BASE_W / 2;
    const cy = 288;

    const void_ = this.add.graphics();
    void_.fillStyle(0x0a0710, 1);
    void_.fillRoundedRect(cx - 232, 44, 464, 470, { tl: 232, tr: 232, bl: 6, br: 6 });
    void_.setDepth(1);

    this.spiralA = this.add
      .image(cx, cy, "spiral")
      .setDisplaySize(470, 470)
      .setAlpha(0.85)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setDepth(2);
    this.spiralB = this.add
      .image(cx, cy, "spiral")
      .setDisplaySize(320, 320)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setDepth(2);

    this.portalHaze = this.add
      .image(cx, cy, "portalHaze")
      .setDisplaySize(460, 460)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.35)
      .setDepth(2);

    const arch = this.add.image(cx, 30, "runeArch").setOrigin(0.5, 0);
    arch.setDisplaySize(560, 350).setDepth(4).setName("lit");

    const altar = this.add.image(cx, 514, "altar").setOrigin(0.5, 1);
    altar.setDisplaySize(470, 190).setDepth(10).setName("lit");
    this.litProps = [arch, altar];
  }

  private buildPillars() {
    const mk = (x: number, flip: boolean) => {
      const pillar = this.add
        .tileSprite(x, 30, 214, 484, "stoneTile")
        .setOrigin(0)
        .setTileScale(0.42)
        .setTint(0x8a7359)
        .setDepth(3);
      pillar.setName("pillar");

      const top = this.add.image(x + (flip ? 52 : 124), 112, "gargoyleTop");
      top.setDisplaySize(200, 200).setFlipX(flip).setName("lit").setDepth(4);

      const bottom = this.add.image(x + (flip ? 58 : 118), 424, "gargoyleBottom");
      bottom.setDisplaySize(176, 176).setFlipX(flip).setName("lit").setDepth(4);
      return [pillar, top, bottom];
    };
    this.sideLit = [mk(30, false), mk(BASE_W - 244, true)];
  }

  private buildFrame() {
    const g = this.add.graphics();
    const t = 26;
    g.fillStyle(0x6d6a63, 1);
    g.fillRect(0, 0, BASE_W, t);
    g.fillRect(0, BASE_H - t, BASE_W, t);
    g.fillRect(0, 0, t, BASE_H);
    g.fillRect(BASE_W - t, 0, t, BASE_H);

    g.lineStyle(3, 0x9a968c, 1).strokeRect(4, 4, BASE_W - 8, BASE_H - 8);
    g.lineStyle(3, 0x2e2c29, 1).strokeRect(t, t, BASE_W - t * 2, BASE_H - t * 2);

    g.fillStyle(0x3a3833, 1);
    for (let x = 16; x < BASE_W; x += 48) {
      g.fillCircle(x, 13, 3);
      g.fillCircle(x, BASE_H - 13, 3);
    }
    for (let y = 16; y < BASE_H; y += 48) {
      g.fillCircle(13, y, 3);
      g.fillCircle(BASE_W - 13, y, 3);
    }

    g.fillStyle(0x9a6a2f, 1);
    const corner = (cx: number, cy: number, sx: number, sy: number) => {
      g.fillTriangle(cx, cy, cx + 78 * sx, cy, cx, cy + 78 * sy);
    };
    corner(6, 6, 1, 1);
    corner(BASE_W - 6, 6, -1, 1);
    corner(6, BASE_H - 6, 1, -1);
    corner(BASE_W - 6, BASE_H - 6, -1, -1);
  }

  private buildTitle() {
    const cx = BASE_W / 2;
    this.logoGlow = this.add
      .image(cx, 226, "logoGlow")
      .setDisplaySize(560, 300)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.14)
      .setDepth(11);
    this.logo = this.add.image(cx, 226, "logo");
    this.logo.setDisplaySize(520, 291).setDepth(12);
  }

  private buildTorches() {
    const positions = [
      { x: 206, y: 300, flip: false },
      { x: BASE_W - 206, y: 300, flip: true },
    ];

    positions.forEach((p, i) => {
      const bracket = this.add.image(p.x, p.y, "torch").setFlipX(p.flip);
      bracket.setDisplaySize(140, 140).setName("lit").setDepth(6);

      const fx = p.x + (p.flip ? -20 : 20);
      const fy = p.y - 42;

      const glow = this.add
        .image(fx, fy, "torchGlow")
        .setDisplaySize(430, 430)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.5)
        .setDepth(7);
      const halo = this.add
        .image(fx, fy, "torchGlow")
        .setDisplaySize(180, 180)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.7)
        .setDepth(8);
      const core = this.add
        .image(fx, fy - 6, "fireCore")
        .setDisplaySize(52, 76)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(9);

      const fire = this.add.particles(fx, fy, "ember", {
        speed: { min: 12, max: 40 },
        angle: { min: 250, max: 290 },
        gravityY: -110,
        scale: { start: 1.5, end: 0.05 },
        alpha: { start: 0.95, end: 0 },
        lifespan: { min: 380, max: 720 },
        frequency: 22,
        quantity: 2,
        blendMode: "ADD",
        tint: [0xffe9b0, 0xffb43c, 0xf4711d, 0xc03a10],
      });
      fire.setDepth(9);

      const sparks = this.add.particles(fx, fy - 10, "ember", {
        speed: { min: 10, max: 34 },
        angle: { min: 240, max: 300 },
        gravityY: -160,
        scale: { start: 0.5, end: 0 },
        alpha: { start: 1, end: 0 },
        lifespan: { min: 700, max: 1500 },
        frequency: 180,
        quantity: 1,
        blendMode: "ADD",
        tint: [0xffd479, 0xff8a2b],
      });
      sparks.setDepth(9);

      this.torches.push({
        x: fx,
        y: fy,
        seed: i * 4.31 + 1.7,
        glow,
        halo,
        core,
        lit: [bracket],
        emitters: [fire, sparks],
      });
    });
  }

  private buildOverlays() {
    const scan = this.add
      .tileSprite(0, 0, BASE_W, BASE_H, "scanline")
      .setOrigin(0)
      .setAlpha(0.16)
      .setDepth(50);
    scan.setTileScale(1, 1);

    const vig = this.add.graphics().setDepth(51);
    vig.fillStyle(0x000000, 0.35);
    vig.fillRect(0, 0, BASE_W, 30);
    vig.fillRect(0, BASE_H - 30, BASE_W, 30);
  }

  /* ----------------------------------------------------------------- loop */

  override update(_time: number, delta: number) {
    const dt = delta / 1000;
    this.time0 += dt;
    const t = this.time0;

    this.spiralA.rotation += dt * 0.16;
    this.spiralB.rotation -= dt * 0.1;
    this.portalHaze.setAlpha(0.3 + 0.08 * Math.sin(t * 0.9));

    let ambient = 0;
    for (const torch of this.torches) {
      const n = flicker(t, torch.seed);
      const n2 = flicker(t * 1.7, torch.seed + 9.2);
      ambient += n;

      torch.glow.setAlpha(0.42 + 0.14 * n);
      torch.glow.setDisplaySize(420 + 46 * n, 420 + 34 * n2);
      torch.halo.setAlpha(0.6 + 0.18 * n2);
      torch.halo.setDisplaySize(168 + 26 * n2, 176 + 30 * n);
      torch.core.setDisplaySize(48 + 9 * n2, 74 + 16 * n);
      torch.core.x = torch.x + 2.5 * n2;
      torch.core.setAlpha(0.85 + 0.15 * n);

      const tint = warmTint(0x9d8d78, 0xffe0b0, 0.4 + 0.6 * ((n + 1) / 2));
      torch.lit.forEach((o) => o.setTint(tint));
    }

    const a = ambient / Math.max(1, this.torches.length);
    this.sideLit.forEach((group, i) => {
      const n = flicker(t, this.torches[i]?.seed ?? 1);
      const tint = warmTint(0x6d5b46, 0xb08f66, (n + 1) / 2);
      group.forEach((o) => o.setTint(tint));
    });
    const propTint = warmTint(0x7a6650, 0xb99a70, (a + 1) / 2);
    this.litProps.forEach((o) => o.setTint(propTint));

    // O menu React desenha o próprio logo por cima.
    const showLogo = !useGameStore.getState().isTitleMenuOpen;
    this.logo.setVisible(showLogo);
    this.logoGlow.setVisible(showLogo);

    this.logo.y = 226 + Math.sin(t * 1.1) * 3;
    this.logoGlow.setAlpha(0.22 + 0.12 * ((a + 1) / 2) + 0.05 * Math.sin(t * 2.2));
  }
}
