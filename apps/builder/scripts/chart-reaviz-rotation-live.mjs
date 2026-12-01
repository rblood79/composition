#!/usr/bin/env node
// Chart X 눈금 글자 회전 live (사용자 2026-12-01 「기본값과 옵션까지 둘다」 2단계 D2b, headed Chrome).
//   1. Components 패널에서 Bar 둘을 넣는다
//   2. Design 패널 — 「Label Rotation」 칸이 보이고, 가로 방향 (X = 값 축) 이면 숨는다
//   3. 둘 다 긴 범주 여섯 — 하나는 Auto (기본), 하나는 None
//   4. Canvas 를 찍는다 (3-canvas.png — 돌린 글자가 축 아래 비스듬히, None 은 솎인 수평 글자)
//   5. Publish
//      a. Auto 차트의 X 글자가 `rotate(-60 x y)` · 오른쪽 끝 정렬 · 줄인 글자는 `<title>`
//      b. 돈 글자의 화면 상자가 차트 상자 안 · X 축선 아래 · 이웃끼리 겹치지 않는다 (돈 방향 투영)
//      c. None 차트는 transform 이 없다
//   6. Publish 의 두 차트를 잘라 둔다 (4-publish-*.png)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-rotation-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-rotation-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
// 30 범주 — 차트가 페이지 폭 (Canvas 데스크톱 1920 · Publish 1400) 이라도 칸 (축 길이 / 30) 이 가장 넓은 글자보다 좁다.
const NAMES = [
  "Western plateau region",
  ...Array.from(
    { length: 29 },
    (_, i) => `Northern district ${String(i + 1).padStart(2, "0")}`,
  ),
];

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1800)}\n`,
  );
};

const state = loadStorageState(
  `${REPO}/apps/builder/scripts/.auth-session.json`,
  new URL(BASE).origin,
);
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 900 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz rotation live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false))) {
    await page.keyboard.press("Alt+Digit2");
    await page.waitForTimeout(500);
  }
  const charts = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()]
        .filter((r) => ws.root.typeOf(r) === "Chart")
        .map((r) => ({ id: r.id, sourceId: r.sourceId, props: r.props }));
    });
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill("bar chart");
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: /^Bar Chart$/i })
      .first()
      .click();
    await page.waitForFunction(
      (n) => {
        const ws = window.__COMPOSITION_CATALOG__.workspace;
        return (
          [...ws.root.domInputs.values()].filter(
            (r) => ws.root.typeOf(r) === "Chart",
          ).length > n
        );
      },
      before,
      { timeout: 20000 },
    );
  }
  const list = await charts();
  record("1. Components panel → two bar charts", list.length === 2, {
    n: list.length,
  });
  const [autoChart, noneChart] = list;

  const setProps = (sourceId, values) =>
    page.evaluate(
      ([id, v]) => {
        const h = window.__COMPOSITION_CATALOG__;
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(v).map(([k, val]) => [
                k,
                { kind: "set", value: val },
              ]),
            ),
          }),
        );
      },
      [sourceId, values],
    );

  // 2. Design 패널 — 칸이 보이고, 가로 방향이면 숨는다.
  await page.evaluate(
    (id) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([id]),
    autoChart.id,
  );
  const chartTypeShown = () =>
    page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false);
  if (!(await chartTypeShown())) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  const rotationShown = () =>
    page
      .getByText(/^Label Rotation$/)
      .first()
      .isVisible()
      .catch(() => false);
  const shownVertical = await rotationShown();
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  await setProps(autoChart.sourceId, { orientation: "horizontal" });
  await page.waitForTimeout(800);
  const shownHorizontal = await rotationShown();
  await setProps(autoChart.sourceId, { orientation: "vertical" });
  record(
    "2. Design panel — Label Rotation shown (vertical) · hidden (horizontal)",
    shownVertical && !shownHorizontal,
    { shownVertical, shownHorizontal },
  );

  // 3. 값.
  const data = NAMES.map((category, i) => ({
    category,
    value: 10 + i * 7,
    series: "A",
  }));
  await setProps(autoChart.sourceId, { data });
  await setProps(noneChart.sourceId, { data, tickRotation: "none" });
  const after = await charts();
  record(
    "3. records carry the data · tickRotation none",
    after.some((c) => c.props.tickRotation === "none") &&
      after.every(
        (c) =>
          Array.isArray(c.props.data) && c.props.data.length === NAMES.length,
      ),
    after.map((c) => ({ id: c.id, tickRotation: c.props.tickRotation })),
  );

  // 4. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });

  // 5. Publish.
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
    (n) =>
      document.querySelectorAll(".react-aria-Chart .recharts-bar-rectangle")
        .length >= n,
    NAMES.length * 2,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const dom = await pub.evaluate(() => {
    return [...document.querySelectorAll(".react-aria-Chart")].map((c) => {
      const svg = c.querySelector("svg").getBoundingClientRect();
      const lines = [...c.querySelectorAll("[data-chart-decoration] line")];
      const xLine = lines.find(
        (l) =>
          l.getAttribute("y1") === l.getAttribute("y2") &&
          Number(l.getAttribute("x2")) - Number(l.getAttribute("x1")) > 50,
      );
      const axisY = xLine ? svg.top + Number(xLine.getAttribute("y1")) : null;
      const rotated = [
        ...c.querySelectorAll("[data-chart-decoration] text[transform]"),
      ].map((t) => {
        const r = t.getBoundingClientRect();
        return {
          text: t.lastChild?.textContent,
          title: t.querySelector("title")?.textContent ?? null,
          transform: t.getAttribute("transform"),
          anchor: t.getAttribute("text-anchor"),
          x: Number(t.getAttribute("x")),
          y: Number(t.getAttribute("y")),
          box: { l: r.left, r: r.right, t: r.top, b: r.bottom },
        };
      });
      return {
        svg: { l: svg.left, r: svg.right, t: svg.top, b: svg.bottom },
        axisY,
        rotated,
      };
    });
  });
  const [a, n] = dom;
  const rot = a?.rotated ?? [];
  // 각도는 차트 폭이 정한다 (reaviz 식 — -30 · -60 · -90 중 하나), 모든 글자가 같은 각도.
  const angle = Number(/^rotate\((-?\d+) /.exec(rot[0]?.transform ?? "")?.[1]);
  record(
    "5a. Auto chart — X labels rotate(angle x y) one reaviz step, anchor end, <title> on shortened",
    rot.length > 0 &&
      [-30, -60, -90].includes(angle) &&
      rot.every(
        (t) =>
          t.transform === `rotate(${angle} ${t.x} ${t.y})` &&
          t.anchor === "end",
      ) &&
      rot.some((t) => t.title === "Western plateau region"),
    { angle, labels: rot.map((t) => ({ text: t.text, title: t.title })) },
  );
  // 돈 글자는 나란한 띠 — 이웃 앵커 간격 × sin(각도) 가 한 줄보다 크면 겹치지 않는다.
  const fs = 11;
  const gaps = rot
    .slice(1)
    .map(
      (t, i) => (t.x - rot[i].x) * Math.sin((Math.abs(angle) * Math.PI) / 180),
    );
  record(
    "5b. rotated labels inside the chart box, below the X axis line, not overlapping",
    rot.length > 0 &&
      rot.every(
        (t) =>
          t.box.l >= a.svg.l - 1 &&
          t.box.b <= a.svg.b + 1 &&
          a.axisY !== null &&
          t.box.t >= a.axisY - 0.5,
      ) &&
      gaps.every((g) => g >= fs),
    { svg: a?.svg, axisY: a?.axisY, boxes: rot.map((t) => t.box), gaps },
  );
  record("5c. None chart — no rotated labels", n && n.rotated.length === 0, {
    n: n?.rotated.length,
  });

  // 6. Publish 차트를 잘라 둔다.
  const cdp = await context.newCDPSession(pub);
  const els = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await els.count()); i++) {
    const c = els.nth(i);
    await c.scrollIntoViewIfNeeded();
    const box = await c.boundingBox();
    const shot = await cdp.send("Page.captureScreenshot", {
      format: "png",
      clip: { ...box, scale: 1 },
    });
    writeFileSync(
      `${OUT}/4-publish-${i}.png`,
      Buffer.from(shot.data, "base64"),
    );
  }
  record("7. page errors 0", errors.length === 0, { errors });
} catch (e) {
  record("harness", false, { error: String(e?.stack ?? e) });
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}
