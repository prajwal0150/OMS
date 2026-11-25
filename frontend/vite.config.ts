import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Names shared with src/services/pwa/privateCache.ts, which clears the
 * user-dependent cache when a session ends.
 */
const PUBLIC_API_CACHE = 'hps-public-api-v1'
const UPLOADED_IMAGES_CACHE = 'hps-uploaded-images-v1'

/** `GET /api/<module>/public...` - the only API reads that never depend on who asks. */
const PUBLIC_API_PATH = /\/api\/[a-z-]+\/public(\/|$)/
/**
 * Images uploaded through the media library and organization branding. The
 * `documents` folder is deliberately excluded: documents can be restricted to
 * members, units or committees and must never be stored on the device.
 */
const UPLOADED_IMAGE_PATH = /\/uploads\/(media|organization)\/[^/]+\.(png|jpe?g|webp|gif|avif|svg)$/i

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app shows its own "new version available" prompt instead of
      // reloading under someone mid-way through a form.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png', 'push-sw.js'],
      manifest: {
        id: '/',
        name: 'HEAVENLY PATH SUNSARI DISTRICT',
        short_name: 'Heavenly Path',
        description:
          'Organization platform of Heavenly Path, Sunsari District: news, activities, events and announcements, with the member portal and administration workspaces.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#0F172A',
        background_color: '#F8FAFC',
        categories: ['social', 'news', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell: every built JS/CSS/HTML/font/icon file is precached and
        // replaced atomically when a new build is activated.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
        // The Three.js hero scene only runs on desktops (see HeroDepth.tsx).
        // Precaching it would make every phone download ~1 MB it never uses,
        // so it is cached on first use instead (runtime rule below).
        globIgnores: ['**/HeroScene3D-*.js'],
        // The hero artwork is large; allow it in the precache.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        // Web Push display and click handling (public/push-sw.js).
        importScripts: ['/push-sw.js'],
        // SPA navigations are answered from the cached shell. API and upload
        // URLs are never navigations of the app.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/health/],
        runtimeCaching: [
          {
            // Hashed, immutable build chunk: cache it the first time it loads.
            urlPattern: ({ url }) => /\/assets\/HeroScene3D-[\w-]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'hps-optional-chunks-v1',
              expiration: { maxEntries: 4 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Public website data: fresh when online, last copy when offline.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && PUBLIC_API_PATH.test(url.pathname),
            handler: 'NetworkFirst',
            options: {
              cacheName: PUBLIC_API_CACHE,
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 120, maxAgeSeconds: 7 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && UPLOADED_IMAGE_PATH.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: UPLOADED_IMAGES_CACHE,
              expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
              // 0 = opaque cross-origin image responses (API on another host).
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Everything else under /api (auth, tokens, admin and member data,
          // reports, documents) is not matched here and goes straight to the
          // network - nothing private is ever written to a cache.
        ],
      },
      devOptions: {
        // Keep the dev server free of a service worker; test with `npm run preview`.
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      // Keeps the browser on a single origin during development: relative
      // /api and /uploads calls are forwarded to the Express server.
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/uploads': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
})
