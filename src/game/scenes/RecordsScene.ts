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
import cornerUrl from "../../assets/ui/ui-corner.png";
import plaqueUrl from "../../assets/ui/ui-plaque.png";

export const BASE_W = 960;
export const BASE_H = 540;

export type { RecordEntry } from "../../utils/recordEntries";

function flicker(t: number, seed: number) {
  return (
    0.55 * Math.sin(t * 6.9 + seed) +
    0.28 * Math.sin(t * 14.3 + seed * 2.13) +
    0.17 * Math.sin(t * 27.7 + seed * 3.71)
  );
}

/** Draws a small 16-bit golden chalice/trophy into a graphics object. */
export function drawTrophy(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number) {
  const gold = 0xe0b34a;
  const dark = 0x7a5312;
  const light = 0xffe9a8;
  g.fillStyle(dark, 1);
  g.fillRect(x - 9 * s, y + 9 * s, 18 * s, 3 * s);
  g.fillRect(x - 6 * s, y + 6 * s, 12 * s, 3 * s);
  g.fillStyle(gold, 1);
  g.fillRect(x - 2 * s, y + 1 * s, 4 * s, 6 * s);
  g.fillRect(x - 8 * s, y - 10 * s, 16 * s, 7 * s);
  g.fillRect(x - 6 * s, y - 3 * s, 12 * s, 3 * s);
  g.fillRect(x - 4 * s, y, 8 * s, 2 * s);
  // handles
  g.fillRect(x - 12 * s, y - 9 * s, 3 * s, 6 * s);
  g.fillRect(x + 9 * s, y - 9 * s, 3 * s, 6 * s);
  g.fillStyle(light, 1);
  g.fillRect(x - 6 * s, y - 9 * s, 3 * s, 5 * s);
}

export class RecordsScene extends Phaser.Scene {
  private t0 = 0;
  private lit: Phaser.GameObjects.Image[] = [];
  private plaqueGlow!: Phaser.GameObjects.Image;

  constructor() {
    super("records");
  }

  preload() {
    this.load.image("rockTile", rockTileUrl);
    this.load.image("uiCorner", cornerUrl);
    this.load.image("uiPlaque", plaqueUrl);

    this.load.on("loaderror", (fileObj: Phaser.Loader.File) => {
      logger.warn("ASSET_LOADER", `RecordsScene: asset físico não encontrado [${fileObj?.key}] em '${fileObj?.url}'. Fallback procedural ativado.`, {
        key: fileObj?.key,
        url: fileObj?.url,
      });
    });
  }

  create() {
    const uiKeys = ["rockTile", "uiCorner", "uiPlaque"];
    const missingKeys = uiKeys.filter((k) => !this.textures.exists(k));
    if (missingKeys.length > 0) {
      logger.warn("ASSET_LOADER", `RecordsScene: ${missingKeys.length} asset(s) de UI usando fallback procedural.`, { missingKeys });
      generateUITextures(this, missingKeys);
    }

    createScanlineTexture(this, "scanline");
    createGlowTexture(this, "logoGlow", 512, "rgba(178,26,26,0.55)", "rgba(90,10,10,0.18)");
    createGlowTexture(this, "warmGlow", 512, "rgba(255,176,74,0.7)", "rgba(160,64,12,0.2)");

    this.buildBackdrop();
    this.buildFrame();
    this.buildHeader();
    this.buildOverlays();
  }

  private buildBackdrop() {
    const rock = this.add.tileSprite(0, 0, BASE_W, BASE_H, "rockTile").setOrigin(0);
    rock.setTileScale(0.55).setTint(0x2a2c33).setDepth(0);
    this.add.graphics().setDepth(0).fillStyle(0x05060a, 0.62).fillRect(0, 0, BASE_W, BASE_H);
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

    const size = 190;
    const mk = (x: number, y: number, fx: boolean, fy: boolean) => {
      const img = this.add.image(x, y, "uiCorner").setOrigin(fx ? 1 : 0, fy ? 1 : 0);
      img.setDisplaySize(size, size).setFlipX(fx).setFlipY(fy).setDepth(2).setAlpha(0.95);
      this.lit.push(img);
    };
    mk(14, 14, false, false);
    mk(BASE_W - 14, 14, true, false);
    mk(14, BASE_H - 14, false, true);
    mk(BASE_W - 14, BASE_H - 14, true, true);
  }

  private buildHeader() {
    const cx = BASE_W / 2;
    const plaque = this.add.image(cx, 64, "uiPlaque").setDisplaySize(560, 120).setDepth(3);
    this.lit.push(plaque);
    this.plaqueGlow = this.add
      .image(cx, 64, "logoGlow")
      .setDisplaySize(480, 160)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.16)
      .setDepth(3);

    const trophyY = 64;
    const trophy = this.add.graphics().setDepth(5);
    drawTrophy(trophy, cx - 186, trophyY, 1.35);
    drawTrophy(trophy, cx + 186, trophyY, 1.35);
  }

  private buildOverlays() {
    this.add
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
    const tint = Phaser.Display.Color.GetColor(
      Math.round(150 + 70 * n),
      Math.round(142 + 62 * n),
      Math.round(132 + 46 * n),
    );
    this.lit.forEach((o) => o.setTint(tint));
  }
}
