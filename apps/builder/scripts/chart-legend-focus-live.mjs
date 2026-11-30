#!/usr/bin/env node
// Chart 범례 hover 흐리기 live — reaviz 대조 6차 9번 (사용자 2026-11-30, headed Chrome).
//   1. Canvas — 시리즈 셋 line · 범주 넷 pie 가 범례와 함께 그려진다 (Canvas 에는 hover 가 없다 — 그림 그대로)
//   2. Publish line — 범례 둘째 항목에 마우스를 올리면 다른 시리즈 층 · 범례 항목이 흐려지고 (0.3) 가리킨 것은 1,
//      벗어나면 모두 1 로 돌아온다
//   3. Publish pie — 범주 범례: 가리킨 범주 조각만 남는다
//   4. 터치 Publish — 범례를 탭하고 손을 떼도 흐린 것이 남지 않는다 (터치로 들어온 범례엔 규칙이 맞지 않는다)
//   5. 같은 터치 기기에 연결한 마우스로 가리키면 흐린다
//   6. Publish sankey (범례 없음) — 노드를 가리키면 이어진 흐름 · 이웃 노드만 남고, 흐름 띠의 시작 쪽을 가리키면 그
//      흐름 · 양 끝 노드만 남는다 (reaviz `Sankey`), 벗어나면 돌아온다
//   7. Publish sankey (Show Tooltip 끔) — 가리키면 흐리기는 그대로, 툴팁 상자는 없다
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-legend-focus-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/chart-legend-focus-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const SERIES = ["North", "South", "West"];
const LINE = ["Jan", "Feb", "Mar", "Apr", "May"].flatMap((category, i) =>
  SERIES.map((series, s) => ({ category, series, value: 20 + i * 6 + s * 9 })),
);
const SANKEY = [
  ["Search", "Product page", 4200],
  ["Social", "Product page", 2600],
  ["Social", "Promo page", 1400],
  ["Direct", "Product page", 1800],
  ["Product page", "Cart", 3900],
  ["Product page", "Drop-off", 4700],
  ["Promo page", "Cart", 900],
  ["Cart", "Purchase", 3100],
].map(([source, target, value]) => ({ source, target, value }));
const PIE = ["Chrome", "Safari", "Edge", "Other"].map((category, i) => ({
  category,
  value: [52, 24, 14, 10][i],
}));

