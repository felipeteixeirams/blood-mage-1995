import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { LandscapeHost, getFrameUrl, reloadWholePage, shouldHostLandscape } from './LandscapeHost';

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

  it('AT-4 recarrega a hospedeira a partir do quadro e, sem acesso a ela, o próprio documento', () => {
    const reloadTop = vi.fn();
    const reloadFrame = vi.fn();
    vi.stubGlobal('window', { top: { location: { reload: reloadTop } }, location: { reload: reloadFrame } });
    reloadWholePage();
    expect(reloadTop).toHaveBeenCalledTimes(1);
    expect(reloadFrame).not.toHaveBeenCalled();

    reloadTop.mockImplementation(() => {
      throw new DOMException('outra origem', 'SecurityError');
    });
    reloadWholePage();
    expect(reloadFrame).toHaveBeenCalledTimes(1);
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
