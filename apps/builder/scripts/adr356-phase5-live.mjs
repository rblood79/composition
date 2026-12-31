#!/usr/bin/env node
// adr356-phase5-live.mjs — 인터넷이 없는 두 브라우저에서 Builder 가 내보낸 묶음을 연다 (ADR-356 G5).
//
//   VITE_DEMO_MODE=true VITE_COMPOSITION_HARNESS=1 로 빌드한 폴더를 준다.
//   node apps/builder/scripts/adr356-phase5-live.mjs --dist <dist> --out <dir>
//
//   문서     표본 다섯 (뒤의 둘이 모든 type 을 담는다) · 언어를 ja · zh 로 둔 둘 · 시험 API 로 채우는 표 · 차트 · 폼 · Gantt.
//            모두 파일 메뉴로 가져와 파일 메뉴의 「납품 묶음 내보내기」 로 낸다.
//   인터넷   Chromium 은 이름 풀기를 막고 (localhost 와 이 기기의 주소만), WebKit 은 그 밖의 요청을 끊는다. 나가려 한 요청을 센다.
//   주소     하위 경로 (`/a/b/`) 의 localhost 와, `localhost` 가 아닌 HTTP 주소 (LAN)
//   Preview  같은 문서 · 같은 API 로 Builder 의 Preview 와 묶음의 표 · 차트 · 폼을 요소마다 견준다
//   갱신     v1 을 연 브라우저 (캐시 남음) 에서 폴더만 v2 로 바꾸고 다시 연다
// API 서버 밖으로 나가는 다음 페이지 · redirect · 업로드 · 환경 전환은 `adr356-phase3-live.mjs` 가 같은 묶음으로 본다.
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { networkInterfaces } from "node:os";
import { extname, join, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import {
  exportBundle,
  importProject,
  listen,
  newProject,
  serveBuilder,
  TYPES,
} from "./adr356BuilderExport.mjs";

const option = (name) => process.argv[process.argv.indexOf(name) + 1];
const DIST = resolve(option("--dist"));
const OUT = resolve(option("--out"));
const REPO = resolve(import.meta.dirname, "../../..");
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "sites"), { recursive: true });
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass: !!pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${pass || detail === undefined ? "" : `\n      ${JSON.stringify(detail).slice(0, 1400)}`}`,
  );
};
const lan = Object.values(networkInterfaces())
  .flat()
  .find((item) => item?.family === "IPv4" && !item.internal)?.address;

// ── 시험 API ──
const ROWS = [
  { id: "e1", name: "Pump A", state: "Running", hours: 120 },
  { id: "e2", name: "Pump B", state: "Stopped", hours: 45 },
  { id: "e3", name: "압축기", state: "Running", hours: 300 },
];
const got = [];
const api = await listen((req, res) => {
  got.push({ url: req.url, method: req.method });
  res.writeHead(200, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  });
  res.end(JSON.stringify({ items: ROWS }));
});

// ── 1) Builder 에서 묶음을 만든다 ──
const fixture = (name) =>
  join(
    REPO,
    "apps/publish/src/__tests__/fixtures",
    name === "other-types" ? "adr356" : "adr353",
    `${name}.json`,
  );
/** 표본의 언어를 바꾸고 그 언어의 글자를 넣은 파일. */
function inLanguage(name, lang, text) {
  const file = JSON.parse(readFileSync(fixture(name), "utf8"));
  const project = file.document.entries[file.document.projectId];
  project.site = { ...project.site, lang, title: text };
  let changed = 0;
  for (const entry of Object.values(file.document.entries))
    if (
      entry.kind === "node" &&
      typeof entry.props?.children?.value === "string"
    ) {
      entry.props.children.value = `${text} ${entry.props.children.value}`;
      changed += 1;
    }
  if (!changed) throw new Error(`${name}: 글자를 넣을 노드가 없다`);
  const target = join(OUT, `${name}-${lang}.json`);
  writeFileSync(target, JSON.stringify(file));
  return target;
}
const builder = await serveBuilder(DIST);
const BASE = `http://localhost:${builder.port}/composition`;
const chrome = await chromium.launch({ channel: "chrome" });
const context = await chrome.newContext({
  locale: "en-US",
  viewport: { width: 1920, height: 1200 },
  acceptDownloads: true,
  reducedMotion: "reduce",
});
const page = await context.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));
const site = (name) => join(OUT, "sites", name);
const made = [];
let preview;

