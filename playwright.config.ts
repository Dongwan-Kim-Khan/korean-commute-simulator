import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  // one at a time: two pictures drawn at once would share the graphics card, and game time would no longer keep up with real time
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: 'http://127.0.0.1:5190',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://127.0.0.1:5190',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    {
      name: 'laptop',
      // the whole Chromium and not its headless shell: that one draws without the graphics card
      use: { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1280, height: 720 } },
    },
  ],
});
