import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App';
import { LandscapeHost, shouldHostLandscape } from './components/LandscapeHost';

declare global {
  interface Window {
    /** Script embutido do `index.html`; ausente nos testes sem ele. */
    bootRecovery?: { mounted: () => void; failed: () => void };
  }
}

// Em aparelho de toque esta janela só hospeda o quadro; o jogo (e o service
// worker, registrado em App.tsx) inicia dentro dele, com ?frame=0.
const isLandscapeHost = shouldHostLandscape();

// Monkey-patch AudioContext and HTMLMediaElement to prevent unhandled promise rejections
if (typeof window !== 'undefined') {
  if (window.AudioContext || (window as any).webkitAudioContext) {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    const originalResume = AudioCtx.prototype.resume;
    if (originalResume) {
      AudioCtx.prototype.resume = function() {
        try {
          const promise = originalResume.call(this);
          if (promise && typeof promise.catch === 'function') {
            return promise.catch((_e: any) => {
              // Ignore unhandled DOMExceptions from AudioContext.resume()
            });
          }
          return promise;
        } catch {
          return Promise.resolve();
        }
      };
    }
  }

  if (typeof HTMLMediaElement !== 'undefined' && HTMLMediaElement.prototype.play) {
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      try {
        const promise = originalPlay.call(this);
        if (promise && typeof promise.catch === 'function') {
          return promise.catch((_e: any) => {
            // Ignore unhandled autoplay restriction rejections
          });
        }
        return promise;
      } catch {
        return Promise.resolve();
      }
    };
  }
}

import './index.css';

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
  });
}

/** Avisa o `index.html` que o app abriu. */
function BootSignal() {
  useEffect(() => {
    // Se um efeito da abertura lançar, o ErrorBoundary desmonta isto antes do aviso.
    const timer = setTimeout(() => window.bootRecovery?.mounted());
    return () => clearTimeout(timer);
  }, []);
  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary fallback={<SentryErrorFallback />} onError={() => window.bootRecovery?.failed()}>
      {isLandscapeHost ? <LandscapeHost /> : <App />}
      <BootSignal />
    </Sentry.ErrorBoundary>
  </StrictMode>,
);

function SentryErrorFallback() {
  return (
    <div className="flex h-screen items-center justify-center bg-black text-center text-red-500 font-press-start text-sm p-8">
      <div>
        <p className="text-2xl mb-4">⚠️ ERRO CRÍTICO</p>
        <p className="mb-4">Ocorreu um erro inesperado.</p>
        <p className="text-gray-400 text-xs">
          O erro foi registrado. Recarregue a página para tentar novamente.
        </p>
      </div>
    </div>
  );
}
