// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const ANIMATED_DIR = path.resolve('public/assets/sprites/player/animated');
const GIF = path.join(ANIMATED_DIR, 'bloodmage_showcase.gif');

describe('FT-2 retrato animado do Blood Mage', () => {
  it('FT-2 verify-assets aprova os binários commitados, sem exceção', () => {
    const result = spawnSync(process.execPath, ['scripts/verify-assets.cjs'], { encoding: 'utf8' });

    expect(result.stderr).not.toContain('CORRUPÇÃO');
    expect(result.status).toBe(0);
  });

  it('FT-2 o GIF commitado é o que o gerador produz do spritesheet oficial', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'showcase-gif-'));
    try {
      const out = path.join(dir, 'showcase.gif');
      const result = spawnSync(
        process.execPath,
        ['scripts/generate_animated_gifs.cjs', 'public/assets/sprites/player/bloodmage.png', out],
        { encoding: 'utf8' },
      );

      expect(result.status).toBe(0);
      expect(fs.readFileSync(out).equals(fs.readFileSync(GIF))).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('FT-2 a pasta animated só tem o GIF usado pela interface, 68x68', () => {
    const header = fs.readFileSync(GIF);

    expect(fs.readdirSync(ANIMATED_DIR)).toEqual(['bloodmage_showcase.gif']);
    expect(header.toString('ascii', 0, 6)).toBe('GIF89a');
    expect([header.readUInt16LE(6), header.readUInt16LE(8)]).toEqual([68, 68]);
  });
});
