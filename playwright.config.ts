import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests',
  use: {
    baseURL: process.env.MOYU_URL || 'http://127.0.0.1:5187/',
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  },
  webServer: process.env.MOYU_URL
    ? undefined
    : {
        command: 'npm run dev -- --host 127.0.0.1 --port 5187 --strictPort',
        url: 'http://127.0.0.1:5187',
        reuseExistingServer: true,
      },
  fullyParallel: true,
  workers: 3,
  timeout: 25000,
})
