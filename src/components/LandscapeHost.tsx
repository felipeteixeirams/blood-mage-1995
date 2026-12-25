import React from 'react';

const FRAME_PARAM = 'frame';

/** `?frame=0` abre o jogo direto: é a URL do próprio quadro e a usada nos testes e2e. */
export function shouldHostLandscape(): boolean {
  if (new URLSearchParams(window.location.search).get(FRAME_PARAM) === '0') return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

/** Mesma URL (com os demais parâmetros) sem hospedeira. Absoluta, para nunca sair da origem. */
export function getFrameUrl(href: string): string {
  const url = new URL(href);
  url.searchParams.set(FRAME_PARAM, '0');
  return url.href;
}

/** Recarrega a página inteira: dentro do quadro, a hospedeira também. */
export function reloadWholePage(): void {
  try {
    (window.top ?? window).location.reload();
  } catch {
    // Jogo embutido em página de outra origem: só o próprio documento pode recarregar.
    window.location.reload();
  }
}

/**
 * Janela principal em aparelho de toque: mostra o jogo num iframe da mesma
 * origem que o CSS (`.landscape-host`) gira em retrato. O giro é só CSS para
 * que virar o aparelho nunca recarregue a partida. Ver o ADR 0016.
 */
export const LandscapeHost: React.FC = () => (
  <div className="landscape-host">
    <iframe
      className="landscape-host-frame"
      title="Bloodmage 1995"
      src={getFrameUrl(window.location.href)}
      allow="autoplay; fullscreen; gamepad; screen-wake-lock"
      onLoad={(event) => event.currentTarget.contentWindow?.focus()}
    />
  </div>
);
