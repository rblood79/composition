#!/usr/bin/env node
// adr356-phase3-live.mjs — API 서버와 환경 설정을 실제 Builder 와 거기서 내보낸 묶음에서 본다 (ADR-356 G3 · G5).
//
//   VITE_DEMO_MODE=true VITE_COMPOSITION_HARNESS=1 로 빌드한 폴더를 준다.
//   node apps/builder/scripts/adr356-phase3-live.mjs --dist <dist> --out <dir>
//
// 1) Builder 의 화면에서 주소와 cURL 로 API 를 만든다 — 문서에 가짜 인증 값이 글자로 남지 않고, Send 는 저장소의 값을 보낸다.
// 2) 파일 메뉴로 내보낸 묶음을 Chromium · WebKit 으로 연다 — `config.json` 만 바꿔 서버 · 쿠키가 바뀌고, 범위 밖의 다음
//    페이지 · redirect · 업로드의 `Location` 은 두 번째 서버에 닿지 않는다. 판정은 시험 서버들의 수신 기록이다.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium, webkit } from "playwright";
import { exportBundle } from "./adr356BuilderExport.mjs";
import { writeBundleConfig } from "./adr356BundleFolder.mjs";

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
};
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass: !!pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${pass || detail === undefined ? "" : `\n      ${JSON.stringify(detail).slice(0, 900)}`}`,
  );
};

const listen = async (handler) => {
  const server = createServer(handler);
  await new Promise((done) => server.listen(0, "0.0.0.0", done));
  return { server, port: server.address().port };
};
const bodyOf = async (req) => {
  const parts = [];
  for await (const part of req) parts.push(part);
  return Buffer.concat(parts);
};

/** 시험 API — `prefix` 아래에서 답하고 받은 요청 (preflight 제외) 을 전부 적는다. */
function apiHandler(label, prefix) {
  const state = { got: [], next: null, redirect: null, location: null };
  const handle = async (req, res) => {
    const cors = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers":
        req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "GET, POST, PATCH, HEAD, DELETE, OPTIONS",
      "access-control-expose-headers":
        "Location, Upload-Offset, Upload-Length, Tus-Resumable",
    };
    const body = await bodyOf(req);
    if (req.method === "OPTIONS")
      return void res
        .writeHead(204, { ...cors, "tus-resumable": "1.0.0" })
        .end();
    state.got.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      bytes: body.length,
      body: body.toString("utf8").slice(0, 300),
    });
    const redirect = state.redirect?.[req.method];
    if (redirect)
      return void res
        .writeHead(redirect.status, { ...cors, location: redirect.to })
        .end();
    if (req.url.startsWith(`${prefix}/files`)) {
      const tus = { ...cors, "tus-resumable": "1.0.0" };
      if (req.method === "POST")
        return void res
          .writeHead(201, {
            ...tus,
            location: state.location ?? `${prefix}/files/1`,
          })
          .end();
      if (req.method === "PATCH")
        return void res
          .writeHead(204, { ...tus, "upload-offset": String(body.length) })
          .end();
      return void res.writeHead(204, tus).end();
    }
    // 같은 주소에서 쿠키 설정만 달라지는 경우를 캐시가 살아 있는 브라우저로 본다.
    const cached = req.url === "/cache/staff";
    const rowLabel = cached ? (req.headers.cookie ? "Member" : "Guest") : label;
    res.writeHead(200, {
      "content-type": "application/json",
      ...(cached ? { "cache-control": "private, max-age=3600" } : {}),
      ...cors,
    });
    res.end(
      JSON.stringify({
        items: [
          { id: "s1", name: `${rowLabel} Bora` },
          { id: "s2", name: `${label} Chan` },
        ],
        next: state.next,
      }),
    );
  };
  return { state, handle };
}
const apiServer = async (label, prefix) => {
  const { state, handle } = apiHandler(label, prefix);
  return {
    ...(await listen(handle)),
    state,
    reset(patch = {}) {
      state.got.length = 0;
      Object.assign(
        state,
        { next: null, redirect: null, location: null },
        patch,
      );
    },
  };
};
const one = await apiServer("One", "/api");
const two = await apiServer("Two", "/v2");
const outside = await apiServer("Outside", "");
const at = (server, path) => `http://localhost:${server.port}${path}`;

