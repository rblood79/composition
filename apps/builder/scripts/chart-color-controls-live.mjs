#!/usr/bin/env node
// Chart 색 편집 live — 색 견본과 범주별 색 (사용자 결정 2026-12-10, headed Chrome).
//   1. Bar Chart — Series 색 칸마다 기본색 견본, 공통 Accent 전체 색이 모두 견본을 가진다
//   2. Pie · 시리즈 하나인 Radial · 범주색 막대 — Series 구획에 범주마다 색 칸, 고르면 그 범주만 저장
//   3. Canvas 픽셀 — 고른 색이 고르기 전보다 늘어난다
//   4. 테마 — accent 를 바꾸면 Mono 견본이 따라간다. Publish 의 Chart 안 `--chart-series-N` 값과 같다
//   5. Publish — 고른 조각이 `--chart-series-6`
//   6. page error 0
//   7. 겹침 — 다른 항목이 쓰는 색은 목록에서 비활성, 새로 생긴 시리즈는 정한 색을 피한다 (bar · line · pie)
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/chart-color-controls-live.mjs <out-dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { ADAPTIVE_ACCENT_V1 } from "../../../packages/rendering/src/primitives/accentPresets.ts";
const COLORS = Object.values(ADAPTIVE_ACCENT_V1);
import { chromium } from "playwright";
import { PNG } from "pngjs";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/chart-color-controls-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1500)}\n`,
  );
};
const browser = await chromium.launch({ headless: false, channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
    new URL(BASE).origin,
  ),
  viewport: { width: 1500, height: 950 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

const rgb = (hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** 그 색에 가까운 픽셀 수 — 막대 · 조각은 반투명 · gradient 라 hue 로 센다. */
function pixelsLike(png, [r, g, b]) {
  let n = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    const d =
      Math.abs(png.data[i] - r) +
      Math.abs(png.data[i + 1] - g) +
      Math.abs(png.data[i + 2] - b);
    if (d < 70) n++;
  }
  return n;
}

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("chart color live");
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
  await search.fill("bar chart");
  await page.waitForTimeout(400);
  await page
    .getByRole("button", { name: /^Bar chart$/i })
    .first()
    .click();
  const chart = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart",
      );
      return r && { id: r.id, sourceId: r.sourceId, props: r.props };
    });
  await page.waitForFunction(
    () => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].some(
        (r) => ws.root.typeOf(r) === "Chart",
      );
    },
    null,
    { timeout: 20000 },
  );
  const setProps = async (props) => {
    await page.evaluate((values) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = [...ws.root.domInputs.values()].find(
        (x) => ws.root.typeOf(x) === "Chart",
      );
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: r.sourceId }],
          props: Object.fromEntries(
            Object.entries(values).map(([k, v]) => [
              k,
              v === null ? { kind: "remove" } : { kind: "set", value: v },
            ]),
          ),
        }),
      );
      ws.selectRecords([r.id]);
    }, props);
    await page.waitForTimeout(900);
  };
  await setProps({ chartType: "bar" });
  if (
    !(await page
      .getByText(/^Chart type$/i)
      .first()
      .isVisible()
      .catch(() => false))
  ) {
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit5");
    await page.waitForTimeout(1200);
  }
  const hexOf = (css) => {
    const n = (css.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    return `#${n.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  };
  const listSwatches = async (trigger) => {
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await page.waitForTimeout(400);
    const list = await page.evaluate(() =>
      [...document.querySelectorAll("[role=option]")].map((o) => ({
        name: o.getAttribute("aria-label") ?? o.textContent.trim(),
        color: getComputedStyle(
          o.querySelector(".property-swatch, .color-cell__fill") ??
            document.body,
        ).backgroundColor,
        has: Boolean(o.querySelector(".property-swatch, .color-cell__fill")),
      })),
    );
    return list;
  };

  // 1. Series 색 칸.
  const seriesSection = page
    .locator('[data-section-id="chartColor"] .section-trigger')
    .first();
  await seriesSection.scrollIntoViewIfNeeded();
  if ((await seriesSection.getAttribute("aria-expanded")) === "false")
    await seriesSection.click();
  const seriesTrigger = page.locator(".chart-series-color button").first();
  const series = await listSwatches(seriesTrigger);
  await page.screenshot({ path: `${OUT}/1-series-open.png` });
  await page.keyboard.press("Escape");
  record(
    "1. bar series — current palette choices have swatches",
    series.length === COLORS.length + 1 &&
      series.every((o) => o.has) &&
      series[0].color === series[1].color &&
      hexOf(series[1].color) === COLORS[0].toLowerCase(),
    series,
  );

  // 2 · 3. 범주색 종류.
  const DATA = ["Seoul", "Busan", "Daegu", "Jeju"].map((category, i) => ({
    id: `r${i}`,
    category,
    value: 40 - i * 7,
  }));
  const PICKED_COLOR = rgb(COLORS[5]);
  const canvasShot = async (name) =>
    PNG.sync.read(
      await page
        .locator("canvas")
        .first()
        .screenshot({ path: `${OUT}/${name}.png` }),
    );
  for (const [chartType, colorBy] of [
    ["pie", null],
    ["radial", null],
    ["bar", "category"],
  ]) {
    await setProps({
      chartType,
      colorBy,
      color: null,
      data: DATA,
      seriesConfig: null,
      showLegend: true,
    });
    const before = pixelsLike(
      await canvasShot(`2-${chartType}-before`),
      PICKED_COLOR,
    );
    const field = page
      .locator("fieldset")
      .filter({ has: page.locator("legend", { hasText: /^Busan$/ }) })
      .first();
    const trigger = field.getByRole("button").first();
    const fields = await page.evaluate(() =>
      [...document.querySelectorAll("legend.fieldset-legend")]
        .map((l) => l.textContent)
        .filter((t) => ["Seoul", "Busan", "Daegu", "Jeju"].includes(t)),
    );
    await listSwatches(trigger);
    await page.screenshot({ path: `${OUT}/2-${chartType}-open.png` });
    await page.getByRole("option", { name: "Color 6" }).click();
    await page.waitForTimeout(900);
    const saved = (await chart()).props.seriesConfig;
    const after = pixelsLike(
      await canvasShot(`3-${chartType}-after`),
      PICKED_COLOR,
    );
    record(
      `2 · 3. ${chartType} — one field per category, the pick is saved and drawn`,
      fields.length === 4 &&
        JSON.stringify(saved) ===
          '[{"key":"[\\"category\\",\\"Busan\\"]","colorToken":"--chart-series-6"}]' &&
        after > before + 300,
      { fields, saved, before, after },
    );
  }

  // 7. 겹침 — 다른 항목의 색은 비활성 (bar · line · pie), 늘어난 시리즈는 정한 색을 피한다.
  const disabledOf = async (trigger, name) => {
    await listSwatches(trigger);
    const list = await page.evaluate(() =>
      [...document.querySelectorAll("[role=option]")]
        .filter((o) => o.getAttribute("aria-disabled") === "true")
        .map((o) => ({
          name: o.getAttribute("aria-label") ?? o.textContent.trim(),
          opacity: getComputedStyle(o).opacity,
          color: getComputedStyle(o).color,
        })),
    );
    await page.screenshot({ path: `${OUT}/7-${name}-disabled.png` });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    return list;
  };
  const rowsFor = (names) =>
    ["Jan", "Feb", "Mar"].flatMap((category, i) =>
      names.map((series, k) => ({
        id: `${category}-${series}`,
        category,
        series,
        value: 10 + i * 3 + k * 5,
      })),
    );
  for (const chartType of ["bar", "line"]) {
    await setProps({
      chartType,
      colorBy: null,
      color: "series",
      data: rowsFor(["a", "b"]),
      seriesConfig: null,
    });
    const off = await disabledOf(
      page.locator(".chart-series-color button").first(),
      chartType,
    );
    // a 에 「Color 3」 을 주고 시리즈 c 를 늘린다 — c 의 기본색이 3 번이다.
    await listSwatches(page.locator(".chart-series-color button").first());
    await page.getByRole("option", { name: "Color 3" }).click();
    await page.waitForTimeout(600);
    await setProps({ data: rowsFor(["a", "b", "c"]) });
    const colors = await page.evaluate(() =>
      [
        ...document.querySelectorAll(".chart-series-color .property-swatch"),
      ].map((el) => getComputedStyle(el).backgroundColor),
    );
    await canvasShot(`7-${chartType}-grown`);
    record(
      `7. ${chartType} — used colors are disabled, a new series avoids a set color`,
      off.map((o) => o.name).join() === "Color 2" &&
        colors.length === 3 &&
        new Set(colors).size === 3,
      { off, colors },
    );
  }
  await setProps({
    chartType: "pie",
    color: null,
    data: DATA,
    seriesConfig: null,
  });
  const pieOff = await disabledOf(
    page
      .locator("fieldset")
      .filter({ has: page.locator("legend", { hasText: /^Busan$/ }) })
      .first()
      .getByRole("button")
      .first(),
    "pie",
  );
  record(
    "7. pie — the other slices' colors are disabled",
    pieOff.map((o) => o.name).join() === "Color 1,Color 3,Color 4",
    pieOff,
  );
  await setProps({
    seriesConfig: [
      {
        key: JSON.stringify(["category", "Busan"]),
        colorToken: "--chart-series-6",
      },
    ],
  });

  // 8. 공통 팔레트 수만큼 조각을 만들면 서로 다른 색을 쓴다.
  await setProps({
    chartType: "pie",
    color: null,
    seriesConfig: null,
    data: Array.from({ length: COLORS.length }, (_, i) => ({
      id: `m${i}`,
      category: `M${i + 1}`,
      value: 20 + (i % 3),
    })),
  });
  await canvasShot("8-pie-palette");
  const paletteSwatches = await page.evaluate(() =>
    [...document.querySelectorAll("fieldset")]
      .filter((f) =>
        /^M\d+$/.test(f.querySelector("legend")?.textContent ?? ""),
      )
      .map((f) => {
        const el = f.querySelector(".property-swatch");
        return el && getComputedStyle(el).backgroundColor;
      }),
  );
  record(
    "8. one slice per accent preset — distinct colors",
    paletteSwatches.length === COLORS.length &&
      new Set(paletteSwatches).size === COLORS.length,
    paletteSwatches,
  );
  await setProps({
    data: DATA,
    seriesConfig: [
      {
        key: JSON.stringify(["category", "Busan"]),
        colorToken: "--chart-series-6",
      },
    ],
  });

  // 5. Publish.
  const publish = async (name) => {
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
    await pub.waitForFunction(
      () => document.querySelector(".react-aria-Chart svg path"),
      null,
      { timeout: 60000 },
    );
    await pub.waitForTimeout(2500);
    const out = await pub.evaluate(() => {
      const el = document.querySelector(".react-aria-Chart");
      const probe = document.createElement("i");
      el.append(probe);
      const vars = [];
      for (
        let i = 0;
        getComputedStyle(el)
          .getPropertyValue(`--chart-series-${i + 1}`)
          .trim();
        i++
      ) {
        probe.style.color = `var(--chart-series-${i + 1})`;
        const c = document.createElement("canvas").getContext("2d");
        c.fillStyle = getComputedStyle(probe).color;
        c.fillRect(0, 0, 1, 1);
        vars.push([...c.getImageData(0, 0, 1, 1).data].slice(0, 3));
      }
      probe.remove();
      return {
        vars,
        slots: [...el.querySelectorAll(".recharts-sector, .recharts-rectangle")]
          .map((p) => {
            const fill = p.getAttribute("fill") ?? "";
            const id = fill.match(/url\(#(.+)\)/)?.[1];
            const paint = id
              ? (el.querySelector(`[id="${id}"] stop`)?.getAttribute("style") ??
                "")
              : fill;
            return paint.match(/--chart-series-(\d+)/)?.[1];
          })
          .filter(Boolean),
      };
    });
    await pub.screenshot({ path: `${OUT}/5-publish-${name}.png` });
    await pub.close();
    await page.bringToFront();
    return out;
  };
  await setProps({ chartType: "pie", colorBy: null });
  const pie = await publish("pie");
  record(
    "5. Publish pie — the same slice takes color 6",
    JSON.stringify(pie.slots) === '["1","6","3","4"]',
    pie.slots,
  );

  // 4. 테마 — Mono 가 문서 accent 를 따른다.
  await setProps({ chartType: "pie", palette: "mono" });
  const monoTrigger = page
    .locator("fieldset")
    .filter({ has: page.locator("legend", { hasText: /^Seoul$/ }) })
    .first()
    .getByRole("button")
    .first();
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
  const swatchRgb = async () => {
    const list = await listSwatches(monoTrigger);
    await page.keyboard.press("Escape");
    return list
      .slice(1)
      .map((o) => (o.color.match(/\d+/g) ?? []).slice(0, 3).map(Number));
  };
  const blue = await swatchRgb();
  const bluePub = await publish("mono-blue");
  await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    ws.execute(
      h.commands.createTheme({
        theme: {
          kind: "theme",
          id: "project:theme:live-pink",
          name: "Live pink",
          tokenIds: [],
          preset: {
            tint: "pink",
            neutral: "neutral",
            radius: "md",
            darkMode: "light",
          },
        },
        activate: true,
      }),
    );
  });
  await page.waitForTimeout(1500);
  const pink = await swatchRgb();
  await page.screenshot({ path: `${OUT}/4-mono-pink.png` });
  const pinkPub = await publish("mono-pink");
  record(
    "4. Mono swatches = the Chart's own colors in Publish, before and after the accent change",
    blue.every((c, i) => same(c, bluePub.vars[i])) &&
      pink.every((c, i) => same(c, pinkPub.vars[i])) &&
      !same(blue[1], pink[1]),
    { blue, bluePub: bluePub.vars, pink, pinkPub: pinkPub.vars },
  );
  record("6. no page error", errors.length === 0, { errors });
} catch (error) {
  record("live run", false, { error: String(error), errors });
  await page.screenshot({ path: `${OUT}/error.png` }).catch(() => {});
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.some((r) => !r.pass) ? 1 : 0);
}
