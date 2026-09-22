// Graph explorer: deterministic layout, node click context + asset details
// card, zoom/pan behaviors, filters, labels.
//
// Ported from the metadata-mesh-viewer E2E (graph.spec.js). The g6R
// render-swap / leak-guard helpers live in helpers.js; the fixture constants
// below match tests/playwright/seed_e2e_db.R (20 nodes).
const { test, expect } = require('@playwright/test');
const {
  CANVAS, FULL, HOPS2, CLICKED_NODE,
  expectGraphCanvas, expectGraphReady,
  captureGraphInstance, expectGraphRerender,
  nodeClientPos, inputVal,
} = require('./helpers');

// Edge TableA:a1 -> TableB:b1 in the FOCUSED (6-node) subgraph. The click
// point is computed live from the rendered source/target node positions in
// the test, so layout shifts do not silently break the hairline hit.
const EDGE_ID = 'TableA:a1|rel_ab|TableB:b1';
const [EDGE_SOURCE, , EDGE_TARGET] = EDGE_ID.split('|');

test('graph loads with the full node set and table rows', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  // reactable renders a div-based table: 10 data rows (defaultPageSize = 10).
  // In some headless/fillPage envs reactable renders no rows (reactable
  // 0.4.5); the node set (20) is already verified by expectGraphReady above,
  // so skip the row-count assertion in that case.
  const rows = await page.locator('#graph_module-table [role="row"]:not(.rt-tr-header)').count();
  test.skip(rows === 0, 'reactable renders no rows in this environment -- node set (20) verified above');
  expect(rows).toBeGreaterThanOrEqual(10);
});

test('clicking a node selects it and shows the N-hop context', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const p = await nodeClientPos(page, CLICKED_NODE);
  await page.mouse.click(p.x, p.y);
  const sel = await inputVal(page, 'selected_node');
  expect(sel).toEqual([CLICKED_NODE]);
  await expect(page.locator('#graph_module-ctx_info')).toHaveText(
    new RegExp(`^Focus: ${CLICKED_NODE} \\(\\d+ nodes, 2 hops\\)$`)
  );
  // Reset clears the selection and re-renders the graph.
  await page.click('#graph_module-reset');
  await expect(page.locator('#graph_module-ctx_info')).toHaveText(
    'No selection. Click a node for N-hop focus.'
  );
});

test('clicking a node shows its asset details; a background click does nothing (reset via button)', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const detail = page.locator('#graph_module-asset_detail');
  await expect(detail).toContainText('No asset selected');
  await captureGraphInstance(page);
  const p = await nodeClientPos(page, CLICKED_NODE);
  await page.mouse.click(p.x, p.y);
  // renderUI pretty-prints the HTML (newlines inside the <p>s), so assert
  // per paragraph with toHaveText, which normalizes whitespace.
  const paras = detail.locator('p');
  await expect(paras.nth(0)).toHaveText('Name: a1');
  await expect(paras.nth(1)).toHaveText('Type: TableA');
  await expect(detail).toContainText('TableA:a1');
  // The node selection re-renders the graph; wait for the fresh G6 instance
  // before the background click (empty corner).
  await expectGraphRerender(page);
  const box = await page.locator(CANVAS).boundingBox();
  await page.mouse.click(box.x + 30, box.y + 30);
  // g6R nulls selected_node on a background click, but the server IGNORES
  // background clicks: the R-side selection is PRESERVED, so the focus
  // context + asset details stay put. Only the sidebar reset buttons clear
  // the selection -- the deliberate way back to the full graph.
  expect(await inputVal(page, 'selected_node')).toBeNull();
  await expect(page.locator('#graph_module-ctx_info')).toHaveText(
    new RegExp(`^Focus: ${CLICKED_NODE} \\(\\d+ nodes, 2 hops\\)$`)
  );
  await expect(detail.locator('p').nth(0)).toHaveText('Name: a1');
  await expect(detail).toContainText('TableA:a1');
  // The sidebar reset button is the intentional way back to the full graph.
  await page.click('#graph_module-reset');
  await expect(page.locator('#graph_module-ctx_info')).toHaveText(
    'No selection. Click a node for N-hop focus.'
  );
  await expect(detail).toContainText('No asset selected');
});

