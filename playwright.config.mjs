import { defineConfig, devices } from '@playwright/test'

// End to end tests of the built portal, against a mocked REST API (see
// tests/e2e/api.mjs). The screenshots are compared in the Playwright image,
// as in CI: npm run test:e2e:docker
const PORT = 4180

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', {open: 'never'}]] : 'list',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
    },
  },
  use: {
    baseURL: `http://127.0.0.1:${PORT}/testbed/`,
    timezoneId: 'Europe/Paris',
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  // the light project draws in light mode whatever the system of the machine
  projects: [
    {name: 'chromium', use: {...devices['Desktop Chrome'], viewport: {width: 1280, height: 900}}},
    // the same tests with the system in dark mode: the portal follows it
    {name: 'chromium-dark', use: {...devices['Desktop Chrome'], viewport: {width: 1280, height: 900}, colorScheme: 'dark'}},
  ],
  webServer: {
    // the API of the portal is https://iotlab.test/api/, answered by the tests
    command: `npx vite build --mode dev --outDir dist-e2e && npx vite preview --mode dev --outDir dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}/testbed/`,
    env: {VUE_APP_IOTLAB_HOST: 'iotlab.test'},
    reuseExistingServer: !process.env.CI,
    timeout: 180000,
  },
})
