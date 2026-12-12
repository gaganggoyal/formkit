import { defineConfig } from '@playwright/test'

// BASE_URL runs the browser tests against a deployed site, such as
// https://photosizekb.com, instead of a local preview of dist/.
const live = process.env.BASE_URL
const baseURL = live || 'http://127.0.0.1:4378'
export default defineConfig({
  testDir: './tests/browser',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: live
    ? undefined
    : {
        command: 'npm run preview -- --host 127.0.0.1 --port 4378',
        url: baseURL,
        timeout: 30000,
      },
})