/** 그려진 요소 — 페이지 안에서 돈다. 글자 · 자리 · 폼의 값. */
const drawn = () => {
  const out = [];
  for (const item of document.querySelectorAll(
    '[role="row"], [role="columnheader"], svg text, svg path, svg rect, input, button, label',
  )) {
    const box = item.getBoundingClientRect();
    if (!box.width && !box.height) continue;
    if (item.closest('[aria-hidden="true"]') && !item.closest("svg")) continue;
    out.push({
      tag: item.tagName.toLowerCase(),
      text: item.children.length > 40 ? "" : (item.textContent ?? "").trim(),
      value: item.value ?? "",
      box: [box.x, box.y, box.width, box.height],
    });
  }
  return { width: innerWidth, height: innerHeight, items: out };
};

try {
  await newProject(page, BASE, "adr356 phase 5");
  for (const [name, file] of [
    ...["simple", "form", "interactive", "full-palette", "other-types"].map(
      (name) => [name, fixture(name)],
    ),
    ["full-palette-ja", inLanguage("full-palette", "ja", "直す漢字とカナ")],
    ["simple-zh", inLanguage("simple", "zh", "设备检修记录")],
  ]) {
    await importProject(page, file);
    await exportBundle(page, site(name));
    made.push(name);
  }
  check("표본 일곱을 가져와 메뉴로 내보냈다", made.length === 7, made);

  // 시험 API 로 채우는 문서
  await newProject(page, BASE, "adr356 phase 5 data");
  await page.evaluate((baseUrl) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const graph = () => ws.runtime.graph;
    const field = (key, type) => ({ id: `f-${key}`, key, type });
    ws.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:equipment",
            name: "Equipment",
            keyField: "f-id",
            schema: [
              field("id", "string"),
              field("name", "string"),
              field("state", "string"),
              field("hours", "number"),
            ],
            mockData: [],
            useMockData: false,
          },
          {
            kind: "apiServer",
            id: "data:apiServer:main",
            name: "Main",
            key: "main",
            baseUrl,
            credentials: "same-origin",
          },
          {
            kind: "endpoint",
            id: "data:endpoint:equipment",
            name: "equipment",
            method: "GET",
            serverId: "data:apiServer:main",
            path: "/equipment",
            headers: [],
            queryParams: [],
            bodyType: "none",
            responseMapping: { dataPath: "items" },
            targetCollectionId: "data:collection:equipment",
            executionMode: "client",
          },
        ],
      }),
    );
    const home = graph().getEntry(
      graph().getEntry(graph().projectId).pageIds[0],
    );
    const place = (type) => {
      const plan = h.palette.catalogPaletteInsertPlan(
        {
          graph: graph(),
          records: ws.root.domInputs,
          selection: () => [],
          itemOfRecord: (i) => ws.itemOfRecord(i),
          pageContent: () => ({ kind: "node", id: home.children[0] }),
          newId: ws.newId,
        },
        type,
      );
      ws.execute(plan.command);
      return plan.id;
    };
    const bind = (id) =>
      ws.execute(
        h.binding.catalogBindingCommand(
          [{ kind: "node", id }],
          h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "equipment",
            name: "Equipment",
          }),
          ws.newId,
        ),
      );
    bind(place("Table"));
    const chart = place("Chart");
    bind(chart);
    ws.execute(
      h.commands.setFields({
        targets: [{ kind: "node", id: chart }],
        props: {
          dimension: { kind: "set", value: "name" },
          metric: { kind: "set", value: "hours" },
        },
      }),
    );
    place("Form");
    place("Gantt");
  }, `http://localhost:${api.port}/api`);
  await page.waitForTimeout(800);
  await exportBundle(page, site("data"));
  made.push("data");

  // Preview — Compare Mode 의 iframe
  await page.locator('.header [aria-label*="Compare mode"]').first().click();
  const frame = await (
    await page.locator("iframe").first().elementHandle()
  ).contentFrame();
  await frame.getByText("Pump A").first().waitFor();
  await page.waitForTimeout(1500);
  preview = await frame.evaluate(drawn);
  await page.screenshot({ path: join(OUT, "preview.png") });
  await page.locator('.header [aria-label*="mode"]').first().click();

  // 갱신할 판
  await page.evaluate(() => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const project = ws.runtime.graph.getEntry(ws.runtime.graph.projectId);
    ws.execute(() => ({
      label: "title",
      ops: [
        { kind: "put", entry: { ...project, site: { title: "Version two" } } },
      ],
    }));
  });
  await exportBundle(page, site("data-v2"));
  check("Builder 의 page error 0", errors.length === 0, errors);
} catch (error) {
  check(
    "Builder 에서 묶음을 끝까지 만들었다",
    false,
    String(error).slice(0, 900),
  );
  await page.screenshot({ path: join(OUT, "failure.png") });
}
await context.close();
await chrome.close();
builder.close();