/** 범례 항목 하나를 가리킨 상태 · 벗어난 상태의 불투명도. */
async function legendState(pub, family, index, target) {
  const chart = pub
    .locator(".react-aria-Chart")
    .filter({ has: pub.locator(family) });
  const items = chart.locator("[data-chart-legend-key]");
  await items.nth(index).hover();
  await pub.waitForTimeout(400);
  // 하니스 함정: 드물게 (10여 회 중 2회) 가리킨 뒤 항목이 `:hover` 가 아니었다 — 위치는 그대로, 재현 안 됨. 그때만
  //   한 번 더 가리키고 결과에 남긴다 (숨기지 않는다).
  const rehovered = await chart.evaluate(
    (el, index) =>
      !el.querySelectorAll("[data-chart-legend-key]")[index].matches(":hover"),
    index,
  );
  if (rehovered) {
    await items.nth(index).hover({ force: true, position: { x: 2, y: 2 } });
    await pub.waitForTimeout(400);
  }
  const read = () =>
    chart.evaluate(
      (el, [index, target]) => {
        const items = [...el.querySelectorAll("[data-chart-legend-key]")];
        const key = items[index].getAttribute("data-chart-legend-key");
        const marks = [...el.querySelectorAll(target)].filter((m) =>
          m.classList.contains("chart-key"),
        );
        const op = (m) => Number(getComputedStyle(m).opacity);
        return {
          key,
          active:
            el
              .querySelector("[data-chart-legend-key]:hover")
              ?.getAttribute("data-chart-legend-key") ?? null,
          kept: marks
            .filter((m) => m.classList.contains(`chart-key-${key}`))
            .map(op),
          dimmed: marks
            .filter((m) => !m.classList.contains(`chart-key-${key}`))
            .map(op),
          legend: items.map(op),
        };
      },
      [index, target],
    );
  const hovered = { ...(await read()), rehovered };
  await chart.screenshot({ path: `${OUT}/${family.includes("line") ? "2-line" : "3-pie"}-hover.png` });
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(400);
  const left = await read();
  return { hovered, left };
}
const focused = ({ hovered, left }, index) =>
  hovered.kept.length > 0 &&
  hovered.dimmed.length > 0 &&
  hovered.kept.every((o) => o === 1) &&
  hovered.dimmed.every((o) => Math.abs(o - 0.3) < 0.01) &&
  hovered.legend.every((o, i) => (i === index ? o === 1 : Math.abs(o - 0.3) < 0.01)) &&
  left.active === null &&
  [...left.kept, ...left.dimmed, ...left.legend].every((o) => o === 1);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart legend focus live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const chart = await page.evaluate(
    ([line, pie, sankey]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const set = (value) => ({ kind: "set", value });
      const charts = () =>
        [...ws.root.domInputs.values()].filter(
          (r) => ws.root.typeOf(r) === "Chart",
        );
      const insert = (props) => {
        ws.selectRecords([]);
        const known = new Set(charts().map((r) => r.id));
        ws.execute(
          h.palette.catalogPaletteInsertPlan(
            {
              graph: ws.runtime.graph,
              records: ws.root.domInputs,
              selection: () => ws.session.getSnapshot().selection,
              itemOfRecord: (i) => ws.itemOfRecord(i),
              pageContent: () => ({
                kind: "node",
                id: "project:node:home-body",
              }),
              newId: ws.newId,
            },
            "Chart",
          ).command,
        );
        const c = charts().find((r) => !known.has(r.id));
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: c.sourceId }],
            props,
          }),
        );
        return c;
      };
      const a = insert({
        chartType: set("line"),
        data: set(line),
        showLegend: set(true),
        isAnimationActive: set(false),
      });
      const b = insert({
        chartType: set("pie"),
        data: set(pie),
        showLegend: set(true),
        isAnimationActive: set(false),
      });
      const c = insert({
        chartType: set("sankey"),
        sourceField: set("source"),
        targetField: set("target"),
        metric: set("value"),
        data: set(sankey),
        isAnimationActive: set(false),
      });
      insert({
        chartType: set("sankey"),
        sourceField: set("source"),
        targetField: set("target"),
        metric: set("value"),
        data: set(sankey),
        isAnimationActive: set(false),
        showTooltip: set(false),
      });
      ws.selectRecords([]);
      return {
        sankey: ws.root.getGeometry([c.id]).get(c.id),
        line: ws.root.getGeometry([a.id]).get(a.id),
        pie: ws.root.getGeometry([b.id]).get(b.id),
      };
    },
    [LINE, PIE, SANKEY],
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/1-canvas.png` });
  record(
    "1. Canvas — line (3 series) and pie (4 categories) draw with legends (capture 1-canvas.png)",
    chart.line?.width > 0 && chart.pie?.width > 0 && errors.length === 0,
    chart,
  );

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () => document.querySelectorAll("[data-chart-legend-key]").length >= 7,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(800);
  // 6 을 먼저 — 4 · 5 는 창을 터치 기기로 바꾼다.
  const sankeyChart = pub
    .locator(".react-aria-Chart")
    .filter({ has: pub.locator("g[data-chart-family='sankey']") })
    .first();
  await sankeyChart.scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  const sankeyRead = () =>
    sankeyChart.evaluate((el) => {
      const all = [...el.querySelectorAll("[data-chart-focus]")];
      return {
        tooltip: el.querySelector("[data-chart-target]")?.getAttribute("data-chart-target") ?? null,
        kept: all.filter((m) => !m.hasAttribute("data-chart-dim")).length,
        dimmed: all.filter((m) => m.hasAttribute("data-chart-dim")).length,
        opacities: [...new Set(all.map((m) => getComputedStyle(m).opacity))].sort(),
      };
    });
  // 노드 — 가장 큰 가운데 열 노드 (Product page): 사각형 가운데.
  const nodePoint = await sankeyChart.evaluate((el) => {
    const rects = [...el.querySelectorAll("rect[data-chart-focus]")];
    const big = rects
      .map((r) => r.getBoundingClientRect())
      .filter((b) => b.left > el.getBoundingClientRect().left + 100)
      .sort((a, b) => b.height - a.height)[0];
    return { x: big.left + big.width / 2, y: big.top + big.height / 2 };
  });
  await pub.mouse.move(nodePoint.x, nodePoint.y);
  await pub.waitForTimeout(400);
  const onNode = await sankeyRead();
  await sankeyChart.screenshot({ path: `${OUT}/6-sankey-node.png` });
  // 흐름 — 첫 흐름 띠의 시작 끝 바로 안 (가운데 점에서 먼 곳). 띠 안 점은 `isPointInFill` 로 찾는다.
  const linkPoint = await sankeyChart.evaluate((el) => {
    const path = el.querySelector("path[data-chart-focus]");
    const box = path.getBBox();
    const svg = path.ownerSVGElement;
    const pt = svg.createSVGPoint();
    pt.x = box.x + 4;
    for (let y = box.y; y <= box.y + box.height; y += 1) {
      pt.y = y;
      if (path.isPointInFill(pt)) {
        const screen = pt.matrixTransform(path.getScreenCTM());
        return { x: screen.x, y: screen.y + 1 };
      }
    }
    return null;
  });
  await pub.mouse.move(linkPoint.x, linkPoint.y);
  await pub.waitForTimeout(400);
  const onLink = await sankeyRead();
  await sankeyChart.screenshot({ path: `${OUT}/6-sankey-link.png` });
  // 벗어나기 — 다른 차트 (line) 위를 가리킨다. 좌표 (2, 2) 로 옮기면 element 스크린샷 뒤 Chrome 이 마지막 포인터를
  //   sankey 안 자리로 다시 보내 (하니스 함정 — pointer 기록으로 확인) 벗어나지 않았다.
  await pub
    .locator(".react-aria-Chart")
    .filter({ has: pub.locator(".recharts-line") })
    .hover({ position: { x: 5, y: 5 } });
  await pub.waitForTimeout(400);
  const sankeyLeft = await sankeyRead();
  record(
    "6. Publish sankey (no legend) — hovering a node keeps its links and neighbours, hovering a link start keeps that link and its two nodes (0.3 for the rest), leaving restores",
    onNode.tooltip?.startsWith("node-") &&
      onNode.dimmed > 0 &&
      onNode.opacities.join() === "0.3,1" &&
      onLink.tooltip?.startsWith("link-") &&
      onLink.dimmed > onNode.dimmed &&
      onLink.opacities.join() === "0.3,1" &&
      sankeyLeft.dimmed === 0 &&
      sankeyLeft.opacities.join() === "1",
    { onNode, onLink, sankeyLeft, chart: chart.sankey },
  );
  const line = await legendState(pub, ".recharts-line", 1, ".recharts-line");
  record(
    "2. Publish line — hovering legend item 2 dims the other series layers and legend items to 0.3, leaving restores 1",
    focused(line, 1) && line.hovered.kept.length === 1 && line.hovered.dimmed.length === 2,
    line,
  );
  const pie = await legendState(pub, ".recharts-pie", 0, "path.recharts-sector");
  record(
    "3. Publish pie — category legend keeps only the hovered category slice",
    focused(pie, 0) && pie.hovered.kept.length === 1 && pie.hovered.dimmed.length === 3,
    pie,
  );
  // 4. 터치 — 같은 Publish 창을 터치 기기로 에뮬레이트 (CDP `setTouchEmulationEnabled` → `hover: none`) 하고 범례를
  //    실제 터치로 탭한다 (`Input.dispatchTouchEvent`). 터치 브라우저는 탭한 요소에 `:hover` 를 남기지만 터치로 들어온
  //    범례는 흐리지 않아야 한다. (터치 context 로 Publish 주소를 따로 열면 창이 닫히고, `setEmulatedMedia` 는 hover
  //    를 바꾸지 못해 이 방법을 쓴다.)
  // 5. 같은 터치 기기에 연결한 마우스 — 마우스로 가리키면 흐린다 (기기 단위 `hover: hover` 로 막지 않는다).
  await pub.mouse.move(2, 2);
  await pub.waitForTimeout(400);
  const cdp = await context.newCDPSession(pub);
  await cdp.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 5,
  });
  const lineChart = pub
    .locator(".react-aria-Chart")
    .filter({ has: pub.locator(".recharts-line") });
  const lineItem = lineChart.locator("[data-chart-legend-key]").nth(1);
  await lineItem.scrollIntoViewIfNeeded();
  const box = await lineItem.boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [at],
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await pub.waitForTimeout(500);
  const readAll = () =>
    pub.evaluate(() => ({
      hoverCapable: matchMedia("(hover: hover)").matches,
      hovered:
        document
          .querySelector("[data-chart-legend-key]:hover")
          ?.getAttribute("data-chart-legend-key") ?? null,
      touchMark: document.querySelector("svg[data-chart-legend-touch]") !== null,
      opacities: [
        ...new Set(
          [
            ...document.querySelectorAll(".chart-key, [data-chart-legend-key]"),
          ].map((el) => getComputedStyle(el).opacity),
        ),
      ].sort(),
    }));
  const tapped = await readAll();
  await lineChart.screenshot({ path: `${OUT}/4-touch-tapped.png` });
  record(
    "4. Touch Publish (hover: none) — after a real touch tap on a legend item nothing stays dimmed",
    // 전제: 탭한 항목에 `:hover` 가 남아 있어야 판별이 된다 (에뮬레이션에서 가끔 남지 않는다 — 그때는 FAIL 로 다시 돌린다).
    tapped.hoverCapable === false &&
      tapped.hovered === "1" &&
      tapped.touchMark &&
      tapped.opacities.length === 1 &&
      tapped.opacities[0] === "1",
    tapped,
  );
  await lineItem.hover();
  await pub.waitForTimeout(500);
  const mouse = await readAll();
  await lineChart.screenshot({ path: `${OUT}/5-touch-device-mouse.png` });
  record(
    "5. Same touch device with a mouse — hovering the legend item dims the others",
    mouse.hoverCapable === false &&
      mouse.hovered === "1" &&
      !mouse.touchMark &&
      mouse.opacities.join() === "0.3,1",
    mouse,
  );
  // 7. 툴팁을 끈 sankey — 노드를 가리키면 흐리기는 그대로, 툴팁 상자는 없다.
  const quiet = pub
    .locator(".react-aria-Chart")
    .filter({ has: pub.locator("g[data-chart-family='sankey']") })
    .nth(1);
  await quiet.scrollIntoViewIfNeeded();
  await pub.waitForTimeout(300);
  const quietPoint = await quiet.evaluate((el) => {
    const big = [...el.querySelectorAll("rect[data-chart-focus]")]
      .map((r) => r.getBoundingClientRect())
      .filter((b) => b.left > el.getBoundingClientRect().left + 100)
      .sort((a, b) => b.height - a.height)[0];
    return { x: big.left + big.width / 2, y: big.top + big.height / 2 };
  });
  await pub.mouse.move(quietPoint.x, quietPoint.y);
  await pub.waitForTimeout(400);
  const quietState = await quiet.evaluate((el) => ({
    tooltip: el.querySelector("[data-chart-target]") !== null,
    dimmed: el.querySelectorAll("[data-chart-dim]").length,
    opacities: [
      ...new Set(
        [...el.querySelectorAll("[data-chart-focus]")].map(
          (m) => getComputedStyle(m).opacity,
        ),
      ),
    ].sort(),
  }));
  record(
    "7. Publish sankey with Show Tooltip off — hovering a node still dims the rest, no tooltip box",
    !quietState.tooltip &&
      quietState.dimmed > 0 &&
      quietState.opacities.join() === "0.3,1",
    quietState,
  );
  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  process.stdout.write(
    `errors ${errors.length}: ${errors.slice(0, 5).join(" | ")}\n`,
  );
  await browser.close();
}
