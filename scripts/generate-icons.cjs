// Gera os ícones do app (busto do mago) a partir do spritesheet oficial do jogador.
// Uso (da raiz): node scripts/generate-icons.cjs [spritesheet.png] [pasta-de-saida]
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const SPRITE_PATH = 'public/assets/sprites/player/bloodmage.png';
const OUT_DIR = 'public';

// Medidas na base 512.
const BASE = 512;
const CROP = { x: 14, y: 14, width: 40, height: 36 };
const BUST = { x: 56, y: 96, width: 400, height: 360 };
const MASKABLE_SCALE = 0.7;
const MASKABLE_BUST = {
  x: (BASE - BUST.width * MASKABLE_SCALE) / 2,
  y: (BASE - BUST.height * MASKABLE_SCALE) / 2,
  width: BUST.width * MASKABLE_SCALE,
  height: BUST.height * MASKABLE_SCALE,
};
const GRADIENT = {
  x: 256,
  y: 240,
  inner: 30,
  outer: 300,
  stops: [
    { at: 0, rgb: [0x8b, 0x10, 0x18] },
    { at: 0.55, rgb: [0x3a, 0x07, 0x0d] },
    { at: 1, rgb: [0x0d, 0x05, 0x08] },
  ],
};
// Traço centrado no retângulo (x, y, side, side).
const FRAMES = [
  { x: 22, y: 22, side: 468, line: 14, rgb: [0xc8, 0x91, 0x2e] },
  { x: 36, y: 36, side: 440, line: 6, rgb: [0x5a, 0x3a, 0x0c] },
];

const ICONS = [
  { name: 'icon-96.png', size: 96 },
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'icon-192-maskable.png', size: 192, maskable: true },
  { name: 'icon-512-maskable.png', size: 512, maskable: true },
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'favicon.png', size: 48 },
];

function backgroundAt(x, y) {
  const { inner, outer, stops } = GRADIENT;
  const distance = Math.hypot(x - GRADIENT.x, y - GRADIENT.y);
  const t = Math.min(Math.max((distance - inner) / (outer - inner), 0), 1);
  const next = stops.findIndex((stop, i) => i > 0 && t <= stop.at);
  const from = stops[next - 1];
  const to = stops[next];
  const k = (t - from.at) / (to.at - from.at);
  return from.rgb.map((channel, i) => Math.round(channel + (to.rgb[i] - channel) * k));
}

function frameAt(x, y) {
  return FRAMES.find((frame) => {
    const half = frame.line / 2;
    const near = Math.min(x - frame.x, y - frame.y, frame.x + frame.side - x, frame.y + frame.side - y);
    return near >= -half && near < half;
  });
}

// Vizinho mais próximo: cada pixel de saída amostra um único ponto, sem suavização.
function renderIcon({ sprite, size, maskable = false }) {
  const icon = new PNG({ width: size, height: size });
  const bust = maskable ? MASKABLE_BUST : BUST;
  const step = BASE / size;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5) * step;
      const y = (py + 0.5) * step;
      let rgb = backgroundAt(x, y);

      const u = Math.floor(((x - bust.x) / bust.width) * CROP.width);
      const v = Math.floor(((y - bust.y) / bust.height) * CROP.height);
      if (u >= 0 && u < CROP.width && v >= 0 && v < CROP.height) {
        const source = ((CROP.y + v) * sprite.width + CROP.x + u) * 4;
        const alpha = sprite.data[source + 3] / 255;
        rgb = rgb.map((channel, i) => Math.round(sprite.data[source + i] * alpha + channel * (1 - alpha)));
      }

      const frame = maskable ? undefined : frameAt(x, y);
      icon.data.set([...(frame ? frame.rgb : rgb), 255], (py * size + px) * 4);
    }
  }

  return PNG.sync.write(icon);
}

const [spritePath = SPRITE_PATH, outDir = OUT_DIR] = process.argv.slice(2);
const sprite = PNG.sync.read(fs.readFileSync(spritePath));

for (const { name, size, maskable } of ICONS) {
  fs.writeFileSync(path.join(outDir, name), renderIcon({ sprite, size, maskable }));
  console.log(`Ícone gerado: ${path.join(outDir, name)} (${size}x${size})`);
}