// ── 2) 인터넷을 끊고 연다 ──
const received = [];
const host = await listen((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  let file = pathname.startsWith("/a/b/")
    ? join(OUT, "sites", decodeURIComponent(pathname.slice(5)))
    : "";
  if (file && pathname.endsWith("/")) file = join(file, "index.html");
  const found = !!file && existsSync(file) && statSync(file).isFile();
  received.push({ path: pathname, status: found ? 200 : 404 });
  // 설치 안내 (README.txt 4) 의 헤더. project/manifest.json 과 config.json 은 일부러 오래 두라고 한다 —
  // 서버가 그래도 런타임은 새로 읽어야 한다.
  const kept = /\/(assets|parts)\/|(manifest|config)\.json$/.test(pathname);
  res.writeHead(found ? 200 : 404, {
    "content-type": found
      ? (TYPES[extname(file)] ?? "application/octet-stream")
      : "text/plain",
    "cache-control": kept ? "max-age=31536000" : "no-cache",
  });
  res.end(found ? readFileSync(file) : "");
});
const allowed = new Set(["localhost", lan].filter(Boolean));
const browsers = {
  chromium: await chromium.launch({
    channel: "chrome",
    args: [
      `--host-resolver-rules=MAP * ~NOTFOUND, ${[...allowed].map((name) => `EXCLUDE ${name}`).join(", ")}`,
    ],
  }),
  webkit: await webkit.launch(),
};
const own = (url) =>
  !/^(https?|wss?):/.test(url) ||
  [host.port, api.port].some((port) =>
    [...allowed].some((name) => new URL(url).host === `${name}:${port}`),
  );