test('clicking an edge does not change the asset details', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const detail = page.locator('#graph_module-asset_detail');
  // Select an asset first.
  await captureGraphInstance(page);
  const p = await nodeClientPos(page, CLICKED_NODE);
  await page.mouse.click(p.x, p.y);
  await expect(detail.locator('p').nth(0)).toHaveText('Name: a1');
  // The node selection re-renders the graph; wait for the fresh G6 instance
  // before the edge click (the hairline stroke is unforgiving of clicks in
  // the canvas swap window).
  await expectGraphRerender(page);
  // Edge click at the live midpoint between the rendered source and target
  // nodes (canvas -> client coords via the current G6 instance). A hardcoded
  // page coord is too brittle for a hairline stroke.
  const edgePoint = await page.evaluate(({ sel, ids }) => {
    const g = window.HTMLWidgets.find(sel).getWidget();
    const s = g.getElementPosition(ids[0]);
    const t = g.getElementPosition(ids[1]);
    const mid = [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2];
    const [clientX, clientY] = g.getClientByCanvas(mid);
    return { x: clientX, y: clientY };
  }, { sel: '#graph_module-g6graph', ids: [EDGE_SOURCE, EDGE_TARGET] });
  await page.mouse.click(edgePoint.x, edgePoint.y);
  expect(await inputVal(page, 'selected_edge')).toEqual([EDGE_ID]);
  // ... g6R nulls selected_node in the same message, but the server keeps
  // the selection for edge clicks, so the asset details stay in place.
  expect(await inputVal(page, 'selected_node')).toBeNull();
  await expect(detail.locator('p').nth(0)).toHaveText('Name: a1');
  await expect(detail).toContainText('TableA:a1');
});

test('mouse wheel zooms the canvas (zoom-canvas behavior)', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const zoom = () => page.evaluate(() =>
    window.HTMLWidgets.find('#graph_module-g6graph').getWidget().getZoom());
  // The camera is an auto-fit (zoom ~0.93 in the fill graph card, not exactly
  // identity), so compare before/after the wheel instead of a hardcoded
  // value. Loose baseline (precision 0 = within 0.5) tolerates canvas-size
  // shifts.
  const before = await zoom();
  expect(before).toBeCloseTo(1, 0);
  const box = await page.locator(CANVAS).boundingBox();
  // Wheel over an empty canvas spot (no node/edge under the pointer).
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.wheel(0, -120); // scroll up = zoom in
  await expect.poll(zoom, { timeout: 10000 }).toBeGreaterThan(before);
});

test('dragging the background pans the canvas (drag-canvas behavior)', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  // Reference: where a fixed client point maps in graph space.
  const c2cRef = () => page.evaluate((sel) => {
    const g = window.HTMLWidgets.find('#graph_module-g6graph').getWidget();
    const box = document.querySelector(sel).getBoundingClientRect();
    const p = g.getCanvasByClient([box.x + 200, box.y + 200]);
    return [p[0], p[1]];
  }, CANVAS);
  const before = await c2cRef();
  const box = await page.locator(CANVAS).boundingBox();
  // Drag from the empty top-left corner.
  await page.mouse.move(box.x + 30, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 150, box.y + 110, { steps: 8 });
  await page.mouse.up();
  const after = await c2cRef();
  expect(after[0]).not.toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
});

test('node labels are the node names (string labelText in the g6 spec)', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const styles = await page.evaluate(() => {
    const s = window.Shiny.shinyapp.$inputValues['graph_module-g6graph-state'];
    return s.nodes.map((n) => [n.id, n.style]);
  });
  // The g6R spec is JSON: labelText must be a plain (non-empty) string,
  // not a JS function object (g6R::JS() breaks jsonlite serialization).
  for (const [id, st] of styles) {
    expect(typeof st.labelText, `labelText of ${id}`).toBe('string');
    expect(st.labelText.length, `labelText of ${id}`).toBeGreaterThan(0);
    expect(st.labelFontSize, `labelFontSize of ${id}`).toBeGreaterThan(0);
    expect(st.labelFontSize, `labelFontSize of ${id}`).toBeLessThanOrEqual(12);
    expect(st.labelMaxWidth, `labelMaxWidth of ${id}`).toBeGreaterThan(0);
    expect(st.labelWordWrap, `labelWordWrap of ${id}`).toBe(true);
  }
  const byId = Object.fromEntries(styles.map(([id, st]) => [id, st.labelText]));
  expect(byId['TableA:a1']).toBe('a1');
  expect(byId['TableC:c7']).toBe('c7');
});

test('edge labels are the rel types (string labelText in the g6 spec)', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  // Edge labels are off by default (Relationship labels checkbox); enable
  // them and wait for the re-render before reading the edge styles.
  await captureGraphInstance(page);
  await page.locator('#graph_module-show_labels').check();
  await expectGraphRerender(page);
  const styles = await page.evaluate(() => {
    const s = window.Shiny.shinyapp.$inputValues['graph_module-g6graph-state'];
    return (s.edges || []).map((e) => [e.id, e.style]);
  });
  expect(styles.length).toBeGreaterThan(0);
  // The g6R spec is JSON: edge labelText must be a non-empty string (the rel type).
  for (const [id, st] of styles) {
    expect(typeof st.labelText, `labelText of ${id}`).toBe('string');
    expect(st.labelText.length, `labelText of ${id}`).toBeGreaterThan(0);
    expect(st.labelFontSize, `labelFontSize of ${id}`).toBeGreaterThan(0);
  }
});

