#!/usr/bin/env node
// datagrid-search-typing-perf.mjs — Data Editor 표의 「행 검색」 에 글자를 칠 때 키마다 화면이 언제 바뀌는지 잰다.
//
// 키는 CDP 로 일정 간격에 보낸다 (응답을 기다리지 않는다 — 앞 키가 밀리면 뒤 키의 지연에 그대로 쌓인다).
// 표가 가질 수 있는 최대는 1,000 행이다 (`CATALOG_COLLECTION_ROW_LIMIT`).
// 지연 = keydown 의 timeStamp → 그 값이 그려진 프레임 뒤. 100 행이 대조군이다.
//
// 사용: pnpm perf:build-dist -- --out <dist> 뒤
//   node apps/builder/scripts/datagrid-search-typing-perf.mjs --dist <dist> [--out <file.json>]
//     [--rows 100,1000] [--cpu 1,4] [--interval 120] [--rounds 3] [--sort off|on|both] [--profile]
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState, waitReady } from "./perf-baseline.mjs";
import { serveHarnessDist } from "./perfDist.mjs";
import { railButton } from "./railButton.mjs";

const arg = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at >= 0 ? process.argv[at + 1] : fallback;
};
const list = (name, fallback) => arg(name, fallback).split(",").map(Number);
const dist = arg("--dist");
if (!dist) {
  console.error("--dist <dir> 필요 (pnpm perf:build-dist -- --out <dir>)");
  process.exit(2);
}
const ROWS = list("--rows", "100,1000");
const CPUS = list("--cpu", "1,4");
const INTERVAL = Number(arg("--interval", "120"));
const ROUNDS = Number(arg("--rounds", "3"));
// `--sort off|on|both` — 이름 열 정렬을 건 표 (키마다 정렬도 다시 한다).
const SORTS = { off: [false], on: [true], both: [false, true] }[
  arg("--sort", "both")
];
const PROFILE = process.argv.includes("--profile");

const server = await serveHarnessDist(
  resolve(dist),
  Number(arg("--port", "4187")),
);
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: [
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const quantile = (values, q) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * q) - 1)];
};

