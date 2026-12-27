import { createHash } from 'node:crypto';
import fs from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * O service worker serve o `index.html` com os cabeçalhos da publicação em que ele foi baixado.
 * O hash dos cabeçalhos no HTML faz uma mudança só neles contar como versão nova.
 */
function vercelHeadersRevision(): Plugin {
  return {
    name: 'bloodmage-vercel-headers-revision',
    apply: 'build',
    transformIndexHtml() {
      const { headers } = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'vercel.json'), 'utf8'));
      const content = createHash('sha256').update(JSON.stringify(headers)).digest('hex').slice(0, 16);
      return [{ tag: 'meta', attrs: { name: 'headers-revision', content }, injectTo: 'head' }];
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      vercelHeadersRevision(),
      VitePWA({
        registerType: 'prompt',
        strategies: 'generateSW',
        // Só o que o `globPatterns` abaixo não pega: arquivo listado pelos dois entra
        // duas vezes no `sw.js` e, com revisões diferentes, o Workbox aborta o precache.
        includeAssets: [
          'robots.txt',
          'audio_samples/*.mp3',
        ],
        workbox: {
          globPatterns: [
            '**/*.{js,css,html,woff2,ttf,png,jpg,gif,svg}',
          ],
          // Aumentar tamanho máximo de cache para 5MB (Phaser é pesado)
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          // Sem revisão só o que tem hash no nome. As fontes têm nome fixo: precisam de revisão.
          dontCacheBustURLsMatching: /^(?!fonts\/).+\.(js|css|woff2)$/,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@assets': path.resolve(__dirname, 'attached_assets'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Phaser only loads once the player leaves the menu (App.tsx lazy-
          // loads PhaserGame), so splitting it from app code lets browsers
          // cache it independently — it changes far less often than
          // gameplay code. Everything else from node_modules goes into a
          // shared vendor chunk instead of being duplicated per entry point.
          manualChunks(id: string): string | undefined {
            if (id.includes('node_modules/phaser')) return 'phaser';
            if (id.includes('node_modules')) return 'vendor';
            return undefined;
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: Number(process.env.PORT) || 3000,
      strictPort: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify-file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
