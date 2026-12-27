// @vitest-environment node
import { createHash } from 'node:crypto';
import fs, { appendFileSync, cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'vite';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const ROOT = path.resolve(__dirname, '..');
const VERCEL_JSON = path.join(ROOT, 'vercel.json');

interface PrecacheEntry {
  url: string;
  revision: string;
  /** Hash do arquivo no build: acha a mesma imagem publicada com dois nomes. */
  content: string;
}

/** Build de verdade: a lista só existe no `sw.js` gerado, depois da união das listas do plugin. */
async function buildPrecache(publicDir = path.join(ROOT, 'public')): Promise<PrecacheEntry[]> {
  const outDir = mkdtempSync(path.join(tmpdir(), 'bloodmage-sw-'));
  try {
    await build({
      root: ROOT,
      configFile: path.join(ROOT, 'vite.config.ts'),
      publicDir,
      logLevel: 'error',
      build: { outDir, emptyOutDir: true },
    });
    const sw = readFileSync(path.join(outDir, 'sw.js'), 'utf8');
    return [...sw.matchAll(/\{url:"([^"]+)",revision:(null|"[^"]+")/g)].map(([, url, revision]) => ({
      url,
      revision,
      content: createHash('sha256').update(readFileSync(path.join(outDir, url))).digest('hex'),
    }));
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

/** Builds seguintes leem o `vercel.json` alterado, sem tocar no arquivo. */
function mockVercelJson(change: (config: { headers: { headers: object[] }[]; cleanUrls?: boolean }) => void): void {
  const config = JSON.parse(readFileSync(VERCEL_JSON, 'utf8'));
  change(config);
  const original = fs.readFileSync;
  vi.spyOn(fs, 'readFileSync').mockImplementation(((file: string, options: BufferEncoding) =>
    file === VERCEL_JSON ? JSON.stringify(config) : original(file, options)) as typeof fs.readFileSync);
}

describe('precache do PWA', () => {
  let entries: PrecacheEntry[] = [];
  /** Arquivos com nome ou revisão diferentes do build de referência. */
  const changedFrom = (other: PrecacheEntry[]) =>
    other.filter(({ url, revision }) => !entries.some((entry) => entry.url === url && entry.revision === revision));

  beforeAll(async () => {
    // O Vitest põe NODE_ENV=test, e o build sairia de desenvolvimento.
    vi.stubEnv('NODE_ENV', 'production');
    entries = await buildPrecache();
  }, 180_000);

  afterEach(() => vi.restoreAllMocks());
  afterAll(() => vi.unstubAllEnvs());

  it('PC-1 o sw.js lista cada arquivo uma única vez', () => {
    const urls = entries.map((entry) => entry.url);
    expect(urls).toEqual(expect.arrayContaining(['index.html', 'favicon.png', 'icon-192.png', 'robots.txt']));
    expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
  });

  it('OF-3 o sw.js lista as texturas .jpg e o retrato .gif', () => {
    const urls = entries.map((entry) => entry.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^assets\/rock-tile-[\w-]+\.jpg$/),
        expect.stringMatching(/^assets\/stone-tile-[\w-]+\.jpg$/),
        'assets/sprites/player/animated/bloodmage_showcase.gif',
      ]),
    );
  });

  it('AG-6 o sw.js lista cada textura uma única vez', () => {
    const textures = entries.filter(({ url }) => /\.(png|jpg|gif|svg)$/.test(url));
    const jpgs = textures
      .filter(({ url }) => url.endsWith('.jpg'))
      .map(({ url }) => path.basename(url).replace(/(-[\w-]{8})?\.jpg$/, ''));
    expect(jpgs.sort()).toEqual(['rock-tile', 'stone-tile']);
    const repeated = textures
      .map(({ url, content }) => ({ url, same: textures.filter((other) => other.content === content) }))
      .filter(({ same }) => same.length > 1)
      .map(({ url }) => url);
    // Única repetição que sobra: o baú mestre e o virado para o sul, duas chaves obrigatórias
    // do assetManifest.json. Qualquer outra imagem repetida reprova.
    expect(repeated.sort()).toEqual(['assets/sprites/items/chest.png', 'assets/sprites/items/chest/south.png']);
  });

  it('OF-4 mudar uma fonte gera revisão nova só para ela', async () => {
    const publicDir = mkdtempSync(path.join(tmpdir(), 'bloodmage-public-'));
    try {
      cpSync(path.join(ROOT, 'public'), publicDir, { recursive: true });
      appendFileSync(path.join(publicDir, 'fonts/vt323.woff2'), 'x');
      const other = await buildPrecache(publicDir);
      expect(other).toHaveLength(entries.length);
      expect(changedFrom(other).map((entry) => entry.url)).toEqual(['fonts/vt323.woff2']);
    } finally {
      rmSync(publicDir, { recursive: true, force: true });
    }
  }, 180_000);

  it('OF-4 os arquivos com hash no nome seguem sem revisão', () => {
    const hashed = entries.filter(({ url }) => /^assets\/[\w-]+\.(js|css)$/.test(url));
    expect(hashed.length).toBeGreaterThan(0);
    expect(hashed.filter(({ revision }) => revision !== 'null')).toEqual([]);
  });

  it('RC-5 mudar só os cabeçalhos do vercel.json gera revisão nova do index.html', async () => {
    mockVercelJson((config) => config.headers[0].headers.push({ key: 'X-Teste', value: '1' }));
    const other = await buildPrecache();
    expect(other).toHaveLength(entries.length);
    expect(changedFrom(other).map((entry) => entry.url)).toEqual(['index.html']);
  }, 180_000);

  it('RC-5 o resto do vercel.json não gera versão nova', async () => {
    mockVercelJson((config) => {
      config.cleanUrls = true;
    });
    expect(changedFrom(await buildPrecache())).toEqual([]);
  }, 180_000);
});

describe('recuperação da abertura', () => {
  it('RC-1 a CSP do vercel.json aceita o script embutido do index.html', () => {
    const config = JSON.parse(readFileSync(VERCEL_JSON, 'utf8')) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const csp = config.headers[0].headers.find((header) => header.key === 'Content-Security-Policy')?.value ?? '';
    const scriptSrc = csp.split(';').find((directive) => directive.trim().startsWith('script-src ')) ?? '';
    expect(scriptSrc).toContain("'unsafe-inline'");
    // Nonce ou hash na diretiva faz o navegador ignorar 'unsafe-inline'.
    expect(scriptSrc).not.toMatch(/'(nonce|sha\d+)-/);
  });
});
