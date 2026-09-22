// Playwright E2E for the lbugr graph viewer (local Shiny app on a seeded
// in-memory LadybugDB fixture).
// GPO/AppLocker host: drive the SYSTEM browser via `channel` (do NOT run
// `npx playwright install` -> that downloads Playwright's own Chromium into
// AppData, which AppLocker kills). Chrome primary, msedge fallback.
// Set SHINY_URL to the app under test (fixture default: port 3987).
const baseURL = process.env.SHINY_URL || 'http://127.0.0.1:3987';

module.exports = {
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 30000,
  expect: { timeout: 20000 },
  reporter: [['list']],
  outputDir: './test-results/artifacts',
  use: {
    // GPO/AppLocker host: default to the SYSTEM browser (chrome).
    // CI (GitHub Actions sets CI=true): bundled Chromium (installed via
    // `npx playwright install chromium` in the workflow).
    channel: process.env.CHROME_CHANNEL || (process.env.CI ? undefined : 'chrome'),
    headless: true,
    // GPO Chrome GPU blackout: under sustained canvas load (many sequential
    // graph tests in one browser process) the GPU/compositor silently stopped
    // painting canvases (G6 initialized OK, 0 pixels, no console errors).
    // Software rendering is deterministic.
    launchOptions: { args: ['--disable-gpu'] },
    baseURL,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 20000,
  },
};
