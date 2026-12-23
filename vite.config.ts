import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const isGhPages = process.env.DEPLOY_TARGET === 'gh-pages';
const basePath = isGhPages ? '/riftdiff/' : '/';

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'RiftDiff — Draft & Build Tática para Wild Rift',
        short_name: 'RiftDiff',
        description: 'Vença o draft de Wild Rift em menos de 15 segundos. Picks, builds reativas, runas e plano de jogo 100% determinístico.',
        theme_color: '#08090C',
        background_color: '#08090C',
        display: 'standalone',
        orientation: 'portrait',
        scope: basePath,
        start_url: basePath,
        lang: 'pt-BR',
        categories: ['games', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/(ddragon\.leagueoflegends\.com|game\.gtimg\.cn|www\.wildriftfire\.com)\/.*\.(png|jpg|webp)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'riftdiff-media-cache',
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    host: true,
  },
});
