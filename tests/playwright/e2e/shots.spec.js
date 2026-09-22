// Vignette screenshots for vignettes/graph-viewer.Rmd (branded app).
// Outputs: vignettes/figures/graph-viewer-full.png,
//          vignettes/figures/graph-viewer-focus.png
const { test } = require('@playwright/test');
const path = require('path');
const {
  expectGraphReady, expectGraphRerender,
  captureGraphInstance, nodeClientPos,
} = require('./helpers');

const FULL = 20;
const CLICKED_NODE = 'TableA:a1';
const OUT = path.resolve(__dirname, '../../../vignettes/figures');

test('screenshot: full branded graph', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  await page.screenshot({ path: path.join(OUT, 'graph-viewer-full.png') });
});

test('screenshot: focused subgraph after a node click', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  await captureGraphInstance(page);
  const p = await nodeClientPos(page, CLICKED_NODE);
  await page.mouse.click(p.x, p.y);
  await expectGraphRerender(page);
  await page.screenshot({ path: path.join(OUT, 'graph-viewer-focus.png') });
});
