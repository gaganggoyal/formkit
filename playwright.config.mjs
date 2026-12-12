import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4378'
export default defineConfig({
  testDir: './tests/browser',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.FORMKIT_BROWSER },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4378',
    url: baseURL,
    timeout: 30000,
  },
})
