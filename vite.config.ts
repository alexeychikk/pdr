/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { contentPlugin } from './scripts/content-plugin';
import { preloadChunksPlugin } from './scripts/preload-plugin';

/**
 * The entry needs these libraries and shared app modules on every page. Grouping them keeps the
 * first load to a few requests (ADR 0009); everything else is split per route.
 */
const ENTRY_VENDOR =
  /node_modules[\\/]\.pnpm[\\/](react|react-dom|scheduler|react-router|zustand|ts-fsrs|workbox-window)@|node_modules[\\/]\.pnpm[\\/]zod@[^\\/]+[\\/]node_modules[\\/]zod[\\/](v4[\\/](core|mini)|mini)[\\/]/;
const ENTRY_SHELL =
  /[\\/]src[\\/](progress|components[\\/](Button|ContentLink|Icon|Modal|Toast)|features[\\/]stats[\\/](achievements|celebrations|labels|level|streak))[\\/.]/;

/** Content every main page needs (the eager catalogs and the ids index): preloaded with the entry. */
const CONTENT_INDEX = /[\\/]src[\\/]content[\\/](load|contentIndex)\.ts$/;

/** Content images shown from Wikimedia Commons (ADR 0010): cached once viewed, for offline use. */
const COMMONS_IMAGES = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//;

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: {
    assetsInlineLimit: (file) => (file.includes('/src/content/data/media/') ? false : undefined),
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor', test: ENTRY_VENDOR },
            { name: 'shell', test: ENTRY_SHELL },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    contentPlugin(fileURLToPath(new URL('./src/content/data', import.meta.url))),
    preloadChunksPlugin([CONTENT_INDEX]),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/*.svg', 'icons/*.png'],
      manifest: {
        name: 'ПДР України — вивчаємо з нуля',
        short_name: 'ПДР',
        description: 'Вивчення Правил дорожнього руху України з нуля',
        lang: 'uk',
        id: './',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#1d4ed8',
        background_color: '#f5f7fa',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          {
            src: 'icons/icon-maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,jpg,json,webmanifest}'],
        globIgnores: ['404.html'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: COMMONS_IMAGES,
            handler: 'CacheFirst',
            options: {
              cacheName: 'commons-images',
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 90 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    css: false,
    alias: {
      'virtual:pwa-register/react': fileURLToPath(
        new URL('./src/test/stubs/pwa-register-react.ts', import.meta.url),
      ),
    },
  },
});
