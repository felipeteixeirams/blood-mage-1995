#!/usr/bin/env node
/**
 * Gera o retrato animado do Blood Mage (bloodmage_showcase.gif) a partir do
 * spritesheet oficial montado por build_bloodmage_spritesheet.cjs.
 *
 * Uso (da raiz do repositório ou de qualquer lugar):
 *   node scripts/generate_animated_gifs.cjs [spritesheet.png] [saida.gif]
 *
 * Sequência, toda na direção south: idle (2x), walk (8 quadros), cast (6 quadros).
 * Cada quadro é uma célula 68x68 inteira do spritesheet, com fundo transparente.
 */
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const { GifWriter } = require('omggif');

const SHEET_PATH = process.argv[2] || path.resolve(__dirname, '../public/assets/sprites/player/bloodmage.png');
const OUT_PATH =
  process.argv[3] || path.resolve(__dirname, '../public/assets/sprites/player/animated/bloodmage_showcase.gif');

const CELL = 68;
const DELAY_CS = 12; // centésimos de segundo por quadro
const WALK_ROW = 1; // primeira linha de walk = south
const CAST_ROW = 9; // primeira linha de cast = south
const TRANSPARENT = 0; // índice da paleta reservado

// [coluna, linha] no spritesheet
const FRAMES = [
  [0, 0],
  [0, 0],
  ...Array.from({ length: 8 }, (_, col) => [col, WALK_ROW]),
  ...Array.from({ length: 6 }, (_, col) => [col, CAST_ROW]),
];

/** Converte uma célula em índices de paleta, acrescentando as cores novas. */
function indexCell({ sheet, col, row, palette }) {
  const pixels = new Uint8Array(CELL * CELL);
  let opaque = 0;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const i = ((row * CELL + y) * sheet.width + col * CELL + x) * 4;
      if (sheet.data[i + 3] < 128) continue;
      const color = (sheet.data[i] << 16) | (sheet.data[i + 1] << 8) | sheet.data[i + 2];
      if (!palette.has(color)) palette.set(color, palette.size + 1);
      pixels[y * CELL + x] = palette.get(color);
      opaque++;
    }
  }
  if (opaque === 0) throw new Error(`Célula vazia no spritesheet: coluna ${col}, linha ${row}.`);
  return pixels;
}

function main() {
  const sheet = PNG.sync.read(fs.readFileSync(SHEET_PATH));
  if (sheet.width < 8 * CELL || sheet.height < (CAST_ROW + 1) * CELL) {
    throw new Error(`Spritesheet ${sheet.width}x${sheet.height} não tem a grade esperada de células ${CELL}x${CELL}.`);
  }

  const palette = new Map();
  const frames = FRAMES.map(([col, row]) => indexCell({ sheet, col, row, palette }));
  if (palette.size > 255) {
    throw new Error(`Os quadros usam ${palette.size} cores; o GIF comporta 255 além da transparente.`);
  }

  let size = 2;
  while (size < palette.size + 1) size *= 2;
  const colors = new Array(size).fill(0);
  for (const [color, index] of palette) colors[index] = color;

  const buffer = Buffer.alloc(1024 + frames.length * CELL * CELL * 2);
  const writer = new GifWriter(buffer, CELL, CELL, { palette: colors, loop: 0 });
  for (const pixels of frames) {
    // disposal 2: limpa o quadro anterior, senão a transparência acumula rastro
    writer.addFrame(0, 0, CELL, CELL, pixels, { delay: DELAY_CS, transparent: TRANSPARENT, disposal: 2 });
  }
  const gif = buffer.subarray(0, writer.end());

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, gif);
  console.log(`${OUT_PATH}: ${CELL}x${CELL}, ${frames.length} quadros, ${palette.size} cores, ${gif.length} bytes`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
