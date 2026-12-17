#!/usr/bin/env node
// Chart palette live: 공통 Accent 원색 · 실제 테마 Mono · Canvas/Preview 검사.
// 두 진입점이 같은 하니스를 사용한다. 출력은 CHART_PALETTE_OUT으로 지정한다.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";
import { ADAPTIVE_ACCENT_V1 } from "../../../packages/rendering/src/primitives/accentPresets.ts";

const BASE_URL = process.env.BUILDER_URL ?? "http://localhost:5173";
const OUT_DIR =
  process.env.CHART_PALETTE_OUT ?? "/private/tmp/adr215-chart-palette-live";

/** Skia 픽셀 — 채도 있는 픽셀을 32-단계 상자로 묶어 상위 색을 돌려준다 (상단 48px 툴바 제외). */
async function skiaInk(page) {
  const canvas = page.getByTestId("skia-canvas-unified");
  const png = await canvas.screenshot();
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  return page.evaluate(
    async ({ base64, minRow }) => {
      const blob = await (
        await fetch(`data:image/png;base64,${base64}`)
      ).blob();
      const bitmap = await createImageBitmap(blob);
      const off = document.createElement("canvas");
      off.width = bitmap.width;
      off.height = bitmap.height;
      const ctx = off.getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      const data = ctx.getImageData(0, 0, off.width, off.height).data;
      const bins = new Map();
      for (let y = minRow; y < off.height; y++)
        for (let x = 0; x < off.width; x++) {
          const i = (y * off.width + x) * 4;
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2];
          const max = Math.max(r, g, b),
            min = Math.min(r, g, b);
          if (max - min < 60 || max < 90) continue;
          const key = `${r >> 5}:${g >> 5}:${b >> 5}`;
          const bin = bins.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
          bin.n++;
          bin.r += r;
          bin.g += g;
          bin.b += b;
          bins.set(key, bin);
        }
      return [...bins.values()]
        .sort((a, b) => b.n - a.n)
        .map((bin) => ({
          n: bin.n,
          rgb: [bin.r / bin.n, bin.g / bin.n, bin.b / bin.n].map(Math.round),
        }));
    },
    { base64: png.toString("base64"), minRow: Math.round(48 * dpr) },
  );
}

