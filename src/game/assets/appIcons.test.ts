// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

// pngjs não tem tipos no projeto: declara só o que o teste usa.
interface Image {
  width: number;
  height: number;
  data: Buffer;
}
const { PNG } = createRequire(import.meta.url)('pngjs') as {
  PNG: { sync: { read(file: Buffer): Image; write(image: Image): Buffer } };
};

const SCRIPT = path.resolve('scripts/generate-icons.cjs');
const VERIFY = path.resolve('scripts/verify-assets.cjs');
const SPRITE = path.resolve('public/assets/sprites/player/bloodmage.png');
const ICONS: [string, number][] = [
  ['icon-96.png', 96],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['icon-192-maskable.png', 192],
  ['icon-512-maskable.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon.png', 48],
];

describe('ícone do app: busto do mago', () => {
  let root: string;
  let output: string;
  let background: string;

  const generate = (sprite: string, dir: string) => {
    fs.mkdirSync(dir, { recursive: true });
    const result = spawnSync(process.execPath, [SCRIPT, sprite, dir], { encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);
  };
  const read = (dir: string, name: string) => PNG.sync.read(fs.readFileSync(path.join(dir, name)));

  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'app-icons-'));
    output = path.join(root, 'icons');
    background = path.join(root, 'background');
    generate(SPRITE, output);
    // Sprite transparente: sobra só o fundo, para isolar o busto.
    const empty = path.join(root, 'empty.png');
    const sheet = PNG.sync.read(fs.readFileSync(SPRITE));
    sheet.data.fill(0);
    fs.writeFileSync(empty, PNG.sync.write(sheet));
    generate(empty, background);
  });

  afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it.each(ICONS)('IC-1 gera %s com %ipx, igual ao commitado em public/', (name, size) => {
    const icon = read(output, name);

    expect([icon.width, icon.height]).toEqual([size, size]);
    expect(read('public', name).data.equals(icon.data)).toBe(true);
  });

  it('IC-2 index.html aponta para favicon.png e apple-touch-icon.png', () => {
    const html = fs.readFileSync('index.html', 'utf8');

    expect(html).toContain('<link rel="icon" type="image/png" href="/favicon.png">');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png">');
    expect(fs.existsSync('public/favicon.svg')).toBe(false);
  });

  it.each(ICONS.filter(([name]) => name.includes('maskable')))(
    'IC-3 o busto de %s fica no círculo central de 80%% do lado',
    (name, size) => {
      const icon = read(output, name);
      const plain = read(background, name);
      let farthest = 0;

      for (let i = 0; i < icon.data.length; i += 4) {
        if (icon.data.readUInt32BE(i) === plain.data.readUInt32BE(i)) continue;
        const x = (i / 4) % size;
        const y = Math.floor(i / 4 / size);
        // Canto do pixel mais distante do centro.
        farthest = Math.max(farthest, Math.hypot(Math.abs(x + 0.5 - size / 2) + 0.5, Math.abs(y + 0.5 - size / 2) + 0.5));
      }

      expect(farthest).toBeGreaterThan(0);
      expect(farthest).toBeLessThanOrEqual(size * 0.4);
    },
  );

  it.each(ICONS)('IC-4 verify-assets falha com %s regravado como texto', (name) => {
    const cwd = fs.mkdtempSync(path.join(root, 'corrupted-'));
    fs.mkdirSync(path.join(cwd, 'public'));
    const bytes = fs.readFileSync(path.join(output, name));
    fs.writeFileSync(path.join(cwd, 'public', name), Buffer.from(bytes.toString('utf8'), 'utf8'));

    const result = spawnSync(process.execPath, [VERIFY], { cwd, encoding: 'utf8' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(name);
  });
});
