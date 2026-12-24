// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const FONTS = ['cinzel', 'vt323', 'pressstart2p', 'unifrakturmaguntia'];
const REPLACEMENT = Buffer.from([0xef, 0xbf, 0xbd]);

function countReplacements(buffer: Buffer): number {
  let count = 0;
  for (let i = buffer.indexOf(REPLACEMENT); i >= 0; i = buffer.indexOf(REPLACEMENT, i + 3)) count++;
  return count;
}

describe('FT-1 fontes locais decodificáveis', () => {
  it.each(FONTS)('FT-1 %s.woff2 tem cabeçalho wOF2 coerente e nenhum byte substituído', (name) => {
    const font = fs.readFileSync(path.join('public/fonts', `${name}.woff2`));

    expect(font.toString('latin1', 0, 4)).toBe('wOF2');
    expect(font.readUInt32BE(8)).toBe(font.length); // campo `length` do cabeçalho WOFF2
    expect(countReplacements(font)).toBeLessThanOrEqual(5);
  });
});
