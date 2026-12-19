import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  // One at a time: parallel browsers make the timing-based audio checks noisy on small runners.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8130',
    locale: 'en-US',
    permissions: ['microphone'],
    trace: 'retain-on-failure',
    // Chromium's synthetic microphone: a periodic beep, so there is real audio to encode.
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Tests run against the production build, including its service worker.
  webServer: { command: 'npm run preview', url: 'http://localhost:8130', reuseExistingServer: !process.env.CI },
});
