import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  const base = process.env.FARM_APP_BASE_PATH === '/farm/' ? '/farm/' : '/';
  return {
    base,
    plugins: [
      {
        name: 'suppress-hmr-client-ws-error',
        transform(code, id) {
          if (id.includes('client') || id.includes('@vite')) {
            return code
              .replace(/ws\.send\(JSON\.stringify\(data\)\);/g, 'ws?.send?.(JSON.stringify(data));')
              .replace(/wsTransport\.send\(data\);/g, 'wsTransport?.send?.(data);');
          }
        }
      },
      react(), 
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: base,
          name: 'QK Farm Management',
          short_name: 'QK Farm Management',
          lang: 'en',
          description: 'QK Farm Management — Livestock pedigree, rotational grazing, harvest yields, and veterinary records.',
          theme_color: '#0d0f12',
          background_color: '#090a0d',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: base,
          scope: base,
          categories: ['business', 'productivity', 'utilities'],
          shortcuts: [
            {
              name: 'Daily Farm Briefing',
              short_name: 'Briefing',
              description: 'Open Daily Farm Briefing',
              url: `${base}?tab=dashboard`
            },
            {
              name: 'Livestock Registry',
              short_name: 'Livestock',
              description: 'Open Livestock Herd & Pedigrees',
              url: `${base}?tab=livestock`
            }
          ],
          icons: [
            {
              src: `${base}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${base}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname || '.', '.'),
      },
    },
    server: {
      // Disable forwarding browser console to WebSocket server
      forwardConsole: false,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
