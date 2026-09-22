// Shared Playwright helpers for the lbugr graph-viewer E2E specs.
//
// Ported from the metadata-mesh-viewer E2E (graph.spec.js): the g6R
// render-swap / leak-guard behavior is identical, only the Shiny input
// prefix differs (graph_module-* instead of app-graph_module-*).
const { expect } = require('@playwright/test');

const CANVAS = '#graph_module-g6graph canvas';
const WIDGET = '#graph_module-g6graph';
const STATE = 'graph_module-g6graph-state';

// Fixture constants -- match tests/playwright/seed_e2e_db.R:
// 20 nodes (TableA a1..a6, TableB b1..b7, TableC c1..c7), 15 edges
// (rel_ab 7 + rel_bc 8). ego_subgraph includes the center AND is
// UNDIRECTED (the a2-b2 edge pulls a2 into a1's 2-hop ego):
//   ego(TableA:a1, 1) = {a1, b1, b2}                       = 3 nodes
//   ego(TableA:a1, 2) = {a1, b1, b2, c1, c2, c3, a2}       = 7 nodes
const FULL = 20;
const CLICKED_NODE = 'TableA:a1';
const HOPS1 = 3;
const HOPS2 = 7;

// The leak guard (view/graph_module.R) can transiently hold multiple
// canvases during a render burst; a strict locator would throw on that
// window. Wait for convergence to exactly one canvas before asserting.
async function expectGraphCanvas(page) {
  await expect.poll(() => page.locator(CANVAS).count()).toBe(1);
  await expect(page.locator(CANVAS)).toBeVisible();
}

// The g6R widget exposes its current spec (nodes/edges) as a Shiny input.
async function stateNodeCount(page) {
  return page.evaluate((sel) => {
    const s = window.Shiny.shinyapp.$inputValues[sel];
    return s ? s.nodes.length : -1;
  }, STATE);
}

async function expectGraphState(page, n) {
  await expect.poll(() => stateNodeCount(page)).toBe(n);
}

// Non-zero pixel count of the (first) canvas: the graph is only interactive
// after the first paint, and a cold first render per session can take well
// over 2s after the state input arrives.
async function paintedPixels(page) {
  return page.evaluate((sel) => {
    const c = document.querySelector(sel);
    if (!c || !c.width) return 0;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) n++;
    return n;
  }, CANVAS);
}

async function expectGraphReady(page, fullNodes) {
  await expectGraphCanvas(page);
  await expectGraphState(page, fullNodes);
  await expect.poll(() => paintedPixels(page), { timeout: 20000 }).toBeGreaterThan(5000);
  await page.waitForTimeout(300);
}

// The g6R binding creates a FRESH G6 instance (and canvas) per data message
// and never destroys the old one; the leak guard (graph_module.R) prunes the
// stale canvas asynchronously. Clicks in that swap window are LOST (the
// stale canvas has no live event wiring), which flakes hairline edge hits
// and even node hits. Capture the current instance before a
// selection-changing click, then wait for the swap to fully settle.
//
// NOTE: renderUI re-runs (graphwrap depends on show_labels immediately) make
// Shiny DESTROY and re-create the widget element -- find() returns NULL in
// that window. All helpers below are therefore NULL-safe.
async function captureGraphInstance(page) {
  await expect.poll(() => page.evaluate((sel) => {
    const w = window.HTMLWidgets.find(sel);
    if (!w) return false;
    window.__pwPrevWidget = w.getWidget();
    return true;
  }, WIDGET), { timeout: 15000 }).toBe(true);
}

async function expectGraphRerender(page) {
  // 1) the binding swapped to a new G6 instance (events are wired at
  //    construction time). NULL-safe: find() is NULL while the widget DOM is
  //    being re-created (see note on captureGraphInstance).
  await expect.poll(() => page.evaluate((sel) => {
    const w = window.HTMLWidgets.find(sel);
    if (!w) return false;
    return w.getWidget() !== window.__pwPrevWidget;
  }, WIDGET), { timeout: 15000 }).toBe(true);
  // 2) exactly one canvas remains (stale one pruned),
  await expectGraphCanvas(page);
  // 3) the fresh canvas is painted (layout + draw done),
  await expect.poll(() => paintedPixels(page), { timeout: 20000 }).toBeGreaterThan(5000);
  // 4) grace so the async render fully settles before the next click
  //    (probed: clicks ~300 ms after the paint can still be dropped).
  await page.waitForTimeout(500);
}

// Live client (page) position of a node via the current G6 instance. Robust
// to the auto-fit viewport: node/edge labels change the fit zoom, so a
// hardcoded page coord goes stale whenever the rendered content changes.
// (Playwright page.evaluate takes at most ONE argument -> object wrapper.)
async function nodeClientPos(page, id) {
  return page.evaluate(({ sel, nid }) => {
    const g = window.HTMLWidgets.find(sel).getWidget();
    const p = g.getElementPosition(nid);
    const [clientX, clientY] = g.getClientByCanvas(p);
    return { x: clientX, y: clientY };
  }, { sel: WIDGET, nid: id });
}

const inputVal = (page, name) => page.evaluate(({ prefix, n }) =>
  window.Shiny.shinyapp.$inputValues[`${prefix}-${n}`] ?? null,
  { prefix: 'graph_module-g6graph', n: name });

module.exports = {
  CANVAS, WIDGET, STATE,
  FULL, CLICKED_NODE, HOPS1, HOPS2,
  expectGraphCanvas, stateNodeCount, expectGraphState,
  paintedPixels, expectGraphReady,
  captureGraphInstance, expectGraphRerender,
  nodeClientPos, inputVal,
};
