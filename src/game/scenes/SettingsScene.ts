import Phaser from "phaser";
import {
  createGlowTexture,
  createScanlineTexture,
} from "../../utils/uiTextures";
import { generateUITextures } from "../../utils/textureGenerator";
import { logger } from "../../utils/logger";

// Hybrid asset architecture (AGENTS.md): try the real physical asset first;
// create() falls back to the procedural generator only for keys that fail.
import rockTileUrl from "../../assets/ui/rock-tile.jpg";
import stoneTileUrl from "../../assets/ui/stone-tile.jpg";
import cornerUrl from "../../assets/ui/ui-corner.png";
import plaqueUrl from "../../assets/ui/ui-plaque.png";

export const BASE_W = 960;
export const BASE_H = 540;

function flicker(t: number, seed: number) {
  return (
    0.55 * Math.sin(t * 6.9 + seed) +
    0.28 * Math.sin(t * 14.3 + seed * 2.13) +
    0.17 * Math.sin(t * 27.7 + seed * 3.71)
  );
}

/** Só a arte dos Ajustes; textos, opções e interação ficam em SettingsPanel (React). */
export class SettingsScene extends Phaser.Scene {
  private t0 = 0;
  private scan!: Phaser.GameObjects.TileSprite;
  private plaqueGlow!: Phaser.GameObjects.Image;
  private lit: Phaser.GameObjects.Image[] = [];

  constructor() {
    super("settings");
  }

  preload() {
    this.load.image("rockTile", rockTileUrl);
    this.load.image("stoneTile", stoneTileUrl);
    this.load.image("uiCorner", cornerUrl);
    this.load.image("uiPlaque", plaqueUrl);

    this.load.on("loaderror", (fileObj: Phaser.Loader.File) => {
      logger.warn("ASSET_LOADER", `SettingsScene: asset físico não encontrado [${fileObj?.key}] em '${fileObj?.url}'. Fallback procedural ativado.`, {
        key: fileObj?.key,
        url: fileObj?.url,
      });
    });
  }

  create() {
    const uiKeys = ["rockTile", "stoneTile", "uiCorner", "uiPlaque"];
    const missingKeys = uiKeys.filter((k) => !this.textures.exists(k));
    if (missingKeys.length > 0) {
      logger.warn("ASSET_LOADER", `SettingsScene: ${missingKeys.length} asset(s) de UI usando fallback procedural.`, { missingKeys });
      generateUITextures(this, missingKeys);
    }

    createScanlineTexture(this, "scanline");
    createGlowTexture(this, "warmGlow", 512, "rgba(255,176,74,0.7)", "rgba(160,64,12,0.2)");
    createGlowTexture(this, "logoGlow", 512, "rgba(178,26,26,0.55)", "rgba(90,10,10,0.18)");

    this.buildBackdrop();
    this.buildFrame();
    this.buildHeader();
    this.buildScanline();
  }

  private buildBackdrop() {
    const rock = this.add.tileSprite(0, 0, BASE_W, BASE_H, "rockTile").setOrigin(0);
    rock.setTileScale(0.55).setTint(0x2a2c33).setDepth(0);

    const dark = this.add.graphics().setDepth(0);
    dark.fillStyle(0x05060a, 0.75).fillRect(0, 0, BASE_W, BASE_H);

    this.add
      .image(BASE_W / 2, BASE_H / 2, "warmGlow")
      .setDisplaySize(1100, 700)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.06)
      .setDepth(0);
  }

  private buildFrame() {
    const g = this.add.graphics().setDepth(1);
    g.lineStyle(4, 0x11131a, 1).strokeRect(10, 10, BASE_W - 20, BASE_H - 20);
    g.lineStyle(2, 0x3d424f, 1).strokeRect(18, 18, BASE_W - 36, BASE_H - 36);

    const size = 180;
    const mk = (x: number, y: number, fx: boolean, fy: boolean) => {
      const img = this.add.image(x, y, "uiCorner").setOrigin(fx ? 1 : 0, fy ? 1 : 0);
      img.setDisplaySize(size, size).setFlipX(fx).setFlipY(fy).setDepth(2).setAlpha(0.95);
      this.lit.push(img);
      return img;
    };
    mk(14, 14, false, false);
    mk(BASE_W - 14, 14, true, false);
    mk(14, BASE_H - 14, false, true);
    mk(BASE_W - 14, BASE_H - 14, true, true);
  }

  private buildHeader() {
    const cx = BASE_W / 2;
    const plaque = this.add.image(cx, 54, "uiPlaque").setDisplaySize(600, 130).setDepth(3);
    this.lit.push(plaque);

    this.plaqueGlow = this.add
      .image(cx, 56, "logoGlow")
      .setDisplaySize(500, 160)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.16)
      .setDepth(3);
  }

  private buildScanline() {
    this.scan = this.add
      .tileSprite(0, 0, BASE_W, BASE_H, "scanline")
      .setOrigin(0)
      .setAlpha(0.16)
      .setDepth(50);
  }

  override update(_time: number, delta: number) {
    this.t0 += delta / 1000;
    const t = this.t0;
    const n = (flicker(t, 1.7) + 1) / 2;

    this.plaqueGlow.setAlpha(0.12 + 0.08 * n + 0.04 * Math.sin(t * 1.6));
    this.scan.setAlpha(this.registry.get("crtFilter") ? 0.16 : 0);

    const level = 0.55 + 0.45 * n;
    const tint = Phaser.Display.Color.GetColor(
      Math.round(150 + 70 * level),
      Math.round(142 + 62 * level),
      Math.round(132 + 46 * level),
    );
    this.lit.forEach((o) => o.setTint(tint));
  }
}