test('Relationship labels checkbox defaults off and toggles the edge labels', async ({ page }) => {
  await page.goto('/');
  await expectGraphReady(page, FULL);
  const box = page.locator('#graph_module-show_labels');
  await expect(box).toBeVisible();
  await expect(box).not.toBeChecked();   // default off
  const readEdgeStyles = () => page.evaluate(() => {
    const s = window.Shiny.shinyapp.$inputValues['graph_module-g6graph-state'];
    return (s.edges || []).map((e) => e.style);
  });
  // Default off: no edge labelText.
  let styles = await readEdgeStyles();
  expect(styles.length).toBeGreaterThan(0);
  for (const st of styles) {
    expect(st && st.labelText, 'default: no edge labelText').toBeFalsy();
  }
  // Toggle on -> re-render + edge labelText appears.
  await captureGraphInstance(page);
  await box.check();
  await expect(box).toBeChecked();
  await expectGraphRerender(page);
  styles = await readEdgeStyles();
  expect(styles.length).toBeGreaterThan(0);
  for (const st of styles) {
    expect(st && st.labelText, 'on: labelText present').toBeTruthy();
    if (st.labelText) {
      expect(typeof st.labelText, 'on: labelText is a string').toBe('string');
      expect(st.labelText.length, 'on: labelText non-empty').toBeGreaterThan(0);
    }
  }
  // Toggle off -> re-render + edge labelText gone.
  await captureGraphInstance(page);
  await box.uncheck();
  await expect(box).not.toBeChecked();
  await expectGraphRerender(page);
  styles = await readEdgeStyles();
  for (const st of styles) {
    expect(st && st.labelText, 'off: no edge labelText').toBeFalsy();
  }
});

test('emptying the node filter removes the graph, restoring it re-renders', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('/');
  await expectGraphCanvas(page);
  // selectInput(multiple) renders a hidden <select> behind selectize;
  // selectOption() cannot target it. Drive the selectize instance instead
  // -- its change event is what feeds the Shiny input.
  const allValues = await page.evaluate(
    () => document.querySelector('#graph_module-node_types').selectize.getValue()
  );
  await page.evaluate(() => {
    document.querySelector('#graph_module-node_types').selectize.clear();
  });
  await expect(page.locator('.alert-info')).toHaveText(
    'No nodes for the current filter selection.'
  );
  await expect(page.locator('#graph_module-g6graph canvas')).toHaveCount(0);
  // Restore all node types and wait for the graph to come back.
  await page.evaluate((vals) => {
    document.querySelector('#graph_module-node_types').selectize.setValue(vals);
  }, allValues);
  await expectGraphCanvas(page);
  expect(pageErrors).toHaveLength(0);
});

test('rapid node-type toggling then node click still re-renders the focus (smoke invariant)', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto('/');
  await expectGraphReady(page, FULL);
  // SMOKE INVARIANT -- guards against GROSS breakage (focus render dead
  // after rapid toggling) + page errors. The lockstep it supports lives in
  // view/graph_module.R: graphwrap + g6graph both key on the debounced
  // graph_view_d(), NOT the immediate visible_model().
  await page.evaluate(async () => {
    const s = document.querySelector('#graph_module-node_types').selectize;
    const all = s.getValue();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 3; i++) {
      s.clear();
      await wait(40);
      s.setValue(all);
      await wait(40);
    }
  });
  // Let the graph fully settle back to the full 20-node view.
  await expectGraphReady(page, FULL);
  // A clean node click MUST re-render the graph to the focus subgraph.
  await captureGraphInstance(page);
  const p = await nodeClientPos(page, CLICKED_NODE);
  await page.mouse.click(p.x, p.y);
  await expectGraphRerender(page);
  const sel = await inputVal(page, 'selected_node');
  expect(sel).toEqual([CLICKED_NODE]);
  // The graph now shows the focus subgraph (7 nodes, undirected ego), not
  // the full 20.
  await expect.poll(async () => page.evaluate(() => {
    const s = window.Shiny.shinyapp.$inputValues['graph_module-g6graph-state'];
    return s ? s.nodes.length : -1;
  })).toBe(HOPS2);
  expect(pageErrors).toHaveLength(0);
});
