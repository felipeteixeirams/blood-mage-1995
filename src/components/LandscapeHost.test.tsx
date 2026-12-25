import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LandscapeHost, getFrameUrl, shouldHostLandscape } from './LandscapeHost';

// jsdom não calcula leiaute: giro, toque e troca de orientação são medidos em
// tests/e2e/landscape-host.spec.ts.
function mockPointer(coarse: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: coarse && query === '(pointer: coarse)' }));
}

describe('LandscapeHost', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('PF-1 aparelho de toque usa a hospedeira, exceto com ?frame=0', () => {
    mockPointer(true);
    expect(shouldHostLandscape()).toBe(true);
    window.history.replaceState(null, '', '/?frame=0');
    expect(shouldHostLandscape()).toBe(false);
  });

  it('PF-4 aparelho sem toque não usa a hospedeira', () => {
    mockPointer(false);
    expect(shouldHostLandscape()).toBe(false);
  });

  it('PF-1 o quadro abre a mesma URL sem hospedeira e com as permissões do jogo', () => {
    expect(getFrameUrl('https://jogo.test/?view=records#a')).toBe('https://jogo.test/?view=records&frame=0#a');
    expect(getFrameUrl('https://jogo.test//outro.test/')).toBe('https://jogo.test//outro.test/?frame=0');
    expect(renderToStaticMarkup(<LandscapeHost />)).toContain('allow="autoplay; fullscreen; gamepad; screen-wake-lock"');
  });

  it('FP-1 no app instalado a hospedeira calcula a altura a partir de 100lvh', () => {
    const css = readFileSync('src/index.css', 'utf8');
    const standalone = css.match(/@media \(display-mode: standalone\) \{\s*\.landscape-host \{([^}]*)\}/);
    expect(standalone?.[1]).toMatch(/[^-]height: 100lvh;/);
    expect(standalone?.[1]).toContain(
      '--host-height: calc(100lvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));',
    );
    // Só vence a regra base se vier depois dela.
    expect(standalone?.index).toBeGreaterThan(css.indexOf('.landscape-host {'));
  });

  it('FP-2 em aba do navegador a hospedeira continua em 100dvh', () => {
    const css = readFileSync('src/index.css', 'utf8');
    const base = css.match(/^\.landscape-host \{([^}]*)\}/m)?.[1];
    expect(base).toMatch(/[^-]height: 100dvh;/);
    expect(base).toContain('--host-height: calc(100dvh - ');
    expect(base).not.toContain('lvh');
  });

  it('PF-6 o vercel.json só permite enquadramento pela própria origem', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
      headers: { source: string; headers: { key: string; value: string }[] }[];
    };
    expect(config.headers.map((rule) => rule.source)).toEqual(['/(.*)']);
    const header = (key: string) => config.headers[0].headers.find((entry) => entry.key === key)?.value;
    expect(header('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(header('Content-Security-Policy')).toMatch(/frame-ancestors 'self';/);
  });
});
