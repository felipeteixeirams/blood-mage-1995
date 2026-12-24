// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT = path.resolve('scripts/verify-assets.cjs');
const REPLACEMENT = [0xef, 0xbf, 0xbd];

// Cabeçalho válido seguido de `count` sequências U+FFFD: o caso que passa pela
// checagem de magic bytes e só a contagem pega.
function corrupted(header: string, count: number): Buffer {
  const chunks = Array.from({ length: count }, () => Buffer.from([...REPLACEMENT, 0x00]));
  return Buffer.concat([Buffer.from(header, 'latin1'), ...chunks]);
}

describe('FT-2 verify-assets reprova binário corrompido em public/', () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'verify-assets-'));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  function run(relativePath: string, content: Buffer) {
    const file = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    return spawnSync(process.execPath, [SCRIPT], { cwd: root, encoding: 'utf8' });
  }

  it.each([
    ['public/fonts/x.woff2', 'wOF2'],
    ['public/fonts/x.ttf', '\x00\x01\x00\x00'],
    ['public/assets/x.gif', 'GIF89a'],
    ['public/audio_samples/x.mp3', 'ID3'],
    ['public/x.ogg', 'OggS'],
  ])('FT-2 falha com mais de 5 U+FFFD em %s', (file, header) => {
    const result = run(file, corrupted(header, 6));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(path.basename(file));
  });

  it('FT-2 aceita até 5 ocorrências', () => {
    expect(run('public/fonts/x.woff2', corrupted('wOF2', 5)).status).toBe(0);
  });
});
