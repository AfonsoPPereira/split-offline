import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  // Same origin as the API, as in production: the session cookie needs no CORS.
  server: { proxy: { '/api': process.env.API_URL ?? 'http://localhost:3010' } },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
})
