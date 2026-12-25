// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/** Build de verdade: a duplicata só aparece no `sw.js` gerado, depois da união das listas do plugin. */
describe('precache do PWA', () => {
  const root = path.resolve(__dirname, '..');
  const outDir = mkdtempSync(path.join(tmpdir(), 'bloodmage-sw-'));
  let urls: string[] = [];

  beforeAll(async () => {
    // O Vitest põe NODE_ENV=test, e o build sairia de desenvolvimento.
    vi.stubEnv('NODE_ENV', 'production');
    await build({
      root,
      configFile: path.join(root, 'vite.config.ts'),
      logLevel: 'error',
      build: { outDir, emptyOutDir: true },
    });
    const sw = readFileSync(path.join(outDir, 'sw.js'), 'utf8');
    urls = [...sw.matchAll(/\{url:"([^"]+)",revision:/g)].map((match) => match[1]);
  }, 180_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(outDir, { recursive: true, force: true });
  });

  it('PC-1 o sw.js lista cada arquivo uma única vez', () => {
    expect(urls).toEqual(expect.arrayContaining(['index.html', 'favicon.png', 'icon-192.png', 'robots.txt']));
    expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
  });
});
