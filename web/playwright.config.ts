import { defineConfig, devices } from '@playwright/test'

const API_PORT = 3020
const WEB_PORT = 5193

// Real servers with their own ports and database, so development data is never touched.
export default defineConfig({
  testDir: './e2e',
  // One worker: sign-ups are rate limited by IP address.
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], locale: 'en-GB' } }],
  webServer: [
    {
      command: `bin/rails db:prepare && bin/rails server -p ${API_PORT} -P tmp/pids/e2e.pid`,
      cwd: '../api',
      env: { DB_NAME: 'split_offline_e2e', DB_PORT: process.env.DB_PORT ?? '5442' },
      url: `http://localhost:${API_PORT}/health`,
      timeout: 60_000,
    },
    {
      // The production build: the service worker does not exist in development.
      command: `npm run build && npm run preview -- --port ${WEB_PORT} --strictPort`,
      env: { API_URL: `http://localhost:${API_PORT}` },
      url: `http://localhost:${WEB_PORT}`,
    },
  ],
})
