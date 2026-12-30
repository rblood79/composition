#!/usr/bin/env node
// adr356-publish-button-live.mjs — 빌드한 Builder 의 게시 버튼과 API 요청을 배포 주소 (`/composition/`) 에서 본다 (ADR-356 G0 · G2).
//
//   VITE_DEMO_MODE=true VITE_COMPOSITION_HARNESS=1 vite build --outDir <dist> 와 Publish 빌드를 둔 폴더를 준다.
//   node apps/builder/scripts/adr356-publish-button-live.mjs --dist <dist> --out <dir>
//
// 새 프로젝트에 API 표를 놓고 게시 버튼을 누른다. 게시 탭의 요청 (404 · `/composition/publish/` 밖) 과, 시험 API 가
// 받은 header 를 적는다. 게시한 프로젝트 파일을 <out>/published.json 에 남긴다 (묶음 확인이 쓴다).
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright";

const option = (name) => process.argv[process.argv.indexOf(name) + 1];
const DIST = resolve(option("--dist"));
const OUT = resolve(option("--out"));
mkdirSync(OUT, { recursive: true });
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
const listen = async (handler) => {
  const server = createServer(handler);
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { server, port: server.address().port };
};
// GitHub Pages 처럼: 없는 파일은 404 상태의 404.html (Builder 의 주소는 그것이 받는다)
const site = await listen((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  let file = pathname.startsWith("/composition/")
    ? join(DIST, decodeURIComponent(pathname.slice(13)))
    : "";
  if (file && pathname.endsWith("/")) file = join(file, "index.html");
  const found = !!file && existsSync(file) && statSync(file).isFile();
  if (!found) file = join(DIST, "404.html");
  res.writeHead(found ? 200 : 404, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
  });
  res.end(readFileSync(file));
});
const api = (rows, next) => {
  const got = [];
  return listen((req, res) => {
    const cors = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-headers": "authorization, content-type, x-plain",
      "access-control-allow-methods": "*",
    };
    if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
    got.push({
      url: req.url,
      authorization: req.headers.authorization,
      cookie: req.headers.cookie,
      referer: req.headers.referer,
    });
    res.writeHead(200, { "content-type": "application/json", ...cors });
    res.end(JSON.stringify({ items: rows, next: next?.() ?? null }));
  }).then((server) => ({ ...server, got }));
};
const second = await api([{ id: "s3", name: "Dana" }]);
const first = await api(
  [
    { id: "s1", name: "Bora" },
    { id: "s2", name: "Chan" },
  ],
  () => `http://127.0.0.1:${second.port}/next`,
);

