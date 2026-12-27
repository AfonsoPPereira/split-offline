import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the app is closed. Reloading by itself could lose a half-written expense.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: { navigateFallbackDenylist: [/^\/(api|up|health)(\/|$)/] },
      manifest: {
        name: 'Split Offline',
        short_name: 'Split',
        description: 'Shared expenses that keep working without a connection.',
        theme_color: '#0f766e',
        background_color: '#f6f7f6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Same origin as the API, as in production: the session cookie needs no CORS.
  server: { proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:3010', ws: true } } },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
