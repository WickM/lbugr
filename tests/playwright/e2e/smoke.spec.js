// Smoke: app boots, connects to the backend, renders the g6 graph + table,
// and carries the brand (dark/red README theme from brand.yaml).
const { test, expect } = require('@playwright/test');
const { expectGraphCanvas } = require('./helpers');

test('app loads: title, backend status, g6 canvas, table rows', async ({ page }) => {
  const pageErrors = [];
  // Known g6R 0.5.0 library bug (NOT app code): during the initial render
  // burst, g6's edge layout can throw inside the minified g6.js
  // (".forEach is not a function"). Filter this one signature so the smoke
  // test still catches real page errors.
  const KNOWN_G6_ERRORS = [/\.forEach is not a function$/];
  page.on('pageerror', (e) => {
    if (!KNOWN_G6_ERRORS.some((re) => re.test(e.message))) pageErrors.push(e.message);
  });
  await page.goto('/');
  await expect(page).toHaveTitle('LadybugDB Graph Viewer');
  await expect(page.locator('.value-box-title')).toHaveText('Connected');
  await expect(page.locator('.value-box-value')).toHaveText(/\d+ nodes \| \d+ relationships/);
  // The leak guard (view/graph_module.R) can transiently hold multiple
  // canvases during the initial render burst; wait for convergence to one.
  await expectGraphCanvas(page);
  // Brand: :root variables from brand.yaml + the gradient page title.
  await expect(page.locator('h1.lbugr-header-title')).toHaveText('LadybugDB Graph Viewer');
  const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bodyBg, 'body background must be --lb-bg (#030712)').toBe('rgb(3, 7, 18)');
  const titleBg = await page.evaluate(() =>
    getComputedStyle(document.querySelector('h1.lbugr-header-title')).backgroundImage);
  expect(titleBg, 'header title must use the brand gradient').toContain('linear-gradient');
  // reactable renders a div-based table (no <table>/<tr> in the DOM).
  await expect(page.locator('#graph_module-table [role="row"]:not(.rt-tr-header)').first()).toBeVisible();
  expect(pageErrors).toHaveLength(0);
});