// ── 1) Builder ──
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
const BASE = `http://localhost:${site.port}/composition`;
const chrome = await chromium.launch({ channel: "chrome" });
const context = await chrome.newContext({
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
const documentText = () =>
  page.evaluate(() =>
    JSON.stringify(
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.exportDocument(),
    ),
  );
const entries = (kind) =>
  page.evaluate((kind) => {
    const { graph } = window.__COMPOSITION_CATALOG__.workspace.runtime;
    return Object.values(graph.exportDocument().entries).filter(
      (entry) => entry.kind === kind,
    );
  }, kind);
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("adr356 phase 3");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
  );
  await page.waitForSelector(".app:not(.builder-booting)");

  // 화면에서: Data → APIs → Add API → 주소 (query 에 가짜 인증 값)
  const panel = page.locator(".datatable-panel");
  if (!(await panel.isVisible().catch(() => false)))
    await page.getByRole("button", { name: /^Data/ }).first().click();
  await panel.getByRole("tab", { name: "APIs" }).click();
  await panel.getByRole("button", { name: "Add API", exact: true }).click();
  const creator = page.locator(".datatable-creator");
  await creator
    .locator('input[aria-label="URL"]')
    .fill(at(one, "/api/staff?token=MOCK-URL&size=2"));
  check(
    "만들기 화면이 추가될 API 서버를 먼저 보인다",
    (await creator.locator("[data-api-server]").textContent())?.includes(
      `http://localhost:${one.port}`,
    ),
  );
  await creator.getByRole("button", { name: "Create API" }).click();
  const editor = page.locator(".datatable-api-editor");
  await editor.waitFor();
  await page.waitForTimeout(1500);
  const [server] = await entries("apiServer");
  const [made] = await entries("endpoint");
  check(
    "주소 하나가 API 서버와 그것을 가리키는 API 가 된다",
    server?.baseUrl === `http://localhost:${one.port}` &&
      made?.serverId === server.id &&
      !("baseUrl" in made),
    { server, made },
  );
  check(
    "주소의 인증 값은 문서에 없고, Send 는 저장소의 값을 보낸다",
    !(await documentText()).includes("MOCK-") &&
      one.state.got.some((item) => item.url.includes("token=MOCK-URL")),
    { got: one.state.got.map((item) => item.url), made },
  );

  // 요청 바에 cURL 을 붙여 넣는다 — 인증 탭이 아는 이름 · -u · 본문
  one.reset();
  const path = editor.locator(".datatable-api-url");
  for (const [curl, secret] of [
    [`-d '"Bearer MOCK-SCALAR"'`, "MOCK-SCALAR"],
    [`-d 'Bearer MOCK-TEXT'`, "MOCK-TEXT"],
    [`-H 'X-Auth-Token: MOCK-HEADER'`, "MOCK-HEADER"],
    [`-u user:MOCK-USER`, "MOCK-USER"],
    [
      `-H 'Authorization: Bearer MOCK-BEARER' -d '{"password":"MOCK-BODY"}'`,
      "MOCK-BEARER",
    ],
  ]) {
    await path.evaluate(
      (input, text) => {
        const data = new DataTransfer();
        data.setData("text/plain", text);
        input.dispatchEvent(
          new ClipboardEvent("paste", {
            clipboardData: data,
            bubbles: true,
            cancelable: true,
          }),
        );
      },
      `curl ${at(one, "/api/staff")} ${curl}`,
    );
    await page.waitForTimeout(700);
    const text = await documentText();
    check(
      `붙여 넣은 cURL (${curl.slice(0, 24)}…) 의 값이 문서에 없다`,
      !text.includes("MOCK-") &&
        !text.includes(btoa("user:MOCK-USER")) &&
        text.includes("{{secret."),
      { secret, endpoint: (await entries("endpoint"))[0] },
    );
  }
  await editor.getByRole("button", { name: /^Send$/ }).click();
  await page.waitForTimeout(800);
  const last = one.state.got.at(-1);
  check(
    "Builder 의 Send 는 비밀 값을 채워 보낸다",
    last?.headers.authorization === "Bearer MOCK-BEARER" &&
      last.body.includes("MOCK-BODY"),
    last,
  );

  // 부호화가 필요한 값 — 저장소를 거쳐도 받은 본문이 붙여 넣은 것과 같다
  const form = "client_secret=MOCK%2Bc%2Fd%3D%26x&grant_type=a";
  await path.evaluate(
    (input, text) => {
      const data = new DataTransfer();
      data.setData("text/plain", text);
      input.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    `curl ${at(one, "/api/staff")} -d '${form}'`,
  );
  await page.waitForTimeout(700);
  one.reset();
  await editor.getByRole("button", { name: /^Send$/ }).click();
  await page.waitForTimeout(800);
  check(
    "form 본문의 비밀 값이 붙여 넣은 그대로 나간다",
    one.state.got.at(-1)?.body === form &&
      !(await documentText()).includes("MOCK"),
    one.state.got.at(-1),
  );

  // 묻는 동안의 Send — 이전 요청이 나가지 않는다
  one.reset();
  await path.fill(at(outside, "/x"));
  await path.press("Enter");
  await page.waitForTimeout(600);
  check(
    "없는 서버를 묻는 동안 Enter 로 보내도 이전 주소로 요청하지 않는다",
    one.state.got.length === 0 && outside.state.got.length === 0,
    { one: one.state.got, outside: outside.state.got },
  );

  // 없는 서버의 주소 — 묻고, 추가한다
  await path.fill(at(two, "/v2/staff"));
  await path.press("Tab");
  const ask = editor.locator('[role="note"]', { hasText: `${two.port}` });
  await ask.waitFor();
  check(
    "없는 서버는 묻기 전에 추가하지 않는다",
    (await entries("apiServer")).length === 1,
  );
  await ask.getByRole("button", { name: "Add", exact: true }).click();
  await page.waitForTimeout(500);
  check("추가하면 서버가 둘이다", (await entries("apiServer")).length === 2);
  await page.screenshot({ path: join(OUT, "editor.png") });
  // 서버 목록 — 쓰는 서버는 지울 수 없다, 주소를 화면에서 고친다
  await panel.getByRole("tab", { name: "APIs" }).click();
  const list = panel.locator('[data-section-id="api-servers"]');
  await list.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(OUT, "servers.png") });
  const rows = list.getByRole("row");
  check(
    "서버 목록: 둘 · 쓰는 서버의 삭제는 꺼져 있다",
    (await rows.count()) === 2 &&
      (await list
        .getByRole("button", { name: /Delete API server/ })
        .evaluateAll((all) => all.filter((item) => item.disabled).length)) ===
        1,
  );

  // 묶음에 실을 문서: 목록 (조회) · 버튼 (제출) · 파일 업로드
  const placed = await page.evaluate(
    (remote) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const graph = () => ws.runtime.graph;
      const project = graph().getEntry(graph().projectId);
      ws.execute(
        h.commands.setDataEntries({
          removeIds: [
            ...(project.endpointIds ?? []),
            ...(project.apiServerIds ?? []),
          ],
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
          ],
        }),
      );
      const endpoint = (id, method, path, extra = {}) => ({
        kind: "endpoint",
        id: `data:endpoint:${id}`,
        name: id,
        method,
        serverId: "data:apiServer:main",
        path,
        headers: [
          {
            key: "Authorization",
            value: "Bearer {{secret.STAFF}}",
            enabled: true,
          },
        ],
        queryParams: [
          {
            key: "api_key",
            value: "{{secret.KEY}}",
            type: "string",
            required: true,
          },
        ],
        bodyType: "none",
        responseMapping: { dataPath: "items", cursorPath: "next" },
        executionMode: "client",
        ...extra,
      });
      ws.execute(
        h.commands.setDataEntries({
          puts: [
            {
              kind: "apiServer",
              id: "data:apiServer:main",
              name: "Main",
              key: "main",
              baseUrl: remote,
              credentials: "same-origin",
            },
            endpoint("staff", "GET", "/staff", {
              targetCollectionId: "data:collection:staff",
            }),
            endpoint("save", "POST", "/save", { bodyType: "json" }),
            endpoint("files", "POST", "/files", {
              headers: [],
              queryParams: [],
              uploadDryRun: false,
            }),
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
      const list = place("GridList");
      ws.execute(
        h.binding.catalogBindingCommand(
          [{ kind: "node", id: list }],
          h.binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "staff",
            name: "Staff",
            fieldMap: { value: "f-id", label: "f-name" },
          }),
          ws.newId,
        ),
      );
      const button = place("Button");
      const upload = place("FileUpload");
      ws.execute(
        h.commands.setFields({
          targets: [{ kind: "node", id: upload }],
          props: { endpoint: { kind: "set", value: "files" } },
        }),
      );
      return { list, button, upload, commands: Object.keys(h.commands) };
    },
    at(one, "/api"),
  );
  // (버튼의 규칙은 문서 항목으로 바로 쓴다.)
  await page.evaluate(({ button }) => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const graph = ws.runtime.graph;
    const project = graph.getEntry(graph.projectId);
    ws.execute(() => ({
      label: "rule",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "interaction",
            id: "project:interaction:save",
            ownerId: button,
            trigger: "onPress",
            actions: [
              {
                opcode: "callEndpoint",
                endpointId: "data:endpoint:save",
                body: "hello",
              },
            ],
          },
        },
        {
          kind: "put",
          entry: {
            ...project,
            interactionIds: [
              ...project.interactionIds,
              "project:interaction:save",
            ],
          },
        },
      ],
    }));
  }, placed);
  await page.waitForTimeout(500);
  // 메뉴로 내보낸다 (ADR-356 Phase 4) — 아래는 그 묶음을 연다
  await exportBundle(page, join(OUT, "bundle"));
  check("Builder 의 page error 0", errors.length === 0, errors);
} catch (error) {
  check("Builder 를 끝까지 돌았다", false, String(error).slice(0, 700));
  await page.screenshot({ path: join(OUT, "failure.png") });
}
await context.close();