for (const [engine, browser] of Object.entries(browsers)) {
  const probe = await (await browser.newContext()).newPage();
  if (engine === "chromium") {
    const reached = await probe.goto("https://example.com/").then(
      () => true,
      () => false,
    );
    check("chromium: 인터넷이 끊겨 있다 (이름을 풀지 못한다)", !reached);
  }
  await probe.context().close();

  const open = async (name, { base = "localhost", query = "", act } = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "en-US",
    });
    const outside = [];
    ctx.on("request", (request) => {
      if (!own(request.url())) outside.push(request.url());
    });
    if (engine === "webkit")
      await ctx.route(
        (url) => !own(String(url)),
        (route) => route.abort("internetdisconnected"),
      );
    const tab = await ctx.newPage();
    tab.setDefaultTimeout(20_000);
    const failed = [];
    tab.on("pageerror", (error) => failed.push(String(error).slice(0, 200)));
    received.length = 0;
    await tab.goto(`http://${base}:${host.port}/a/b/${name}/${query}`);
    await tab.waitForSelector("[data-catalog-id], .publish-error", {
      state: "attached",
    });
    await tab.waitForTimeout(1200);
    const state = await tab.evaluate(() => ({
      nodes: document.querySelectorAll("[data-catalog-id]").length,
      error: document.querySelector(".publish-error")?.textContent,
      lang: document.documentElement.lang,
    }));
    const acted = act ? await act(tab, ctx) : undefined;
    await ctx.close();
    return {
      ...state,
      failed,
      outside,
      missing: received.filter(({ status }) => status !== 200),
      acted,
    };
  };
  const clean = (result) =>
    result.nodes > 0 &&
    !result.error &&
    result.failed.length === 0 &&
    result.outside.length === 0 &&
    result.missing.length === 0;

  for (const name of made) {
    const result = await open(name, {
      query: "?project=https://outside.example/manifest.json",
    });
    check(
      `${engine} ${name}: 열린다 — 나가려 한 요청 0 · 404 0 · page error 0`,
      clean(result) &&
        (!/-(ja|zh)$/.test(name) || result.lang === name.slice(-2)),
      result,
    );
  }
  if (lan)
    for (const name of ["full-palette", "data"].filter((item) =>
      made.includes(item),
    )) {
      const result = await open(name, {
        base: lan,
        act:
          name === "data"
            ? async (tab) => {
                // Gantt 의 「Add task」 — 새 행의 id 를 HTTPS 전용 기능 없이 만든다
                await tab
                  .getByRole("button", { name: "Add task" })
                  .first()
                  .click();
                const dialog = tab.getByRole("dialog").last();
                const field = dialog.getByRole("textbox", { name: /Task/ });
                await field.fill("Added over HTTP");
                await field.press("Enter");
                await dialog.waitFor({ state: "hidden" });
                await tab.getByText("Added over HTTP").first().waitFor();
                return tab.evaluate(() => ({
                  secure: isSecureContext,
                  native: typeof crypto.randomUUID,
                }));
              }
            : undefined,
      });
      check(
        `${engine} ${name}: 일반 HTTP 주소 (LAN) 에서 열린다${name === "data" ? " · 새 행을 만든다" : ""}`,
        clean(result) && (name !== "data" || result.acted.secure === false),
        result,
      );
    }

  // Preview 와 같은 폭으로 열어 요소마다 견준다
  if (preview) {
    const ctx = await browser.newContext({
      viewport: { width: preview.width, height: preview.height },
      reducedMotion: "reduce",
      locale: "en-US",
    });
    const tab = await ctx.newPage();
    await tab.goto(`http://localhost:${host.port}/a/b/data/`);
    await tab.getByText("Pump A").first().waitFor();
    await tab.waitForTimeout(1500);
    const bundle = await tab.evaluate(drawn);
    await tab.screenshot({ path: join(OUT, `bundle-${engine}.png`) });
    // (Preview 는 Chromium 에서 뜬다. 같은 locale 의 날짜를 Chromium 은 「27 Sun」, WebKit 은 「Sun 27」 로 적는다 —
    //  엔진의 `Intl` 이라 순서만 맞춘다.)
    const days = (value) =>
      value.replace(/(\d{1,2}) (Sun|Mon|Tue|Wed|Thu|Fri|Sat)/g, "$2 $1");
    const text = ({ items }) =>
      items.map(({ tag, text, value }) => `${tag}|${days(text)}|${value}`);
    const [a, b] = [text(preview), text(bundle)];
    const different = a
      .map((item, index) => [item, b[index]])
      .filter(([x, y]) => x !== y);
    const shift = Math.max(
      ...preview.items.map((item, index) =>
        Math.max(
          ...item.box.map((value, axis) =>
            Math.abs(value - (bundle.items[index]?.box[axis] ?? Infinity)),
          ),
        ),
      ),
    );
    check(
      `${engine}: Preview 와 묶음의 표 · 차트 · 폼이 같다 (요소 ${a.length} · 자리 차이 최대 ${shift.toFixed(2)} px)`,
      a.length === b.length &&
        a.length > 20 &&
        different.length === 0 &&
        ROWS.every(({ name }) => b.some((item) => item.includes(name))) &&
        shift < 2,
      { preview: a.length, bundle: b.length, different: different.slice(0, 8) },
    );
    await ctx.close();
  }

  // 갱신 납품 — 같은 브라우저의 캐시에 v1 이 남아 있다
  if (existsSync(site("data-v2"))) {
    const live = site("live");
    rmSync(live, { recursive: true, force: true });
    cpSync(site("data"), live, { recursive: true });
    const result = await open("live", {
      act: async (tab) => {
        const first = await tab.title();
        rmSync(live, { recursive: true });
        cpSync(site("data-v2"), live, { recursive: true });
        writeFileSync(
          join(live, "config.json"),
          JSON.stringify({
            formatVersion: 1,
            apiServers: {
              main: { baseUrl: `http://localhost:${api.port}/moved` },
            },
          }),
        );
        got.length = 0;
        // (주소를 다시 여는 것 — 새로고침 단추와 달리 캐시를 그대로 쓴다)
        await tab.goto("about:blank");
        await tab.goto(`http://localhost:${host.port}/a/b/live/`);
        await tab.getByText("Pump A").first().waitFor();
        return {
          first,
          second: await tab.title(),
          api: got.map(({ url }) => url),
        };
      },
    });
    check(
      `${engine}: 폴더를 새 판으로 바꾸면 캐시가 남은 브라우저도 새 문서와 새 설정을 쓴다`,
      result.acted.first !== "Version two" &&
        result.acted.second === "Version two" &&
        result.acted.api.length > 0 &&
        result.acted.api.every((url) => url.startsWith("/moved/")) &&
        result.outside.length === 0,
      result,
    );
  }
  await browser.close();
}
host.close();
api.close();
writeFileSync(join(OUT, "phase5.json"), JSON.stringify(checks, null, 1));
const bad = checks.filter(({ pass }) => !pass).length;
console.log(`\n${checks.length - bad}/${checks.length} PASS — ${OUT}`);
process.exit(bad || !checks.length ? 1 : 0);