const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name} ${detail === undefined ? "" : JSON.stringify(detail).slice(0, 600)}`,
  );
};
const BASE = `http://localhost:${site.port}/composition`;
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("adr356 publish button");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
  );
  await page.waitForSelector(".app:not(.builder-booting)");
  await page.evaluate((remote) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const graph = () => ws.runtime.graph;
    ws.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:staff",
            name: "Staff",
            keyField: "f-id",
            schema: [
              { id: "f-id", key: "id", type: "string" },
              { id: "f-name", key: "name", type: "string" },
            ],
            mockData: [],
            useMockData: false,
          },
          {
            kind: "apiServer",
            id: "data:apiServer:api",
            name: "api",
            key: "api",
            baseUrl: remote,
            credentials: "same-origin",
          },
          {
            kind: "endpoint",
            id: "data:endpoint:staff",
            name: "staff",
            method: "GET",
            serverId: "data:apiServer:api",
            path: "/staff",
            headers: [
              {
                key: "Authorization",
                value: "Bearer {{secret.STAFF}}",
                enabled: true,
              },
            ],
            queryParams: [],
            bodyType: "none",
            bodyTemplate: "",
            responseMapping: { dataPath: "items", cursorPath: "next" },
            targetCollectionId: "data:collection:staff",
            executionMode: "client",
          },
        ],
      }),
    );
    const home = graph().getEntry(
      graph().getEntry(graph().projectId).pageIds[0],
    );
    const place = (type) =>
      h.palette.catalogPaletteInsertPlan(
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
    const gantt = place("Gantt");
    ws.execute(gantt.command);
    const plan = place("GridList");
    ws.execute(plan.command);
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: plan.id }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "staff",
          name: "Staff",
          fieldMap: { value: "f-id", label: "f-name" },
        }),
        ws.newId,
      ),
    );
  }, `http://127.0.0.1:${first.port}`);
  await page.waitForTimeout(1000);
  first.got.length = 0;
  second.got.length = 0;
  await page.locator('.header [aria-label*="Compare mode"]').first().click();
  await page.waitForTimeout(4000);
  const preview = { first: first.got.splice(0), second: second.got.splice(0) };
  console.log("INFO  Preview 가 낸 API 요청", JSON.stringify(preview));

  const requests = [];
  const errors = [];
  const [publish] = await Promise.all([
    context.waitForEvent("page").then((tab) => {
      tab.on("response", (response) =>
        requests.push([response.status(), response.url()]),
      );
      tab.on("pageerror", (error) => errors.push(String(error)));
      return tab;
    }),
    page
      .getByRole("button", { name: /^Preview$/ })
      .first()
      .click(),
  ]);
  await publish.waitForURL(/\/publish\//);
  await publish.waitForSelector("[data-catalog-id]");
  await publish.getByText("Bora").first().waitFor();
  await publish.waitForTimeout(1500);
  const own = requests.filter(([, url]) =>
    url.startsWith(`http://localhost:${site.port}/`),
  );
  check(
    "게시 버튼이 <base>publish/ 를 blob 프로젝트로 연다",
    new RegExp(`^${BASE}/publish/\\?project=blob`).test(publish.url()),
    publish.url().slice(0, 90),
  );
  check(
    "게시 탭: 404 0 · 오류 0",
    !own.some(
      ([status, url]) => status >= 400 && !url.endsWith("/favicon.ico"),
    ) && !errors.length,
    { bad: own.filter(([status]) => status >= 400), errors },
  );
  const elsewhere = own
    .map(([, url]) => new URL(url).pathname)
    .filter(
      (path) =>
        !path.startsWith("/composition/publish/") && path !== "/favicon.ico",
    );
  check(
    `게시 탭의 파일이 모두 publish/ 폴더의 것이다 (요청 ${own.length})`,
    elsewhere.length === 0,
    { count: elsewhere.length, sample: elsewhere.slice(0, 3) },
  );
  console.log(
    "INFO  게시 화면이 낸 API 요청",
    JSON.stringify({ first: first.got, second: second.got }),
  );
  writeFileSync(
    join(OUT, "published.json"),
    await publish.evaluate(async () =>
      (await fetch(new URLSearchParams(location.search).get("project"))).text(),
    ),
  );
  const file = JSON.parse(readFileSync(join(OUT, "published.json"), "utf8"));
  console.log(
    "INFO  게시한 파일의 key",
    Object.keys(file).join(" "),
    "· 문서에 남은 header",
    JSON.stringify(file.document.entries["data:endpoint:staff"]?.headers),
  );
  await publish.screenshot({ path: join(OUT, "publish.png") });
  // 프로젝트 내보내기 (zip) 에는 게시 버튼이 싣는 아이콘이 없다 (ADR-356 Context 사실 4)
  await page.bringToFront();
  await page
    .getByRole("button", {
      name: /^(Menu|Main menu|Project menu|Builder menu)$/i,
    })
    .first()
    .click();
  await page
    .getByRole("menuitem", { name: /^File$|^Project$/i })
    .first()
    .hover();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("menuitem", { name: "Export", exact: true }).click(),
  ]);
  const manifest = JSON.parse(
    execFileSync("unzip", ["-p", await download.path(), "manifest.json"], {
      encoding: "utf8",
    }),
  );
  console.log(
    "INFO  내보낸 zip 의 part",
    JSON.stringify(Object.keys(manifest.parts ?? manifest)),
  );
} catch (error) {
  check("끝까지 돌았다", false, String(error).slice(0, 500));
  await page.screenshot({ path: join(OUT, "failure.png") });
}
await browser.close();
for (const { server } of [site, first, second]) server.close();
writeFileSync(join(OUT, "button.json"), JSON.stringify(checks, null, 1));
process.exitCode = checks.every((item) => item.pass) ? 0 : 1;
process.exit();