async function openTable(rowCount) {
  const context = await browser.newContext({
    storageState: loadStorageState(
      resolve("apps/builder/scripts/.auth-session.json"),
      new URL(server.url).origin,
    ),
    viewport: { width: 1680, height: 1050 },
    deviceScaleFactor: 2,
    locale: "en-US",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  await page.goto(`${server.url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("zz-datagrid-search");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await waitReady(page);
  await page.evaluate((count) => {
    const parts = [
      "Engine",
      "Rotor",
      "Landing gear",
      "Avionics",
      "Fuel pump",
      "Actuator",
      "Canopy",
      "Radar",
    ];
    const bases = ["Seosan", "Daegu", "Gangneung", "Suwon", "Yecheon"];
    const states = ["Installed", "In repair", "Spare", "Removed"];
    const mockData = Array.from({ length: count }, (_, i) => ({
      id: `P${String(i + 1).padStart(6, "0")}`,
      name: `${parts[i % parts.length]} ${1 + ((i * 7919) % 997)}`,
      serial: `SN-${((i * 2654435761) >>> 0).toString(16).padStart(8, "0")}`,
      aircraft: `KF-${100 + ((i * 31) % 180)}`,
      base: bases[(i * 13) % bases.length],
      state: states[(i * 17) % states.length],
      hours: (i * 37) % 4000,
      note: `Checked after flight ${1 + ((i * 53) % 700)}`,
    }));
    const h = window.__COMPOSITION_CATALOG__;
    h.workspace.execute(
      h.commands.setDataEntries({
        label: "data",
        puts: [
          {
            kind: "collection",
            id: "data:collection:parts",
            name: "Parts",
            schema: Object.keys(mockData[0]).map((key) => ({
              id: `f-${key}`,
              key,
              type: key === "hours" ? "number" : "string",
            })),
            mockData,
            useMockData: true,
          },
        ],
      }),
    );
  }, rowCount);
  const rail = railButton(page, "datatable");
  if ((await rail.getAttribute("aria-pressed")) !== "true") await rail.click();
  const row = page
    .locator('.datatable-tree [role="row"]')
    .filter({ hasText: "Parts" })
    .first();
  await row.waitFor();
  await row.focus();
  await page.keyboard.press("Enter");
  await page.locator(".datagrid-table .datagrid-row").first().waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const log = (window.__typing = { keys: [], long: [] });
    window.addEventListener(
      "keydown",
      (event) => {
        const at = event.timeStamp;
        const started = performance.now();
        const entry = { key: event.key, wait: started - at };
        log.keys.push(entry);
        // rAF 는 이 키의 렌더 뒤 · 그리기 직전, 그 뒤의 message 는 그 프레임을 낸 뒤다.
        requestAnimationFrame(() => {
          const channel = new MessageChannel();
          channel.port1.onmessage = () =>
            (entry.paint = performance.now() - at);
          channel.port2.postMessage(0);
        });
      },
      { capture: true },
    );
    new PerformanceObserver((records) => {
      for (const record of records.getEntries()) log.long.push(record.duration);
    }).observe({ type: "longtask" });
  });
  return { context, page, errors, cdp: await context.newCDPSession(page) };
}

async function typeKeys(cdp, keys) {
  const pending = [];
  const start = performance.now();
  for (let i = 0; i < keys.length; i++) {
    await sleep(Math.max(0, start + i * INTERVAL - performance.now()));
    const key = keys[i];
    const special = { Backspace: 8, Escape: 27 }[key];
    const base = special
      ? { key, code: key, windowsVirtualKeyCode: special }
      : { key, text: key };
    pending.push(
      cdp.send("Input.dispatchKeyEvent", {
        type: special ? "rawKeyDown" : "keyDown",
        ...base,
      }),
      cdp.send("Input.dispatchKeyEvent", {
        type: "keyUp",
        ...base,
        text: undefined,
      }),
    );
  }
  await Promise.all(pending);
}

const BACK = (count) => Array(count).fill("Backspace");
// narrow: 글자마다 맞는 행이 준다 · broad: 모든 행이 계속 맞는다 (note 가 모두 「Checked …」 다) ·
// erase: 지울수록 행이 돌아온다 · clear: Esc 한 번으로 전체가 돌아온다.
const SCENARIOS = [
  ["narrow", "", [..."engine 12"]],
  ["erase", "engine 12", BACK(9)],
  ["broad", "", [..."checked"]],
  ["clear", "engine 12", ["Escape"]],
];

const results = [];
for (const rowCount of ROWS) {
  const { context, page, errors, cdp } = await openTable(rowCount);
  const search = page.getByRole("searchbox", {
    name: /filter rows|search rows/i,
  });
  const info = page.locator(".filter-result-info");
  for (const sorted of SORTS) {
    if (sorted) {
      await page
        .locator(".datagrid-column-head", { hasText: "name" })
        .getByRole("button")
        .last()
        .click();
      await page.getByRole("menuitem", { name: /sort ascending/i }).click();
      await page.waitForTimeout(1500);
    }
    for (const cpu of CPUS) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
      for (const [id, initial, keys] of SCENARIOS) {
        const samples = [];
        const long = [];
        let matched = "";
        for (let round = 0; round < ROUNDS; round++) {
          await search.fill(initial);
          await page.waitForTimeout(cpu > 1 ? 1500 : 600);
          await page.evaluate(() => {
            window.__typing.keys.length = 0;
            window.__typing.long.length = 0;
          });
          const profiling = PROFILE && round === 0;
          if (profiling) {
            await cdp.send("Profiler.enable");
            await cdp.send("Profiler.start");
          }
          await typeKeys(cdp, keys);
          await page.waitForFunction(() =>
            window.__typing.keys.every((key) => key.paint),
          );
          if (profiling) {
            const { profile } = await cdp.send("Profiler.stop");
            writeFileSync(
              `${arg("--out", "/private/tmp/datagrid-search")}.${rowCount}-${sorted ? "sorted" : "plain"}-${cpu}x-${id}.cpuprofile`,
              JSON.stringify(profile),
            );
          }
          await page.waitForTimeout(200);
          const log = await page.evaluate(() => window.__typing);
          if (log.keys.length !== keys.length)
            throw new Error(`${id}: 키 ${log.keys.length}/${keys.length}`);
          samples.push(...log.keys);
          long.push(...log.long);
          matched = (await info.count()) ? await info.textContent() : "(all)";
        }
        const paint = samples.map((sample) => sample.paint);
        const row = {
          rows: rowCount,
          sorted,
          cpu,
          scenario: id,
          p50: Math.round(quantile(paint, 0.5)),
          p95: Math.round(quantile(paint, 0.95)),
          max: Math.round(Math.max(...paint)),
          maxWait: Math.round(
            Math.max(...samples.map((sample) => sample.wait)),
          ),
          longTasks: long.length,
          longest: Math.round(Math.max(0, ...long)),
          keys: paint.length,
          perKey: Object.fromEntries(
            keys.map((key, i) => [
              `${i}:${key}`,
              Math.round(
                quantile(
                  samples
                    .filter((_, at) => at % keys.length === i)
                    .map((s) => s.paint),
                  0.5,
                ),
              ),
            ]),
          ),
          matched: matched.trim(),
          firstRow: (
            await page
              .locator(".datagrid-row")
              .first()
              .textContent({ timeout: 500 })
              .catch(() => "")
          )?.slice(0, 24),
          domRows: await page.locator(".datagrid-row").count(),
        };
        results.push(row);
        console.log(JSON.stringify(row));
      }
    }
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await search.fill("");
  }
  if (errors.length) console.log("pageErrors", rowCount, errors);
  await context.close();
}
writeFileSync(
  resolve(arg("--out", "/private/tmp/datagrid-search-typing.json")),
  JSON.stringify(
    { interval: INTERVAL, rounds: ROUNDS, chrome: browser.version(), results },
    null,
    2,
  ),
);
await browser.close();
await server.close?.();
process.exit(0);
