import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 5188);
const baseURL = `http://127.0.0.1:${port}`;

// Full Chromium: the default headless shell has no GPU and falls back to SwiftShader.
const desktop = { ...devices['Desktop Chrome'], channel: 'chromium', viewport: { width: 1280, height: 720 } };

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 20_000,
  },
  projects: [
    {
      name: 'desktop-chrome',
      // `metadata.look`: the look specs open the game in (tests/helpers.ts `gameUrl`), whatever the default is.
      metadata: { look: 'classic' },
      use: desktop,
    },
    {
      // Only what depends on how a look draws the town: its screenshots, lights, rain, water and cars.
      name: 'desktop-chrome-town',
      metadata: { look: 'town' },
      testMatch: /(visual-regression|daynight|stadium-match|weather|pond|parking-cars|robot)\.spec\.ts$/,
      use: desktop,
    },
    // Full phone support is not a priority right now, so the phone project is off.
    // {
    //   // Chromium rather than WebKit so multi-touch gestures can be driven through CDP
    //   // Input.dispatchTouchEvent. Real iOS Safari needs a device check.
    //   name: 'mobile-chrome',
    //   metadata: { look: 'classic' },
    //   use: {
    //     ...devices['Pixel 7'],
    //     channel: 'chromium',
    //   },
    // },
  ],
});
