#!/usr/bin/env node
// adr352-phase7-states-live.mjs — ADR-352 Phase 7 (로딩) live: 연결된 차트의 처음 조회 · 갱신 · 일부 · 빈 결과 · 오류 · 다시 시도를
// 실제 Publish 화면에서 본다. API 는 `context.route` 가 붙잡았다가 답한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase7-states-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase7-states",
);
mkdirSync(OUT, { recursive: true });
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const auth =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
const API = "https://api.example.test";
const states = [];
const errors = [];

let mode = "ok";
let release = () => {};
const rows = (shift = 0) =>
  ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((month, i) => ({
    id: `m${i}`,
    month,
    hours: 210 + ((i * 53 + shift) % 90),
  }));

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: process.env.LOCALE ?? "en-US",
  });
  await context.route(`${API}/**`, async (route) => {
    const answer = mode;
    if (answer === "hold") await new Promise((done) => (release = done));
    if (mode === "fail") return route.fulfill({ status: 500, body: "down" });
    const items = mode === "empty" ? [] : rows(mode === "next" ? 31 : 0);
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
  await nameBox.fill("zz-adr352-phase7-states");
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
            id: "data:collection:hours",
            name: "Hours",
            schema: [
              { id: "f-id", key: "id", type: "string", label: "Id" },
              { id: "f-month", key: "month", type: "string", label: "Month" },
              { id: "f-hours", key: "hours", type: "number", label: "Hours" },
            ],
            keyField: "f-id",
            mockData: [],
            useMockData: false,
            executionPolicy: { mode: "auto" },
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
            id: "data:endpoint:hours",
            name: "hours",
            method: "GET",
            serverId: "data:apiServer:api",
            path: "/hours",
            headers: [],
            queryParams: [],
            bodyType: "none",
            responseMapping: { dataPath: "items", totalPath: "total" },
            targetCollectionId: "data:collection:hours",
            executionMode: "client",
          },
        ],
      }),
    );
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    const body = graph.getEntry(pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    for (const chartType of ["bar", "line", "pie", "treemap"]) {
      const id = `project:node:p7-${chartType}`;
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
              props: {},
              visual: {},
              sizing: { width: set(520), height: set(220) },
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
            collectionId: "hours",
            name: "Hours",
          }),
        ),
      );
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          props: Object.fromEntries(
            Object.entries({
              chartType,
              dimension: "month",
              metric: "hours",
              color: "",
              showTooltip: true,
            }).map(([k, v]) => [k, set(v)]),
          ),
        }),
      );
    }
  }, API);
  await page.waitForTimeout(1500);

  mode = "hold";
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.waitForSelector(".react-aria-Chart");
  await pub.waitForTimeout(1500);
  const snap = async (name) => {
    await pub.waitForTimeout(700);
    const read = await pub.locator(".react-aria-Chart").evaluateAll((els) =>
      els.map((el) => ({
        status: el.dataset.chartStatus,
        notice: el.dataset.chartNotice ?? null,
        rows: Number(el.dataset.chartRowCount),
        skeleton: !!el.querySelector("[data-chart-skeleton]"),
        targets: el.querySelectorAll("[data-chart-targets]").length,
        words: el.innerText || el.textContent,
        buttons: [...el.querySelectorAll("button")].map((b) => b.textContent),
      })),
    );
    states.push({ name, read });
    console.log(name, JSON.stringify(read));
    await pub.screenshot({ path: join(OUT, `${name}.png`) });
    return read;
  };
  await snap("first-load");
  mode = "ok";
  release();
  await snap("ready");
  const retry = async () => {
    const button = pub
      .locator(".react-aria-Chart")
      .first()
      .getByRole("button", { name: /try again|다시 시도/i });
    if (await button.count()) await button.first().click();
    else return false;
    return true;
  };
  for (const [name, answer] of [
    ["empty", "empty"],
    ["failed", "fail"],
  ]) {
    mode = answer;
    await pub.reload();
    await pub.waitForSelector(".react-aria-Chart");
    await snap(name);
  }
  mode = "hold";
  const pressed = await retry();
  await snap("retrying");
  mode = "ok";
  release();
  await snap("retried");
  console.log("retry button", pressed, "errors", errors.length);
} catch (error) {
  errors.push(String(error).slice(0, 800));
  console.log(errors);
} finally {
  writeFileSync(
    join(OUT, "states.json"),
    JSON.stringify({ states, errors }, null, 2),
  );
  await browser.close();
}
