#!/usr/bin/env node
// adr352-stack-ring-live.mjs — ADR-352 Phase 1 독립 확인 (2026-12-25) 에서 나온 두 가지의 live 재확인:
//   · 쌓은 막대 — 묶음의 바깥 끝만 둥글다 (칸 사이 홈 · 값 끝 선의 돌출 없음)
//   · 산점도 Dot Radius 9 — 그림 영역 끝의 점 고리가 요소 상자 안에 그려진다 (Canvas · Publish 같은 모양)
// 실제 Builder 에 두 차트를 놓고 Canvas (2 배) 와 Publish 를 차트 상자 + 바깥 24px 까지 찍는다.
//
// 사용: BUILDER_URL=http://localhost:5174 node apps/builder/scripts/adr352-stack-ring-live.mjs --out <dir>
//        인증: apps/builder/scripts/.auth-session.json (없으면 ADR352_AUTH_STATE)
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT = resolve(arg("out", ".agent/runs/adr352-stack-ring"));
mkdirSync(OUT, { recursive: true });
const authPath =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
if (!existsSync(authPath)) {
  console.error(`인증 파일 없음: ${authPath} (ADR352_AUTH_STATE 로 지정)`);
  process.exit(2);
}
const SIZE = { width: 480, height: 280 };
const MARGIN = 24;
const ZOOM = 2;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  storageState: loadStorageState(authPath, new URL(url).origin),
  viewport: { width: 1680, height: 1050 },
  deviceScaleFactor: 1,
  locale: "en-US",
  timezoneId: "UTC",
  reducedMotion: "reduce",
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(30000);

await page.goto(`${url}/dashboard`);
await page
  .getByRole("button", { name: /new project/i })
  .first()
  .click();
const nameBox = page.getByRole("textbox", { name: /project name/i });
await nameBox.waitFor();
await nameBox.fill("zz-adr352-stack-ring");
await nameBox.press("Enter");
await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
await page.waitForLoadState("load");
await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
await page.waitForTimeout(1000);

const search = page.getByRole("searchbox", { name: "Search components" });
if (!(await search.isVisible().catch(() => false))) {
  await page.keyboard.press("Alt+Digit2");
  await page.waitForTimeout(500);
}
const chartIds = () =>
  page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return [...ws.root.domInputs.values()]
      .filter((r) => ws.root.typeOf(r) === "Chart")
      .map((r) => r.sourceId);
  });
async function place(label, props) {
  const before = new Set(await chartIds());
  await search.fill(label);
  await page.waitForTimeout(400);
  await page
    .locator("button.list-item")
    .filter({ hasText: new RegExp(`^${label}$`, "i") })
    .first()
    .click();
  await page.waitForFunction((n) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    return (
      [...ws.root.domInputs.values()].filter(
        (r) => ws.root.typeOf(r) === "Chart",
      ).length > n
    );
  }, before.size);
  const id = (await chartIds()).find((x) => !before.has(x));
  await page.evaluate(
    ([id, props, size]) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const set = (value) => ({ kind: "set", value });
      ws.selectRecords([]);
      ws.execute(
        commands.setFields({
          targets: [{ kind: "node", id }],
          sizing: { width: set(size.width), height: set(size.height) },
          props: Object.fromEntries(
            Object.entries(props).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
    },
    [id, { isAnimationActive: false, ...props }, SIZE],
  );
  return id;
}

const CHARTS = [
  ["stacked", "Bar Chart", { stackType: "stacked" }],
  ["stacked-flat", "Bar Chart", { stackType: "stacked", shapeGradient: false }],
  ["scatter-r9", "Scatter Chart", { dotRadius: 9 }],
];
const ids = [];
for (const [, label, props] of CHARTS) ids.push(await place(label, props));
await page.waitForTimeout(800);

/** Canvas 에서 그 차트를 ZOOM 배로 — 상자 바깥 MARGIN 까지. */
async function canvasShot(id, file) {
  const clip = await page.evaluate(
    ([id, zoom, margin, size]) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      ws.selectRecords([]);
      const record = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === id,
      );
      const box = h.canvas.boundsOf(record.id);
      const origin = { x: 420, y: 140 };
      h.canvas.setCamera({
        scale: zoom,
        x: origin.x - box.x * zoom,
        y: origin.y - box.y * zoom,
      });
      const surface = document.querySelector("canvas").getBoundingClientRect();
      return {
        x: surface.x + origin.x - margin * zoom,
        y: surface.y + origin.y - margin * zoom,
        width: (size.width + margin * 2) * zoom,
        height: (size.height + margin * 2) * zoom,
      };
    },
    [id, ZOOM, MARGIN, SIZE],
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(OUT, file), clip });
}
for (const [i, [name]] of CHARTS.entries())
  await canvasShot(ids[i], `canvas-${name}.png`);