// ── 2) 묶음 ──
if (existsSync(join(OUT, "bundle/index.html"))) {
  const bundle = join(OUT, "bundle");
  const own = apiHandler("Own", "/erp");
  const host = await listen((req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    if (pathname.startsWith("/erp/")) return void own.handle(req, res);
    let file = pathname.startsWith("/a/b/")
      ? join(bundle, decodeURIComponent(pathname.slice(5)))
      : "";
    if (file && pathname.endsWith("/")) file = join(file, "index.html");
    const found = !!file && existsSync(file) && statSync(file).isFile();
    res.writeHead(found ? 200 : 404, {
      "content-type": found
        ? (TYPES[extname(file)] ?? "application/octet-stream")
        : "text/plain",
      // (웹서버가 설정 파일을 오래 두라고 해도 다음에 열 때 새로 읽는다.)
      "cache-control": "max-age=3600",
    });
    res.end(found ? readFileSync(file) : "");
  });
  const servers = [one, two, outside];
  const reset = (patch) => {
    for (const server of servers) server.reset();
    own.state.got.length = 0;
    if (patch) one.reset(patch);
  };
  const URL_ = `http://localhost:${host.port}/a/b/`;
  for (const [engine, browser] of [
    ["chromium", chrome],
    ["webkit", await webkit.launch()],
  ]) {
    const ctx = await browser.newContext({ locale: "en-US" });
    // (쿠키는 port 를 가리지 않는다 — 다른 port 의 API 는 같은 site · 다른 origin 이다.)
    await ctx.addCookies([
      { name: "sid", value: "COOKIE", domain: "localhost", path: "/" },
    ]);
    const tab = await ctx.newPage();
    tab.setDefaultTimeout(15_000);
    const open = async (config, patch) => {
      reset(patch);
      if (config === null) rmSync(join(bundle, "config.json"), { force: true });
      else if (typeof config === "string")
        writeFileSync(join(bundle, "config.json"), config);
      else writeBundleConfig(bundle, config);
      await tab.goto("about:blank");
      await tab.goto(URL_);
      await tab.waitForSelector("[data-catalog-id], .publish-error");
      await tab.waitForTimeout(700);
    };
    const name = (text) => `${engine}: ${text}`;
    const warnings = [];
    tab.on("console", (message) => warnings.push(message.text().slice(0, 200)));
    const scrollList = () =>
      tab.evaluate(() => {
        for (const item of document.querySelectorAll('[role="grid"]'))
          item.scrollTop = item.scrollHeight;
      });
    const urls = (server) => server.state.got.map((item) => item.url);

    await open({ main: { baseUrl: at(one, "/api") } });
    check(
      name("설정한 서버의 행이 보인다 · 요청 주소 · 비밀 값 참조 0 · 쿠키 0"),
      (await tab.getByText("One Bora").count()) > 0 &&
        urls(one).every((url) => url === "/api/staff") &&
        urls(one).length > 0 &&
        !JSON.stringify(one.state.got).match(/secret|MOCK|api_key|authoriz/i) &&
        !one.state.got.some((item) => item.headers.cookie),
      one.state.got,
    );

    await open({
      main: { baseUrl: at(two, "/v2/"), credentials: "include" },
    });
    check(
      name("config.json 만 바꾸면 두 번째 서버로 간다 — 첫 서버 0 · 쿠키 동반"),
      (await tab.getByText("Two Bora").count()) > 0 &&
        urls(one).length === 0 &&
        urls(two).every((url) => url === "/v2/staff") &&
        two.state.got.every((item) => item.headers.cookie === "sid=COOKIE"),
      { one: urls(one), two: two.state.got },
    );

    for (const credentials of ["include", "same-origin", "include"]) {
      await open({ main: { baseUrl: at(one, "/cache"), credentials } });
      const member = credentials === "include";
      const row = member ? "Member Bora" : "Guest Bora";
      check(
        name(`같은 주소에서 쿠키 설정 ${credentials} — ${row}를 새로 조회한다`),
        (await tab.getByText(row).count()) > 0 &&
          one.state.got.some(
            (item) =>
              item.url === "/cache/staff" &&
              (item.headers.cookie === "sid=COOKIE") === member,
          ),
        one.state.got,
      );
    }

    await open({ main: { baseUrl: "/erp" } });
    check(
      name("같은 주소의 경로 (/erp) — 묶음과 한 서버"),
      (await tab.getByText("Own Bora").count()) > 0 &&
        own.state.got.every((item) => item.url === "/erp/staff"),
      own.state.got,
    );

    await open(
      { main: { baseUrl: at(one, "/api") } },
      { next: at(outside, "/api/staff?page=2") },
    );
    await scrollList();
    await tab.waitForTimeout(800);
    check(
      name("범위 밖의 다음 페이지 — 두 번째 서버 0"),
      outside.state.got.length === 0,
      { outside: outside.state.got, one: urls(one) },
    );
    const told = warnings.filter((text) => /API 서버 밖/.test(text)).length;

    await open(
      { main: { baseUrl: at(one, "/api") } },
      { next: "/api/staff?page=2" },
    );
    await scrollList();
    await tab.waitForTimeout(800);
    check(
      name(
        "범위 안의 다음 페이지는 따라간다 (밖의 주소는 요청 대신 사유를 냈다)",
      ),
      urls(one).includes("/api/staff?page=2") && told > 0,
      { one: urls(one), told, warnings },
    );

    // 환경을 바꾼 뒤의 두 번째 페이지
    reset();
    two.reset({ next: at(two, "/v2/staff?page=2") });
    writeBundleConfig(bundle, { main: { baseUrl: at(two, "/v2") } });
    await tab.goto("about:blank");
    await tab.goto(URL_);
    await tab.getByText("Two Bora").first().waitFor();
    await scrollList();
    await tab.waitForTimeout(800);
    check(
      name("주소를 바꾼 묶음의 두 번째 페이지도 그 서버로 간다 — 첫 서버 0"),
      urls(two).includes("/v2/staff?page=2") && urls(one).length === 0,
      { one: urls(one), two: urls(two) },
    );

    await open(
      { main: { baseUrl: at(one, "/api") } },
      { redirect: { GET: { status: 302, to: at(outside, "/api/staff") } } },
    );
    check(
      name("조회의 redirect — 목적지 0 · 행 없음"),
      urls(one).length > 0 &&
        outside.state.got.length === 0 &&
        (await tab.getByText("Outside Bora").count()) === 0,
      { outside: outside.state.got, one: urls(one) },
    );

    for (const credentials of ["same-origin", "include"]) {
      await open({ main: { baseUrl: at(one, "/api"), credentials } });
      one.reset();
      await tab.locator("button[data-catalog-id]").first().click();
      await tab.waitForTimeout(500);
      await tab
        .locator('input[type="file"]')
        .first()
        .setInputFiles({
          name: "a.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("abcdef"),
        });
      await tab.waitForTimeout(1500);
      const got = one.state.got;
      const save = got.find((item) => item.url === "/api/save");
      const patch = got.find((item) => item.method === "PATCH");
      check(
        name(`제출 · 업로드 (${credentials}) — 쿠키가 설정대로`),
        save?.method === "POST" &&
          patch?.bytes === 6 &&
          got.every(
            (item) =>
              (item.headers.cookie === "sid=COOKIE") ===
              (credentials === "include"),
          ) &&
          !JSON.stringify(got).match(/secret|api_key/i),
        got.map(({ method, url, bytes, headers }) => [
          method,
          url,
          bytes,
          headers.cookie,
        ]),
      );
    }

    for (const [what, patch] of [
      [
        "만들기의 302",
        { redirect: { POST: { status: 302, to: at(outside, "/files") } } },
      ],
      [
        "조각의 307",
        { redirect: { PATCH: { status: 307, to: at(outside, "/files/1") } } },
      ],
      ["범위 밖 Location", { location: at(outside, "/files/9") }],
    ]) {
      await open({ main: { baseUrl: at(one, "/api") } }, patch);
      await tab
        .locator('input[type="file"]')
        .first()
        .setInputFiles({
          name: `${what}.txt`,
          mimeType: "text/plain",
          buffer: Buffer.from("abcdef"),
        });
      await tab.waitForTimeout(1500);
      check(
        name(`업로드 ${what} — 두 번째 서버의 요청 · 바이트 0, 화면은 실패`),
        one.state.got.some((item) => item.url === "/api/files") &&
          outside.state.got.length === 0 &&
          (await tab
            .locator("[data-code=E_REDIRECTED], [data-code=E_OUTSIDE_SERVER]")
            .count()) > 0,
        {
          outside: outside.state.got,
          one: one.state.got.map((item) => [item.method, item.url]),
          codes: await tab
            .locator("[data-code]")
            .evaluateAll((all) => all.map((item) => item.dataset.code)),
        },
      );
    }

    for (const [what, config, text] of [
      ["파일이 없다", null, "config.json"],
      ["JSON 이 아니다", "<html>", "config.json"],
      ["서버가 빠졌다", { other: { baseUrl: "/" } }, "main"],
      ["주소가 틀렸다", { main: { baseUrl: "//x.test" } }, "main"],
    ]) {
      await open(config);
      const alert = await tab.locator(".publish-error").textContent();
      check(
        name(`설정 ${what} — 사유 화면 · API 요청 0 · 파일 고르기 없음`),
        alert?.includes(text) &&
          servers.every((server) => server.state.got.length === 0) &&
          own.state.got.length === 0 &&
          (await tab.locator('input[type="file"], .publish-upload').count()) ===
            0,
        { alert },
      );
    }
    await tab.screenshot({ path: join(OUT, `${engine}-config-error.png`) });
    await ctx.close();
    await browser.close();
  }
  host.server.close();
}
for (const { server } of [site, one, two, outside]) server.close();
writeFileSync(join(OUT, "phase3.json"), JSON.stringify(checks, null, 1));
const failed = checks.filter((item) => !item.pass).length;
console.log(`\n${checks.length - failed}/${checks.length} PASS — ${OUT}`);
process.exit(failed ? 1 : 0);
