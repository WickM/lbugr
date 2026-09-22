// Free Cypher query: a graph-capable result (uniform {type,id,label,source,
// target}) replaces the active graph + table and re-derives the sidebar
// filters (mode flips to "Custom Query"). A non-graph result (count, scalar,
// ...) replaces the MAIN table and clears the graph (visible placeholder), so
// the change is obvious. Blocked keywords surface the client-side blocklist
// message. "Back to initial graph" restores the schema-driven graph;
// "Reset selection" resets selection + filters on the current graph.
const { test, expect } = require('@playwright/test');

const Q = '#graph_module-query';
const RUN = '#graph_module-query_run';
const ERR = '#graph_module-query_error';
const TABLE = '#graph_module-table';
const GRAPHWAP = '#graph_module-graphwrap';
const STATUS = '.value-box-title';
const STATUS_BOX = '.value-box-value';
const RESET_INITIAL = '#graph_module-reset_initial';

async function expectConnected(page) {
  await page.goto('/');
  await expect(page.locator('.value-box-title')).toHaveText('Connected');
}

test('a count query replaces the main table and clears the graph', async ({ page }) => {
  await expectConnected(page);
  await page.fill(Q, 'MATCH (n) RETURN count(n) AS total');
  await page.click(RUN);
  // Main table now carries the result: alias header + the fixture count
  // (20 nodes, deterministic seed).
  await expect(page.locator(`${TABLE} .rt-tr-header`)).toContainText('total');
  const row = page.locator(`${TABLE} [role="row"]:not(.rt-tr-header)`).first();
  await expect(row).toBeVisible();
  const text = (await row.textContent()).trim();
  expect(Number(text)).toBe(20);
  // Graph is replaced by a visible placeholder (canvas gone).
  await expect(page.locator(`${GRAPHWAP} .alert`)).toContainText('graph hidden');
  // No separate/extra query table anywhere.
  await expect(page.locator('#graph_module-query_table')).toHaveCount(0);
  // Status reflects the non-graph mode.
  await expect(page.locator(STATUS_BOX)).toContainText('not graph');
});

test('a multi-column query renders arbitrary columns in the main table', async ({ page }) => {
  await expectConnected(page);
  await page.fill(Q, 'MATCH (n) RETURN count(n) AS total, 1 AS one');
  await page.click(RUN);
  await expect(page.locator(`${TABLE} .rt-tr-header`)).toContainText('total');
  await expect(page.locator(`${TABLE} .rt-tr-header`)).toContainText('one');
  await expect(page.locator(`${GRAPHWAP} .alert`)).toContainText('graph hidden');
});

test('a blocked keyword shows the error and leaves the main table', async ({ page }) => {
  await expectConnected(page);
  await page.fill(Q, 'MATCH (n) DROP n');
  await page.click(RUN);
  await expect(page.locator(ERR)).toHaveText(/blocked keyword: DROP/);
  // No separate/extra query table; main table is untouched (still visible).
  await expect(page.locator('#graph_module-query_table')).toHaveCount(0);
  await expect(page.locator(TABLE)).toBeVisible();
});

test('an empty query shows a friendly error', async ({ page }) => {
  await expectConnected(page);
  await page.fill(Q, '   ');
  await page.click(RUN);
  await expect(page.locator(ERR)).toHaveText('Query is empty.');
  await expect(page.locator('#graph_module-query_table')).toHaveCount(0);
});

test('a graph-capable query switches the graph to custom mode', async ({ page }) => {
  await expectConnected(page);
  // Uniform node-only rows ({type,id,label}) are graph-capable: they replace
  // the graph and flip the mode indicator to "Custom Query".
  await page.fill(Q, "MATCH (n:TableA) RETURN 'TableA' AS type, n.name AS id, n.name AS label");
  await page.click(RUN);
  await expect(page.locator(STATUS)).toHaveText('Custom Query');
});

test('Back to initial graph restores the schema-driven graph after a non-graph query', async ({ page }) => {
  await expectConnected(page);
  await page.fill(Q, 'MATCH (n) RETURN count(n) AS total');
  await page.click(RUN);
  await expect(page.locator(`${GRAPHWAP} .alert`)).toContainText('graph hidden');
  await page.click(RESET_INITIAL);
  await expect(page.locator(STATUS)).toHaveText('Connected');
  // Graph canvas is back, placeholder gone.
  await expect(page.locator(`${GRAPHWAP} .alert`)).toHaveCount(0);
});
