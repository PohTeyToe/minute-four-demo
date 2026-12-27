import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5314'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  workers: 1,
  retries: 0,
  timeout: 45000,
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
    command: 'npm start',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'ignore',
  },
})
