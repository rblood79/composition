#!/usr/bin/env node
// Chart reaviz 새 종류의 Codex 종료 판독 수리 live (2026-12-01, headed Chrome).
//   1. Components 패널에서 Radial Area · Venn · Map · Meter · Bar 를 넣는다
//   2. Map — Projection 을 Natural Earth 로 바꾸면 Preset 칸이 「Natural Earth」 (Mercator 아님)
//   3. Bar 를 누적으로 두고 종류를 Meter 로 바꾼 것과 같은 상태 (Meter + stackType stacked) — Bar Gap 칸이 보인다
//   4. Publish — Radial Area 의 18 시 바큇살 위를 가리키면 툴팁 제목이 그 시각 (00:00 아님)
//   5. Publish — Venn 의 「Email ∩ Chat」 값 글자 위를 가리키면 그 교집합 툴팁
//   6. Publish — Meter 툴팁 제목 = 연결한 값 필드 이름 (저장된 표본 문구 「Storage used」 가 아님)
//   7. page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-reaviz-review-fixes-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-reaviz-review-fixes-live";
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
  ["radial area", /^Radial Area Chart$/, "radialArea"],
  ["venn", /^Venn Diagram$/, "venn"],
  ["map", /^Map$/, "map"],
  ["meter", /^Meter$/, "meter"],
];

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart reaviz review fixes live");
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
        .map((r) => ({
          id: r.id,
          chartType: r.props.chartType,
          projection: r.props.projection ?? null,
        }));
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
  let made = await charts();
  record(
    "1. Components panel → radial area · venn · map · meter insert",
    CHARTS.every(([, , type]) => made.some((c) => c.chartType === type)),
    { made: made.map((c) => c.chartType) },
  );
  const idOf = (type) => made.find((c) => c.chartType === type).id;
  const openProps = async (type) => {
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
  };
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
  // Preset 칸 (PropertySelect — RAC Select 의 버튼 글자) 의 보이는 값.
  const presetShown = () =>
    page.evaluate(() => {
      const legend = [...document.querySelectorAll("legend, label, span")].find(
        (e) => e.textContent?.trim() === "Preset",
      );
      const field = legend?.closest("fieldset, .react-aria-Select, div");
      const button = field?.querySelector("button");
      return button?.textContent?.trim() ?? null;
    });

  // 2. Map — Natural Earth.
  await openProps("map");
  const presetBefore = await presetShown();
  const group = page.getByRole("radiogroup", { name: /^Projection$/ });
  await group.scrollIntoViewIfNeeded();
  await group.getByRole("radio", { name: /^Natural Earth$/ }).click();
  await page.waitForTimeout(800);
  const presetAfter = await presetShown();
  made = await charts();
  await page.screenshot({ path: `${OUT}/2-map-preset.png` });
  record(
    "2. Map — Natural Earth projection → Preset shows Natural Earth",
    presetBefore === "Mercator" &&
      presetAfter === "Natural Earth" &&
      made.find((c) => c.chartType === "map").projection === "naturalEarth",
    { presetBefore, presetAfter },
  );

  // 3. Meter + 남은 stackType stacked — Bar Gap 칸.
  await setProps("meter", { stackType: "stacked" });
  await openProps("meter");
  const lines = (await page.evaluate(() => document.body.innerText))
    .split("\n")
    .map((l) => l.trim().toLowerCase());
  await page.screenshot({ path: `${OUT}/3-meter-panel.png` });
  record(
    "3. Meter with a stacked stackType left over — Bar Gap field visible",
    lines.includes("bar gap"),
    { barGap: lines.includes("bar gap") },
  );

  // 4 ~ 6. Publish.
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/3-canvas.png` });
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
      ["radialArea", "venn", "meter"].every((t) =>
        document.querySelector(`g[data-chart-family='${t}']`),
      ),
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  // 차트 하나의 툴팁 표면 위 자리 (surface 원점 + scene 좌표) 로 몇 걸음에 나눠 움직인 뒤 툴팁 글자.
  const hover = async (type, at) => {
    const chart = pub
      .locator(".react-aria-Chart")
      .filter({ has: pub.locator(`g[data-chart-family='${type}']`) })
      .first();
    await chart.scrollIntoViewIfNeeded();
    await pub.waitForTimeout(400);
    const point = await chart.evaluate((el, p) => {
      const surface = el.querySelector("[data-chart-targets]");
      const r = surface.getBoundingClientRect();
      return { x: r.left + p.x, y: r.top + p.y };
    }, at);
    await pub.mouse.move(point.x - 30, point.y - 30);
    await pub.mouse.move(point.x, point.y, { steps: 10 });
    await pub.waitForTimeout(700);
    return chart.evaluate(
      (el) => el.querySelector("[data-chart-target]")?.textContent ?? "",
    );
  };
  // 18 시 바큇살 (각도 270° — 12 시 0 · 시계 방향) 의 반지름 중간 = 원 가운데에서 왼쪽.
  const radial = await pub.evaluate(() => {
    const g = document.querySelector("g[data-chart-family='radialArea']");
    const rings = [...g.querySelectorAll("path[stroke-dasharray]")];
    const outer = rings.at(-1).getBBox();
    const svg = g.ownerSVGElement.getBoundingClientRect();
    const surface = g
      .closest(".react-aria-Chart")
      .querySelector("[data-chart-targets]")
      .getBoundingClientRect();
    const cx = outer.x + outer.width / 2 + svg.left - surface.left;
    const cy = outer.y + outer.height / 2 + svg.top - surface.top;
    return { x: cx - outer.width / 4, y: cy };
  });
  const radialTip = await hover("radialArea", radial);
  await pub.screenshot({ path: `${OUT}/4-radial-hover.png` });
  record(
    "4. Publish — Radial Area hover on the 18:00 spoke shows 18:00 (not 00:00)",
    /18:00/.test(radialTip) && !/^00:00/.test(radialTip.trim()),
    { tip: radialTip.slice(0, 80) },
  );
  // Email ∩ Chat 값 글자 (35) 의 자리.
  const vennAt = await pub.evaluate(() => {
    const g = document.querySelector("g[data-chart-family='venn']");
    const t = [...g.querySelectorAll("text")].find(
      (e) => e.textContent?.trim() === "35",
    );
    const b = t.getBoundingClientRect();
    const surface = g
      .closest(".react-aria-Chart")
      .querySelector("[data-chart-targets]")
      .getBoundingClientRect();
    return {
      x: b.left + b.width / 2 - surface.left,
      y: b.top + b.height / 2 - surface.top,
    };
  });
  const vennTip = await hover("venn", vennAt);
  await pub.screenshot({ path: `${OUT}/5-venn-hover.png` });
  record(
    "5. Publish — Venn hover on the Email ∩ Chat value shows that intersection",
    /Email ∩ Chat/.test(vennTip) && /35/.test(vennTip),
    { tip: vennTip.slice(0, 80) },
  );
  const meterAt = await pub.evaluate(() => {
    const g = document.querySelector("g[data-chart-family='meter']");
    const p = g.querySelector("path").getBoundingClientRect();
    const surface = g
      .closest(".react-aria-Chart")
      .querySelector("[data-chart-targets]")
      .getBoundingClientRect();
    return {
      x: p.left + p.width / 2 - surface.left,
      y: p.top + p.height / 2 - surface.top,
    };
  });
  const meterTip = await hover("meter", meterAt);
  await pub.screenshot({ path: `${OUT}/6-meter-hover.png` });
  const meterProps = await page.evaluate((rid) => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root.domInputs.get(rid);
    return { metric: r.props.metric, centerLabel: r.props.centerLabel ?? null };
  }, idOf("meter"));
  record(
    "6. Publish — Meter tooltip title = the connected value field (no stored sample text)",
    meterProps.centerLabel === null &&
      meterTip.startsWith(`${meterProps.metric}Value`) &&
      /64/.test(meterTip),
    { tip: meterTip.slice(0, 80), meterProps },
  );
  record("7. no page errors", errors.length === 0, errors);
} catch (e) {
  record("harness", false, String(e?.stack ?? e));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass).length;
  process.stdout.write(`\n${results.length - failed}/${results.length} PASS\n`);
  process.exit(failed ? 1 : 0);
}
