#!/usr/bin/env node
// Chart Map live (reaviz `Map` — 사용자 2026-12-01 「3. 새 종류 추가」, headed Chrome).
//   1. Components 패널에서 Map 을 넣는다 (geo chunk 로드)
//   2. Properties — 종류 칸 「Map」 · Projection · Dot Radius 칸이 보이고, Projection 을 Natural Earth 로 바꾼다
//   3. Canvas 를 찍는다 (3-canvas.png)
//   4. Publish — 나라 path 1 (격자 칠) + 표시점 7 (첫 팔레트 색) · 투영 바꾼 그림 · 표시점 hover 툴팁 「Seoul」
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-map-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-map-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1600)}\n`,
  );
};

// 저장된 세션은 발급한 주소와 프로토콜 · 호스트가 같은 주소 (포트만 다른 병렬 서버) 에만 옮긴다 — 다른 배포본에
//   라이선스 토큰을 넣지 않는다 (Codex 판독 2026-12-01). 맞는 세션이 없으면 /signin 으로 가 하니스가 실패한다.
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

const mapRecord = () =>
  page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const r = [...ws.root.domInputs.values()].find(
      (x) => ws.root.typeOf(x) === "Chart" && x.props.chartType === "map",
    );
    return r ? { id: r.id, projection: r.props.projection ?? null } : null;
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz map live");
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
  await search.fill("map");
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: /^Map$/ })
    .first()
    .click();
  await page.waitForFunction(
    () => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].some(
        (r) => ws.root.typeOf(r) === "Chart" && r.props.chartType === "map",
      );
    },
    null,
    { timeout: 20000 },
  );
  const made = await mapRecord();
  record("1. Components panel → Map inserts", made !== null, made);

  // 2. Properties.
  await page.evaluate(
    (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
    made.id,
  );
  await page.waitForTimeout(700);
  if (
    !(await page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(700);
  }
  const lines = (await page.evaluate(() => document.body.innerText))
    .split("\n")
    .map((l) => l.trim().toLowerCase());
  const fields = {
    type: lines.includes("map"),
    projection: lines.includes("projection"),
    dotRadius: lines.includes("dot radius"),
  };
  await page.screenshot({ path: `${OUT}/2-panel.png` });
  // 두 값 enum 은 세그먼트 (ToggleButtonGroup — role radiogroup).
  const group = page.getByRole("radiogroup", { name: /^Projection$/ });
  await group.scrollIntoViewIfNeeded();
  await group.getByRole("radio", { name: /^Natural Earth$/ }).click();
  await page.waitForTimeout(800);
  const after = await mapRecord();
  record(
    "2. Properties — Map type · Projection · Dot Radius; Projection → Natural Earth",
    Object.values(fields).every(Boolean) && after.projection === "naturalEarth",
    { fields, after },
  );

  // 3. Canvas.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  record(
    "3. Canvas captured (3-canvas.png — screenshot only, pixels not judged; page errors 0)",
    errors.length === 0,
    { errors },
  );

  // 4. Publish.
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
    () => document.querySelector("g[data-chart-family='map']"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const chart = pub.locator(".react-aria-Chart").first();
  await chart.scrollIntoViewIfNeeded();
  await pub.screenshot({ path: `${OUT}/4-publish.png` });
  const dom = await pub.evaluate(() => {
    const g = document.querySelector("g[data-chart-family='map']");
    const paths = [...g.querySelectorAll("path")];
    return {
      paths: paths.length,
      countriesLength: (paths[0]?.getAttribute("d") ?? "").length,
      countriesFill: paths[0]?.getAttribute("fill") ?? "",
      markers: paths
        .slice(1)
        .filter((p) => /chart-series-1/.test(p.getAttribute("fill") ?? ""))
        .length,
    };
  });
  // 표시점 hover — Seoul (DOM 의 표시점 path 가운데로 몇 걸음에 나눠 움직인다 — 한 번에 뛰면 pointermove 가 그 자리에
  //   오지 않을 수 있다).
  const seoul = await pub.evaluate(() => {
    const g = document.querySelector("g[data-chart-family='map']");
    const dots = [...g.querySelectorAll("path")].slice(1);
    const b = dots[5].getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  });
  await pub.mouse.move(seoul.x - 20, seoul.y - 20);
  await pub.mouse.move(seoul.x, seoul.y, { steps: 8 });
  await pub.waitForTimeout(800);
  const tip = await pub.evaluate(
    () => document.querySelector("[data-chart-target]")?.textContent ?? "",
  );
  await pub.screenshot({ path: `${OUT}/4-publish-hover.png` });
  record(
    "4. Publish — countries path (grid fill) + 7 markers (first palette colour), hover tooltip Seoul",
    dom.paths === 8 &&
      dom.countriesLength > 10000 &&
      /chart-grid|grid/.test(dom.countriesFill) &&
      dom.markers === 7 &&
      tip.includes("Seoul"),
    { ...dom, tip: tip.slice(0, 80) },
  );
  record("5. no page errors", errors.length === 0, errors);
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