const opened = context.waitForEvent("page");
await page
  .getByRole("button", { name: /^(Preview|미리보기)$/ })
  .first()
  .click();
const pub = await opened;
await pub.waitForURL(/\/publish\//, { timeout: 20000 });
pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
await pub.waitForFunction(
  (n) => document.querySelectorAll(".react-aria-Chart").length === n,
  CHARTS.length,
  { timeout: 30000 },
);
await pub.waitForFunction(
  () => document.querySelectorAll("[data-chart-scatter-series]").length > 0,
);
await pub.waitForTimeout(800);
const measured = [];
for (const [i, [name]] of CHARTS.entries()) {
  const chart = pub.locator(".react-aria-Chart").nth(i);
  await chart.scrollIntoViewIfNeeded();
  const box = await chart.boundingBox();
  await pub.screenshot({
    path: join(OUT, `publish-${name}.png`),
    clip: {
      x: Math.max(0, box.x - MARGIN),
      y: Math.max(0, box.y - MARGIN),
      width: box.width + MARGIN * 2,
      height: box.height + MARGIN * 2,
    },
  });
  measured.push(
    await chart.evaluate((el, name) => {
      const frame = el.getBoundingClientRect();
      const inside = (r) =>
        r.left >= frame.left - 0.01 &&
        r.top >= frame.top - 0.01 &&
        r.right <= frame.right + 0.01 &&
        r.bottom <= frame.bottom + 0.01;
      const cells = [...el.querySelectorAll(".recharts-rectangle")].map(
        (cell) => {
          const d = cell.getAttribute("d") ?? "";
          const b = cell.getBBox();
          return {
            x: Math.round(b.x),
            y: b.y,
            h: b.height,
            arcs: (d.match(/[aA]/g) ?? []).length,
          };
        },
      );
      // 같은 x 의 칸 = 한 묶음. 칸마다 호 (둥근 모서리) 수 — 바깥 끝만 둥글면 칸마다 2.
      const stacks = {};
      for (const cell of cells) (stacks[cell.x] ??= []).push(cell);
      const seams = Object.values(stacks).map((group) => {
        const [upper, lower] = group.sort((a, b) => a.y - b.y);
        return lower ? +(lower.y - (upper.y + upper.h)).toFixed(2) : null;
      });
      const dots = [...el.querySelectorAll("[data-chart-scatter-series]")];
      return {
        name,
        arcsPerCell: [...new Set(cells.map((c) => c.arcs))],
        seams: [...new Set(seams)],
        dots: dots.length,
        dotsInside: dots.every((dot) => inside(dot.getBoundingClientRect())),
      };
    }, name),
  );
}
for (const row of measured) console.log(JSON.stringify(row));
const stacked = measured.filter((m) => m.name.startsWith("stacked"));
const scatter = measured.find((m) => m.name === "scatter-r9");
const failed = [
  ...stacked.filter(
    (m) =>
      m.arcsPerCell.join() !== "2" ||
      m.seams.some((gap) => Math.abs(gap) > 0.05),
  ),
  ...(scatter.dots > 0 && scatter.dotsInside ? [] : [scatter]),
];
writeFileSync(
  join(OUT, "stack-ring.json"),
  `${JSON.stringify({ at: new Date().toISOString(), url, measured, failed, errors }, null, 1)}\n`,
);
console.log(
  `실패 ${failed.length} · page error ${errors.length} → ${join(OUT, "stack-ring.json")}`,
);
await browser.close();
process.exit(failed.length || errors.length ? 1 : 0);
