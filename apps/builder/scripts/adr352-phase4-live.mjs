#!/usr/bin/env node
// adr352-phase4-live.mjs — ADR-352 Phase 4 (G4b) live: 실제 Builder 에 주기로 바뀌는 collection 하나와 그것을 읽는 차트 셋 · 표를
// 놓고 저장 · 새로고침한 뒤, Publish 에서 이력 · 멈춤 · 만료 · 이웃 · 실패 · 페이지 이동을 확인한다. API 는 `context.route` 가 답한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase4-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase4",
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

/** 배기가스 온도 — 요청마다 한 표본씩 나아가는 최근 6개. */
const T0 = Date.UTC(2026, 11, 27, 3, 0, 0);
const egt = (n) => ({
  id: `s${n}`,
  at: new Date(T0 + n * 1000).toISOString(),
  egt: 600 + ((n * 37) % 90),
});
let served = 0;
let mode = "ok";
const requests = [];

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
  });
  await context.route(`${API}/**`, async (route) => {
    requests.push(mode);
    if (mode === "fail") return route.fulfill({ status: 500, body: "down" });
    served += 1;
    const items = Array.from({ length: 6 }, (_, i) => egt(served + i));
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({ items, total: items.length }),
    });
  });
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
  await nameBox.fill("zz-adr352-phase4");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace &&
      window.__COMPOSITION_CATALOG__?.canvas,
  );
  await page.waitForTimeout(1200);

  await page.evaluate((API) => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:engine",
            name: "Engine",
            schema: [
              { id: "f-id", key: "id", type: "string", label: "Id" },
              { id: "f-at", key: "at", type: "string", label: "At" },
              { id: "f-egt", key: "egt", type: "number", label: "EGT" },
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
            id: "data:endpoint:engine",
            name: "engine",
            method: "GET",
            serverId: "data:apiServer:api",
            path: "/engine",
            headers: [],
            queryParams: [],
            bodyType: "none",
            responseMapping: { dataPath: "items", totalPath: "total" },
            targetCollectionId: "data:collection:engine",
            executionMode: "client",
          },
        ],
      }),
    );
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    const body = graph.getEntry(pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    const fields = (props) =>
      Object.fromEntries(
        Object.entries(props).map(([key, value]) => [key, set(value)]),
      );
    const insert = (name, type, size) => {
      const id = `project:node:p4-${name}`;
      ws.execute(
        c.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: palette.catalogPaletteDefinitionId(
                graph.library,
                type,
              ),
              children: [],
              props: {},
              visual: {},
              sizing: { width: set(size[0]), height: set(size[1]) },
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
      ws.execute(
        binding.catalogBindingCommand(
          [{ kind: "node", id }],
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "engine",
            name: "Engine",
          }),
        ),
      );
      return id;
    };
    const write = (id, props) =>
      ws.execute(
        c.setFields({ targets: [{ kind: "node", id }], props: fields(props) }),
      );
    const line = {
      chartType: "line",
      dimension: "at",
      metric: "egt",
      color: "",
      dimensionScale: "time",
      includeZero: false,
      showLegend: false,
      showTooltip: true,
    };
    write(insert("live", "Chart", [560, 240]), {
      ...line,
      liveMode: "history",
      liveCount: 9,
      liveSeconds: 600,
      livePause: true,
      currentValue: true,
      trendColor: true,
      plotPattern: "dots",
      annotations: [{ type: "band", y: 620, yEnd: 660, pattern: "lines" }],
    });
    write(insert("side", "Chart", [560, 200]), {
      ...line,
      liveMode: "history",
      liveCount: 30,
    });
    write(insert("plain", "Chart", [560, 180]), line);
    insert("table", "Table", [560, 320]);
  }, API);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, "canvas-live.png") });
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1200);
  const kept = await page.evaluate(() => {
    const props =
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
        "project:node:p4-live",
      ).props;
    return ["liveMode", "liveCount", "livePause", "trendColor"].map(
      (key) => props[key].value,
    );
  });
  check(
    "저장 · 새로고침",
    JSON.stringify(kept) === '["history",9,true,true]',
    kept,
  );

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  // (Builder 도 같은 주기로 읽는다 — Publish 만 세려고 닫는다. 연 창은 문서 사본을 이미 받았다.)
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.waitForFunction(
    () => document.querySelectorAll("[data-chart-targets]").length === 3,
    null,
    { timeout: 20000 },
  );
  await page.close();
  const read = (i) =>
    pub
      .locator(".react-aria-Chart")
      .nth(i)
      .evaluate((el) => ({
        rows: Number(el.dataset.chartRowCount),
        path:
          el.querySelector("[data-chart-interaction], .recharts-surface") &&
          [...el.querySelectorAll("path")]
            .map((p) => p.getAttribute("d"))
            .join("|").length,
        says: el.querySelector(".react-aria-ChartNotice")?.textContent ?? "",
        text: [...el.querySelectorAll("text")].map((t) => t.textContent),
        tip: el.querySelector(".react-aria-Chart-tooltip")?.textContent ?? "",
      }));
  const hold = pub.locator('[data-chart-range-tool="hold"]');
  const until = async (fn, ms = 15000) => {
    const end = Date.now() + ms;
    let last;
    while (Date.now() < end) {
      last = await fn();
      if (last) return last;
      await pub.waitForTimeout(100);
    }
    return last;
  };
  const before = requests.length;
  await pub.waitForTimeout(3300);
  const per = requests.length - before;
  check(
    "차트 셋 · 표가 요청 하나를 나눠 쓴다 (3.3초)",
    per >= 2 && per <= 4,
    per,
  );
  check(
    "이력이 응답 (6행) 보다 길게 쌓이고 개수에서 멈춘다",
    await until(async () => (await read(0)).rows === 9),
    [(await read(0)).rows, (await read(1)).rows, (await read(2)).rows],
  );
  await pub.screenshot({ path: join(OUT, "publish-live.png") });

  await hold.click();
  await pub.waitForTimeout(150);
  const held = await read(0);
  const side = (await read(1)).rows;
  const tableBefore = await pub
    .locator('[role="grid"] [role="row"][data-key]')
    .evaluateAll((rows) => rows.map((r) => r.dataset.key).join());
  await until(async () => /(^|\D)[4-9] updates/.test((await read(0)).says));
  const after = await read(0);
  check(
    "멈춘 차트의 그림 · 글자는 그대로다 (4회 이상 갱신)",
    after.path === held.path &&
      JSON.stringify(after.text) === JSON.stringify(held.text),
    after.says,
  );
  check("만료된 수를 알린다", /[3-9] expired/.test(after.says), after.says);
  check("이웃 차트는 계속 쌓는다", (await read(1)).rows > side, [
    side,
    (await read(1)).rows,
  ]);
  const tableAfter = await pub
    .locator('[role="grid"] [role="row"][data-key]')
    .evaluateAll((rows) => rows.map((r) => r.dataset.key).join());
  check("표도 계속 바뀐다", tableAfter !== tableBefore, [
    tableBefore,
    tableAfter,
  ]);
  const surface = pub
    .locator(".react-aria-Chart")
    .nth(0)
    .locator("[data-chart-targets]");
  const box = await surface.boundingBox();
  await pub.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.6);
  await pub.waitForTimeout(200);
  const tip = (await read(0)).tip;
  await pub.waitForTimeout(2200);
  check(
    "멈춘 차트의 툴팁도 그대로다",
    tip !== "" && (await read(0)).tip === tip,
    tip,
  );
  await pub.screenshot({ path: join(OUT, "publish-held.png") });

  await hold.click();
  await pub.waitForTimeout(200);
  const follow = await read(0);
  check(
    "따라가면 최신으로 한 번에 옮긴다",
    follow.path !== held.path && follow.says === "",
    follow.says,
  );

  mode = "fail";
  check(
    "실패하면 마지막 성공값을 두고 알린다",
    await until(async () => {
      const now = await read(0);
      return /Update failed/.test(now.says) && now.rows === 9;
    }),
    (await read(0)).says,
  );
  check(
    "실시간을 켜지 않은 차트는 지금 규칙대로 비운다",
    (await read(2)).rows === 0,
    [(await read(2)).rows, (await read(2)).says],
  );
  await pub.screenshot({ path: join(OUT, "publish-failed.png") });
  mode = "ok";
  check(
    "다시 성공하면 이어 쌓는다",
    await until(async () => (await read(0)).says === ""),
  );
  check("페이지 오류 0", errors.length === 0, errors);
} catch (error) {
  check("끝까지 실행", false, String(error).slice(0, 800));
} finally {
  writeFileSync(
    join(OUT, "live.json"),
    JSON.stringify({ checks, errors, requests: requests.length }, null, 2),
  );
  await browser.close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
