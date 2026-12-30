#!/usr/bin/env node
// adr352-phase4-look-live.mjs — ADR-352 Phase 4 의 모양 live: 마지막 값 · 증감 색 · 바탕 무늬 · 구간 빗금 · 멈춤 버튼을 정지한 표본으로
// Canvas 와 Publish 에 나란히 그려 비교하고 (색 칸의 차이), 게이지가 구간을 넘을 때 색이 이어 바뀌는지 본다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase4-look-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase4-look",
);
mkdirSync(OUT, { recursive: true });
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const auth =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
const API = "https://api.example.test";
const errors = [];
const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail ?? "")}`,
  );
};

/** 엔진 부하 — 요청마다 한 단계씩 구간을 넘는다. */
let load = 20;
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
  });
  await context.route(`${API}/**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ items: [{ id: "eng-1", load }], total: 1 }),
    }),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(`builder: ${e}`));
  await page.goto(`${url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const nameBox = page.getByRole("textbox", { name: /project name/i });
  await nameBox.waitFor();
  await nameBox.fill("zz-adr352-phase4-look");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace &&
      window.__COMPOSITION_CATALOG__?.canvas,
  );
  await page.waitForTimeout(1200);

  const names = await page.evaluate((API) => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    const body = graph.getEntry(pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    const insert = (name, props, size) => {
      const id = `project:node:look-${name}`;
      ws.execute(
        c.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: palette.catalogPaletteDefinitionId(
                graph.library,
                "Chart",
              ),
              children: [],
              props: Object.fromEntries(
                Object.entries(props).map(([key, value]) => [key, set(value)]),
              ),
              visual: {},
              sizing: { width: set(size[0]), height: set(size[1]) },
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
      return id;
    };
    const day = (i) => `2026-12-${String(i + 1).padStart(2, "0")}`;
    const rows = (up) =>
      Array.from({ length: 12 }, (_, i) => ({
        id: `r${i}`,
        at: day(i),
        egt: 620 + ((i * 37) % 60) + (up ? i * 4 : -i * 4),
        n1: 640 + ((i * 23) % 40),
      }));
    const line = {
      chartType: "line",
      dimension: "at",
      metric: "egt",
      color: "",
      dimensionScale: "time",
      includeZero: false,
      showLegend: false,
      showTooltip: true,
      isAnimationActive: false,
    };
    const looks = {
      trend: {
        ...line,
        data: rows(true),
        currentValue: true,
        trendColor: true,
        plotPattern: "lines",
      },
      dots: {
        ...line,
        chartType: "area",
        data: rows(false),
        currentValue: true,
        trendColor: true,
        plotPattern: "dots",
        annotations: [{ type: "band", y: 610, yEnd: 640, pattern: "lines" }],
      },
      ends: {
        ...line,
        data: rows(true),
        dataMode: "columns",
        valueFields: ["egt", "n1"],
        endLabels: true,
        currentValue: true,
      },
      pause: {
        ...line,
        data: rows(true),
        liveMode: "latest",
        livePause: true,
        zoomControls: true,
        rangePresets: ["7"],
      },
    };
    for (const [name, props] of Object.entries(looks))
      insert(name, props, [560, 220]);
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:load",
            name: "Load",
            schema: [
              { id: "f-id", key: "id", type: "string", label: "Id" },
              { id: "f-load", key: "load", type: "number", label: "Load" },
            ],
            keyField: "f-id",
            mockData: [],
            useMockData: false,
            executionPolicy: { mode: "interval", intervalSec: 1 },
          },
          {
            kind: "apiServer",
            id: "data:apiServer:api",
            name: "api",
            key: "api",
            baseUrl: API,
            credentials: "same-origin",
          },
          {
            kind: "endpoint",
            id: "data:endpoint:load",
            name: "load",
            method: "GET",
            serverId: "data:apiServer:api",
            path: "/load",
            headers: [],
            queryParams: [],
            bodyType: "none",
            responseMapping: { dataPath: "items", totalPath: "total" },
            targetCollectionId: "data:collection:load",
            executionMode: "client",
          },
        ],
      }),
    );
    const gauge = insert(
      "gauge",
      {
        chartType: "gauge",
        metric: "load",
        bands: ["50", "80"],
        bandColors: "rising",
        liveMode: "latest",
      },
      [320, 220],
    );
    ws.execute(
      binding.catalogBindingCommand(
        [{ kind: "node", id: gauge }],
        binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "load",
          name: "Load",
        }),
      ),
    );
    return Object.keys(looks);
  }, API);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, "canvas.png") });

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.waitForFunction(
    (n) => document.querySelectorAll("[data-chart-targets]").length === n,
    names.length + 1,
    { timeout: 20000 },
  );
  await pub.waitForTimeout(600);
  await pub.screenshot({ path: join(OUT, "publish.png"), fullPage: true });
  await page.close();
  const says = await pub
    .locator(".react-aria-Chart")
    .evaluateAll((all) =>
      all.map((el) =>
        [...el.querySelectorAll("text")].map((t) => t.textContent),
      ),
    );
  check(
    "마지막 값이 보인다",
    says[0].at(-1) === String(620 + ((11 * 37) % 60) + 44),
    [says[0].at(-1), says[1].at(-1), says[2].slice(-2)],
  );
  check(
    "멈춤 버튼이 구간 도구와 한 줄에 선다",
    await pub.evaluate(() => {
      const box = (tool) =>
        document
          .querySelector(`[data-chart-range-tool="${tool}"]`)
          ?.getBoundingClientRect();
      const [hold, all] = [box("hold"), box("all")];
      return !!hold && !!all && Math.abs(hold.top - all.top) < 1;
    }),
  );
  const gauge = pub.locator(".react-aria-Chart").nth(names.length);
  const paints = () =>
    gauge.evaluate((el) =>
      [...el.querySelectorAll("[data-chart-family] > *")].map((m) => {
        const own = getComputedStyle(m);
        return `${own.fill}|${own.stroke}`;
      }),
    );
  const rest = await paints();
  // (매 frame 의 색 — 이어 바뀌면 처음도 끝도 아닌 색이 있다.)
  await gauge.evaluate((el) => {
    window.__seen = [];
    const read = () => {
      window.__seen.push(
        [...el.querySelectorAll("[data-chart-family] > *")]
          .map((m) => {
            const own = getComputedStyle(m);
            return `${own.fill}|${own.stroke}`;
          })
          .join(";"),
      );
      window.__raf = requestAnimationFrame(read);
    };
    read();
  });
  load = 92;
  await pub.waitForTimeout(2600);
  const seen = await pub.evaluate(() => {
    cancelAnimationFrame(window.__raf);
    return [...new Set(window.__seen)];
  });
  const end = (await paints()).join(";");
  await pub.screenshot({ path: join(OUT, "gauge-after.png"), fullPage: true });
  check(
    "게이지가 구간을 넘으면 색이 이어 바뀐다",
    end !== rest.join(";") && seen.length > 4,
    { states: seen.length, before: rest.slice(0, 4), after: end.slice(0, 160) },
  );
  check("페이지 오류 0", errors.length === 0, errors);
} catch (error) {
  check("끝까지 실행", false, String(error).slice(0, 800));
} finally {
  writeFileSync(
    join(OUT, "live.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
