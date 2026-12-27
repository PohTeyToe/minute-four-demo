import { defineConfig } from '@playwright/test'

import { baseURL } from './tests/base.mjs'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  workers: 1,
  retries: 0,
  timeout: 120000,
  expect: { timeout: 10000 },
  use: { baseURL, headless: true },
  reporter: 'line',
  projects: ['chromium', 'firefox', 'webkit'].flatMap((browserName) =>
    [1440, 390].map((width) => ({
      name: browserName + '-' + width,
      use: {
        browserName,
        viewport: { width, height: width === 1440 ? 900 : 844 },
        hasTouch: width === 390,
      },
    })),
  ),
  webServer: {
    command: 'python3 -m http.server ' + new URL(baseURL).port + ' --bind 127.0.0.1',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore',
  },
})
