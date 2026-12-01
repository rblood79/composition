#!/usr/bin/env node
// Chart reaviz 프로퍼티 2번 묶음 live (사용자 2026-12-01 「추천 순서대로」, headed Chrome).
//   1. Components 패널에서 Bar · Pie · Sankey · Treemap 을 넣는다
//   2. Properties — Bar Min Length · All Labels (pie) · Link Opacity (%) · Node Order · Group Header Height · Group Padding
//   3. 값을 넣고 Canvas 를 찍는다 (3-canvas*.png)
//   4. Publish — 표본 행의 짧은 막대 둘이 최소 길이 100 (scene 과 같은 상자는 브라우저 테스트), sankey 흐름 불투명도 0.6, treemap 머리글 30 · 묶음 여백 6 (첫 칸이 묶음
//      머리글 아래 6 안쪽)
//   5. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-round2-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-round2-live";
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

const CHARTS = [
  [
    "bar",
    /^Bar chart$/i,
    "bar",
    {
      barMinHeight: 100,
      // 표본 행 — 짧은 막대 둘 (작은 양수 · 작은 음수) 이 최소 길이로 늘어난다.
      data: [
        { category: "Mon", value: 300, series: "A" },
        { category: "Tue", value: 3, series: "A" },
        { category: "Wed", value: -4, series: "A" },
      ],
    },
    ["Bar Min Length"],
  ],
  [
    "pie",
    /^Pie chart$/i,
    "pie",
    { showValueLabels: true, displayAllLabels: true },
    ["All Labels"],
  ],
  [
    "sankey",
    /^Sankey Diagram$/,
    "sankey",
    { linkOpacity: 60, nodeSort: "value" },
    ["Link Opacity (%)", "Node Order"],
  ],
  [
    "treemap",
    /^Treemap$/,
    "treemap",
    { tilePaddingTop: 30, tilePaddingOuter: 6 },
    ["Group Header Height", "Group Padding"],
  ],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz round2 live");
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
        .map((r) => ({ id: r.id, chartType: r.props.chartType }));
    });
  for (const [query, name] of CHARTS) {
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const before = (await charts()).length;
    await search.fill(query);
    await page.waitForTimeout(400);
    await page
      .locator("button.list-item")
      .filter({ hasText: name })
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
  const made = await charts();
  record(
    "1. Components panel → bar · pie · sankey · treemap insert",
    CHARTS.every(([, , type]) => made.some((c) => c.chartType === type)) &&
      errors.length === 0,
    { made: made.map((c) => c.chartType) },
  );
  const idOf = (type) => made.find((c) => c.chartType === type).id;
  const setProps = (type, values) =>
    page.evaluate(
      ([id, vals]) => {
        const h = window.__COMPOSITION_CATALOG__;
        const rec = h.workspace.root.domInputs.get(id);
        h.workspace.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id: rec.sourceId }],
            props: Object.fromEntries(
              Object.entries(vals).map(([k, v]) => [
                k,
                { kind: "set", value: v },
              ]),
            ),
          }),
        );
      },
      [idOf(type), values],
    );
  const lineOf = (text, label) =>
    text
      .split("\n")
      .some((line) => line.trim().toLowerCase() === label.toLowerCase());
  // 2. 패널 칸 (pie 는 값 이름표를 켠 뒤에 보인다).
  await setProps("pie", { showValueLabels: true });
  const panel = {};
  for (const [, , type, , labels] of CHARTS) {
    await page.evaluate(
      (rid) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([rid]),
      idOf(type),
    );
    await page.waitForTimeout(800);
    if (
      !(await page
        .getByText(/^Chart type$/i)
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await page.keyboard.press("Alt+Digit5");
      await page.waitForTimeout(800);
    }
    const text = await page.evaluate(() => document.body.innerText);
    writeFileSync(`${OUT}/2-panel-${type}.txt`, text);
    panel[type] = labels.filter((l) => !lineOf(text, l));
  }
  await page.screenshot({ path: `${OUT}/2-panel-treemap.png` });
  record(
    "2. Properties — each new field shows on its type",
    Object.values(panel).every((m) => m.length === 0),
    panel,
  );
  // 3. 값 → Canvas.
  for (const [, , type, values] of CHARTS) await setProps(type, values);
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
  await page.mouse.move(800, 500);
  for (let k = 1; k <= 3; k++) {
    await page.mouse.wheel(0, 360);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/3-canvas-${k}.png` });
  }
  record(
    "3. Canvas captured after the edits (3-canvas*.png — screenshot only, pixels not judged; page errors 0)",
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
    () =>
      document.querySelectorAll(".react-aria-Chart").length >= 4 &&
      document.querySelector("g[data-chart-family='sankey']") &&
      document.querySelector("g[data-chart-family='treemap']") &&
      document.querySelector("path.recharts-rectangle") &&
      document.querySelector("path.recharts-sector"),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(2000);
  const cdp = await context.newCDPSession(pub);
  const all = pub.locator(".react-aria-Chart");
  for (let i = 0; i < (await all.count()); i++) {
    const c = all.nth(i);
    await c.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(300);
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
  const dom = await pub.evaluate(() => {
    const charts = [...document.querySelectorAll(".react-aria-Chart")];
    const has = (sel) => charts.find((c) => c.querySelector(sel));
    const bar = has("path.recharts-rectangle");
    const heights = [...bar.querySelectorAll("path.recharts-rectangle")].map(
      (p) => p.getBBox().height,
    );
    const sankey = has("g[data-chart-family='sankey']").querySelector(
      "g[data-chart-family='sankey']",
    );
    const linkOps = [
      ...new Set(
        [...sankey.querySelectorAll("path[fill^='url(']")].flatMap((p) => {
          const id = p.getAttribute("fill").match(/url\(#(.+)\)/)[1];
          return [
            ...sankey.ownerSVGElement.querySelectorAll(`[id="${id}"] stop`),
          ].map((s) => s.style.stopOpacity);
        }),
      ),
    ];
    const tm = has("g[data-chart-family='treemap']").querySelector(
      "g[data-chart-family='treemap']",
    );
    const rects = [...tm.querySelectorAll("rect")].map((r) => ({
      x: Number(r.getAttribute("x")),
      y: Number(r.getAttribute("y")),
    }));
    const minY = Math.min(...rects.map((r) => r.y));
    const minX = Math.min(...rects.map((r) => r.x));
    const svgBox = tm.ownerSVGElement.getBoundingClientRect();
    return {
      heights,
      linkOps,
      firstLeaf: { x: minX, y: minY },
      svgW: svgBox.width,
    };
  });
  record(
    "4. Publish — bars ≥ 100px, sankey link opacity 0.6 (hot 0.83), treemap first leaf below a 30px header and 6px padding",
    dom.heights.length === 3 &&
      dom.heights.every((h) => h >= 99.5) &&
      // 300 대비 3 · −4 는 1 % 남짓 — 최소 길이가 아니면 100 보다 짧다.
      dom.heights.filter((h) => Math.abs(h - 100) < 0.5).length === 2 &&
      dom.linkOps.every((o) => o === "0.6" || o === "0.83") &&
      dom.linkOps.includes("0.6") &&
      dom.firstLeaf.y >= 30 + 6 - 0.5,
    dom,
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