/** Preview iframe 의 Chart 마크 페인트 (fill + stroke, 장식·격자 제외) 를 rgb 로. */
async function previewPaints(page) {
  return page.evaluate(() => {
    for (const frame of document.querySelectorAll("iframe")) {
      const doc = frame.contentDocument;
      const chart = doc?.querySelector(".react-aria-Chart");
      if (!chart) continue;
      const svg = chart.querySelector("svg");
      const view = doc.defaultView;
      const toRgb = (paint) => {
        const ctx = doc.createElement("canvas").getContext("2d");
        ctx.fillStyle = "#000";
        ctx.fillStyle = paint;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const skip = (el) =>
        !!el.closest("[data-chart-grid], [data-chart-decoration]") ||
        !!el.closest(
          ".recharts-cartesian-grid, .recharts-polar-grid, .recharts-cartesian-axis, .recharts-polar-angle-axis, .recharts-polar-radius-axis",
        );
      const paints = new Set();
      const alphas = new Set([1]);
      for (const el of svg?.querySelectorAll(
        "path, rect, circle, polygon, sector, stop",
      ) ?? []) {
        if (skip(el)) continue;
        const cs = view.getComputedStyle(el);
        alphas.add(Number(cs.fillOpacity) * Number(cs.opacity));
        alphas.add(Number(cs.strokeOpacity) * Number(cs.opacity));
        for (const key of ["fill", "stroke", "stopColor"]) {
          const v = cs[key];
          if (!v || v === "none" || /^rgba?\(0, 0, 0, 0\)$/.test(v)) continue;
          paints.add(JSON.stringify(toRgb(v)));
        }
      }
      return {
        found: true,
        palette: chart.getAttribute("data-palette"),
        status: chart.getAttribute("data-chart-status"),
        theme: doc.documentElement.getAttribute("data-theme"),
        accent: toRgb(
          view
            .getComputedStyle(chart)
            .getPropertyValue("--chart-accent-1")
            .trim(),
        ),
        slots: Array.from(view.getComputedStyle(chart))
          .filter((key) => /^--chart-series-[1-9]\d*$/.test(key))
          .sort((a, b) => Number(a.slice(15)) - Number(b.slice(15)))
          .map((key) =>
            view.getComputedStyle(chart).getPropertyValue(key).trim(),
          ),
        paints: [...paints].map((t) => JSON.parse(t)),
        alphas: [...alphas].filter((a) => a > 0 && a <= 1),
        background: toRgb(view.getComputedStyle(chart).backgroundColor),
      };
    }
    return { found: false, paints: [] };
  });
}

export async function main(types = ["bar"]) {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({
    headless: !process.argv.includes("--headed"),
  });
  const context = await browser.newContext({
    storageState: loadStorageState(
      `${process.cwd()}/apps/builder/scripts/.auth-session.json`,
      new URL(BASE_URL).origin,
    ),
    viewport: { width: 1500, height: 950 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const findings = [];
  try {
    await page.goto(`${BASE_URL}/dashboard`);
    await page
      .getByRole("button", { name: /new project/i })
      .first()
      .click();
    await page.waitForTimeout(300);
    await page.keyboard.type("Accent chart palette live");
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/builder\//);
    await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.workspace);
    const search = page.getByRole("searchbox", { name: "Search components" });
    if (!(await search.isVisible().catch(() => false)))
      await page
        .getByRole("button", { name: "Components", exact: true })
        .first()
        .click();
    await search.fill("bar chart");
    await page
      .getByRole("button", { name: "Bar chart", exact: true })
      .first()
      .click();
    await page.waitForTimeout(800);
    const id = await page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].find(
        (r) => ws.root.typeOf(r) === "Chart",
      )?.sourceId;
    });
    if (!id) throw Error("Chart insertion failed");
    await page
      .getByRole("button", {
        name: "Compare mode (Preview + Skia)",
        exact: true,
      })
      .click();
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press("Alt+Digit4");
    const lightSwitch = page.getByRole("button", {
      name: "Switch to light mode",
      exact: true,
    });
    if (await lightSwitch.isVisible().catch(() => false))
      await lightSwitch.click();
    const design = page.getByRole("button", { name: "Design", exact: true });
    if ((await design.getAttribute("aria-pressed")) !== "true")
      await design.click();
    await page.getByRole("tab", { name: "Property", exact: true }).click();
    for (const chartType of types)
      for (const palette of ["categorical", "mono"]) {
        await page.evaluate(
          async ({ id, chartType, commands }) => {
            const { setFields } = await import(commands);
            const ws = window.__COMPOSITION_CATALOG__.workspace;
            ws.execute(
              setFields({
                targets: [{ kind: "node", id }],
                props: Object.fromEntries(
                  Object.entries({ chartType, showLegend: false }).map(
                    ([key, value]) => [key, { kind: "set", value }],
                  ),
                ),
              }),
            );
            const record = [...ws.root.domInputs.values()].find(
              (r) => r.sourceId === id,
            );
            if (record) ws.selectRecords([record.id]);
          },
          {
            id,
            chartType,
            commands: `/@fs${process.cwd()}/packages/shared/src/catalog/commands/index.ts`,
          },
        );
        const appearance = page
          .locator('[data-section-id="chartColor"] .section-trigger')
          .first();
        await appearance.scrollIntoViewIfNeeded();
        if ((await appearance.getAttribute("aria-expanded")) === "false")
          await appearance.click();
        const choice = page.getByRole("radio", {
          name: palette === "mono" ? "Mono" : "Categorical",
          exact: true,
        });
        await choice.scrollIntoViewIfNeeded();
        await choice.click();
        await page.waitForTimeout(700);
        const canonical = await page.evaluate((id) => {
          const ws = window.__COMPOSITION_CATALOG__.workspace;
          return [...ws.root.domInputs.values()].find((r) => r.sourceId === id)
            ?.props.palette;
        }, id);
        const preview = await previewPaints(page);
        const slots = preview.slots;
        const split = page.getByRole("separator", {
          name: "Resize the CSS / Canvas compare split",
        });
        await split.focus();
        await page.keyboard.press("Home");
        await page.waitForTimeout(150);
        const ink = await skiaInk(page);
        await page.screenshot({
          path: `${OUT_DIR}/${chartType}-${palette}-canvas.png`,
        });
        await split.focus();
        await page.keyboard.press("End");
        await page.screenshot({
          path: `${OUT_DIR}/${chartType}-${palette}-preview.png`,
        });
        const expected = Object.values(ADAPTIVE_ACCENT_V1);
        const rgb =
          palette === "categorical"
            ? [1, 3, 5].map((i) => parseInt(expected[0].slice(i, i + 2), 16))
            : preview.accent;
        const matches = (paint) =>
          paint.every((v, i) => Math.abs(v - rgb[i]) <= 24);
        const pass =
          canonical === palette &&
          preview.found &&
          preview.palette === (palette === "mono" ? "mono" : null) &&
          (palette !== "categorical" ||
            JSON.stringify(slots.map((s) => s.toLowerCase())) ===
              JSON.stringify(expected.map((s) => s.toLowerCase()))) &&
          ink.some((bin) =>
            preview.alphas.some((alpha) =>
              bin.rgb.every(
                (v, i) =>
                  Math.abs(
                    v - (rgb[i] * alpha + preview.background[i] * (1 - alpha)),
                  ) <= 24,
              ),
            ),
          ) &&
          preview.paints.some(matches);
        findings.push({ chartType, palette, pass, slots, preview, ink });
        console.log(`${pass ? "PASS" : "FAIL"} ${chartType}/${palette}`);
      }
    // Theme UI를 바꾸어 실제 Mono 색 변경과 dark categorical 불변을 별도로 확인한다.
    const beforePink = await previewPaints(page);
    if (
      !(await page
        .getByRole("button", { name: /^Pink #/ })
        .isVisible()
        .catch(() => false))
    )
      await page.keyboard.press("Alt+Digit4");
    await page.getByRole("button", { name: /^Pink #/ }).click();
    await page.waitForTimeout(1000);
    const pink = await previewPaints(page);
    const split = page.getByRole("separator", {
      name: "Resize the CSS / Canvas compare split",
    });
    await split.focus();
    await page.keyboard.press("Home");
    const pinkInk = await skiaInk(page);
    await page.screenshot({ path: `${OUT_DIR}/pink-canvas.png` });
    await split.focus();
    await page.keyboard.press("End");
    await page.screenshot({ path: `${OUT_DIR}/pink-preview.png` });
    const samePink = (rgb) =>
      rgb.every((v, i) => Math.abs(v - pink.accent[i]) <= 24);
    findings.push({
      name: "Theme Pink changes Mono in Canvas and Preview",
      pass:
        pink.palette === "mono" &&
        JSON.stringify(pink.accent) !== JSON.stringify(beforePink.accent) &&
        pink.paints.some(samePink) &&
        pinkInk.some((bin) =>
          pink.alphas.some((alpha) =>
            bin.rgb.every(
              (v, i) =>
                Math.abs(
                  v -
                    (pink.accent[i] * alpha + pink.background[i] * (1 - alpha)),
                ) <= 24,
            ),
          ),
        ),
      beforePink,
      pink,
      pinkInk,
    });
    await page.getByRole("radio", { name: "Categorical", exact: true }).click();
    await page.waitForTimeout(400);
    const light = await previewPaints(page);
    await page
      .getByRole("button", { name: "Switch to dark mode", exact: true })
      .click();
    await page.waitForTimeout(1000);
    const dark = await previewPaints(page);
    await page.screenshot({ path: `${OUT_DIR}/dark-categorical.png` });
    findings.push({
      name: "Dark categorical keeps every Accent slot",
      pass:
        dark.theme === "dark" &&
        dark.palette === null &&
        JSON.stringify(dark.slots) === JSON.stringify(light.slots),
      light,
      dark,
    });
    findings.push({ name: "page errors", pass: errors.length === 0, errors });
  } catch (error) {
    await page.screenshot({ path: `${OUT_DIR}/error.png` }).catch(() => {});
    throw error;
  } finally {
    writeFileSync(
      `${OUT_DIR}/findings.json`,
      JSON.stringify(findings, null, 2),
    );
    await browser.close();
  }
  if (!findings.length || findings.some((f) => !f.pass))
    throw Error("Chart palette verification failed");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
