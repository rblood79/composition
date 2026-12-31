#!/usr/bin/env node
// adr356-phase4-live.mjs — 빌드한 Builder 의 파일 메뉴에서 납품 묶음을 내보내고 연다 (ADR-356 G4).
//
//   VITE_DEMO_MODE=true VITE_COMPOSITION_HARNESS=1 로 빌드한 폴더를 준다.
//   node apps/builder/scripts/adr356-phase4-live.mjs --dist <dist> --out <dir>
//
// 1) 점검: 손으로 적은 가짜 인증 값은 막고 (값은 보이지 않는다), 비밀 값 참조로 바꾸면 내보내진다.
// 2) zip 과 빈 폴더 (OPFS — 폴더 고르기만 대신한다) 가 같고, 파일마다 shasum 이 기록과 같다. `MOCK-` 은 어느 파일에도 없다.
// 3) 같은 폴더에 다시: config.json 보존 · 고친 파일 · 다른 프로젝트 · 지우기 실패 뒤의 재시도.
// 4) 푼 zip 을 `/` 와 `/a/b/` 에 올려 Chromium · WebKit 으로 연다 — 404 · 외부 요청 0, 자산은 쓰는 화면에서만 받는다.
// 해시는 shasum, 요청은 브라우저와 이 서버의 기록으로 본다 — 제품이 만든 목록은 대조되는 쪽이다.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, resolve } from "node:path";
import { chromium, webkit } from "playwright";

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
  ".png": "image/png",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass: !!pass });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${pass || detail === undefined ? "" : `\n      ${JSON.stringify(detail).slice(0, 1200)}`}`,
  );
};
const listen = async (handler) => {
  const server = createServer(handler);
  await new Promise((done) => server.listen(0, "0.0.0.0", done));
  return { server, port: server.address().port };
};
/** `folder` 를 `prefix` 아래에 — 없는 파일은 404. 받은 요청을 적는다. */
const files =
  (folder, prefix, got = []) =>
  (req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    let file = pathname.startsWith(prefix)
      ? join(folder, decodeURIComponent(pathname.slice(prefix.length)))
      : "";
    if (file && pathname.endsWith("/")) file = join(file, "index.html");
    const found = !!file && existsSync(file) && statSync(file).isFile();
    got.push({
      url: pathname,
      status: found ? 200 : 404,
      headers: req.headers,
    });
    res.writeHead(found ? 200 : 404, {
      "content-type": found
        ? (TYPES[extname(file)] ?? "application/octet-stream")
        : "text/plain",
      "cache-control": "max-age=3600",
    });
    res.end(found ? readFileSync(file) : "");
  };
const walk = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => relative(folder, join(item.parentPath, item.name)))
    .sort();

const api = await listen((req, res) => {
  api.got.push({ url: req.url, headers: req.headers });
  res.writeHead(200, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
  });
  res.end(JSON.stringify({ items: [{ id: "s1", name: "Live Bora" }] }));
});
api.got = [];
// (Builder 의 화면 주소는 파일이 아니다 — 배포와 같이 404.html 이 연다.)
const deployed = files(DIST, "/composition/");
const site = await listen((req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (/^\/composition\/(dashboard|builder)/.test(pathname))
    return void res
      .writeHead(404, { "content-type": "text/html" })
      .end(readFileSync(join(DIST, "404.html")));
  deployed(req, res);
});
const chrome = await chromium.launch({ channel: "chrome" });
const context = await chrome.newContext({
  locale: "en-US",
  viewport: { width: 1600, height: 1000 },
  acceptDownloads: true,
});
const page = await context.newPage();
page.setDefaultTimeout(20_000);
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 300)));

const dialog = page.getByRole("dialog", { name: "Export for delivery" });
const openDialog = async () => {
  await page.locator(".header-menu-button").click();
  const at = (key) => page.locator(`[data-menu-key="${key}"]`).first();
  await at("submenu:file").click();
  await page.waitForTimeout(250);
  await at("action:exportDelivery").click();
  await dialog.waitFor();
  await dialog.getByText("Checking what would not work").waitFor({
    state: "detached",
  });
};
const button = (name) => dialog.getByRole("button", { name, exact: true });
const close = async () => {
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
};
/** endpoint 를 통째로 다시 쓴다. */
const setEndpoint = (own) =>
  page.evaluate(
    ({ own, baseUrl }) => {
      const h = window.__COMPOSITION_CATALOG__;
      h.workspace.execute(
        h.commands.setDataEntries({
          puts: [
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
              id: "data:endpoint:staff",
              name: "staff",
              method: "GET",
              serverId: "data:apiServer:main",
              path: "/staff",
              headers: [],
              queryParams: [],
              bodyType: "none",
              responseMapping: { dataPath: "items" },
              executionMode: "client",
              targetCollectionId: "data:collection:staff",
              ...own,
            },
          ],
        }),
      );
    },
    { own, baseUrl: `http://localhost:${api.port}/api` },
  );
const setTitle = (title) =>
  page.evaluate((title) => {
    const ws = window.__COMPOSITION_CATALOG__.workspace;
    const project = ws.runtime.graph.getEntry(ws.runtime.graph.projectId);
    ws.execute(() => ({
      label: "title",
      ops: [
        {
          kind: "put",
          entry: { ...project, site: { ...project.site, title } },
        },
      ],
    }));
  }, title);

try {
  await page.goto(`http://localhost:${site.port}/composition/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("Delivery test");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//);
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace?.runtime,
  );
  await page.waitForSelector(".app:not(.builder-booting)");

  // 문서: 자산 셋 (첫 화면 · 둘째 화면 · favicon), 올린 서체, 외부 주소의 서체, API 로 채우는 목록
  const made = await page.evaluate(
    async ({ font, outsideFont }) => {
      const store = async (bytes, mime, ext) => {
        const hash = [
          ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        ]
          .map((item) => item.toString(16).padStart(2, "0"))
          .join("");
        const db = await new Promise((done, fail) => {
          const open = indexedDB.open("composition");
          open.onsuccess = () => done(open.result);
          open.onerror = () => fail(open.error);
        });
        await new Promise((done, fail) => {
          const tx = db.transaction("assets", "readwrite");
          tx.objectStore("assets").put({
            hash,
            mime,
            ext,
            bytes: bytes.byteLength,
            name: "C-Users-author-secret-name.png",
            data: bytes,
            createdAt: Date.now(),
          });
          tx.oncomplete = done;
          tx.onerror = () => fail(tx.error);
        });
        db.close();
        return hash;
      };
      const svg = (color) =>
        new TextEncoder().encode(
          `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="80" height="60" fill="${color}"/></svg>`,
        ).buffer;
      const first = await store(svg("red"), "image/svg+xml", "svg");
      const second = await store(svg("blue"), "image/svg+xml", "svg");
      const icon = await store(svg("green"), "image/svg+xml", "svg");
      const own = await store(
        await (await fetch(font)).arrayBuffer(),
        "font/woff2",
        "woff2",
      );
      const face = (id, family, url) => ({
        id,
        family,
        format: "woff2",
        weight: "400",
        source: {
          type: "project-asset",
          url,
          originalFileName: "author-secret-name.woff2",
        },
        createdAt: "",
        updatedAt: "",
      });
      localStorage.setItem(
        "composition.font-registry",
        JSON.stringify({
          version: 2,
          faces: [
            face("own", "Own Live", `asset:sha256-${own}`),
            face("far", "Far Live", outsideFont),
            face("unused", "Unused Live", `asset:sha256-${"0".repeat(64)}`),
          ],
        }),
      );
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const graph = () => ws.runtime.graph;
      const project = () => graph().getEntry(graph().projectId);
      const home = graph().getEntry(project().pageIds[0]);
      const body = graph().getEntry(home.children[0]);
      const place = (type, parent) => {
        const plan = h.palette.catalogPaletteInsertPlan(
          {
            graph: graph(),
            records: ws.root.domInputs,
            selection: () => [],
            itemOfRecord: (i) => ws.itemOfRecord(i),
            pageContent: () => ({ kind: "node", id: parent }),
            newId: ws.newId,
          },
          type,
        );
        ws.execute(plan.command);
        return plan.id;
      };
      ws.execute(
        h.commands.createPage({
          page: {
            ...home,
            id: "project:page:second",
            name: "Second",
            route: "/second",
            children: ["project:node:second"],
          },
          entries: [{ ...body, id: "project:node:second", children: [] }],
        }),
      );
      const image = (parent, hash, more = {}) => {
        const id = place("Image", parent);
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: {
              src: { kind: "set", value: `asset:sha256-${hash}` },
              alt: { kind: "set", value: "picture" },
            },
            ...more,
          }),
        );
        return id;
      };
      image(body.id, first);
      image("project:node:second", second);
      const text = (value, family) => {
        const id = place("Text", body.id);
        ws.execute(
          h.commands.setFields({
            targets: [{ kind: "node", id }],
            props: { children: { kind: "set", value } },
            visual: { fontFamily: { kind: "set", value: family } },
          }),
        );
        return id;
      };
      const label = text("Own font text", "Own Live");
      text("Far font text", "Far Live");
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
              mockData: [{ "f-id": "x", "f-name": "MOCK-SAMPLE" }],
              useMockData: false,
            },
          ],
        }),
      );
      const list = place("GridList", body.id);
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
      ws.execute(() => ({
        label: "site",
        ops: [
          {
            kind: "put",
            entry: {
              ...project(),
              site: {
                title: `A & B "site"`,
                description: "Live <b>description</b>",
                lang: "ko",
                favicon: { light: `asset:sha256-${icon}` },
              },
            },
          },
        ],
      }));
      return { first, second, icon, own, label };
    },
    {
      font: "/composition/fonts/InterVariable.woff2",
      outsideFont: "https://fonts.outside.example/far.woff2",
    },
  );

  // ── 1) 점검 ──
  await setEndpoint({
    headers: [{ key: "X-Auth-Token", value: "MOCK-HEADER", enabled: true }],
    queryParams: [
      { key: "token", value: "MOCK-QUERY", type: "string", required: true },
    ],
  });
  await openDialog();
  const told = await dialog.innerText();
  check(
    "손으로 적은 X-Auth-Token · token 은 막힌다 — 값은 보이지 않는다",
    /Written credentials/.test(told) &&
      /staff · X-Auth-Token/.test(told) &&
      /staff · token/.test(told) &&
      !told.includes("MOCK-") &&
      (await button("Download ZIP").isDisabled()) &&
      (await button("Write to folder…").isDisabled()),
    told,
  );
  await page.screenshot({ path: join(OUT, "blocked.png") });
  await dialog.getByRole("button", { name: "staff · token" }).click();
  check(
    "항목을 누르면 그 API 의 편집기로 간다",
    await page
      .locator(".datatable-api-editor .datatable-api-url")
      .waitFor({ timeout: 8000 })
      .then(
        () => true,
        () => false,
      ),
  );
  await setEndpoint({
    headers: [
      { key: "X-Auth-Token", value: "{{secret.HEADER}}", enabled: true },
    ],
    queryParams: [
      {
        key: "token",
        value: "{{secret.QUERY}}",
        type: "string",
        required: true,
      },
    ],
  });
  await openDialog();
  const ready = await dialog.innerText();
  check(
    "비밀 값 참조로 바꾸면 풀리고 알림이 된다 · 외부 주소의 서체와 올린 서체를 알린다",
    !(await button("Download ZIP").isDisabled()) &&
      /APIs that use a secret/.test(ready) &&
      /Far Live/.test(ready) &&
      /Own Live 400/.test(ready) &&
      !/Unused Live/.test(ready),
    ready,
  );
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(OUT, "ready.png") });

  // ── 2) zip ──
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 60_000 }),
    button("Download ZIP").click(),
  ]);
  const zip = join(OUT, "site.zip");
  await download.saveAs(zip);
  await dialog.getByText(/^Exported \d+ files/).waitFor();
  await page.screenshot({ path: join(OUT, "done.png") });
  check(
    "파일 이름은 프로젝트의 이름이다",
    download.suggestedFilename() === "Delivery test.delivery.zip",
    download.suggestedFilename(),
  );
  await close();
  const bundle = join(OUT, "bundle");
  rmSync(bundle, { recursive: true, force: true });
  execFileSync("unzip", ["-q", zip, "-d", bundle]);
  const shasum = (folder, paths) =>
    new Map(
      execFileSync("shasum", ["-a", "256", ...paths], {
        cwd: folder,
        encoding: "utf8",
        maxBuffer: 1e8,
      })
        .trim()
        .split("\n")
        .map((line) => [line.slice(66), line.slice(0, 64)]),
    );
  const paths = walk(bundle);
  const record = JSON.parse(readFileSync(join(bundle, "bundle.json"), "utf8"));
  const sums = shasum(bundle, paths);
  check(
    "기록의 파일이 폴더의 파일과 같고 (자신과 config.json 제외) shasum 이 모두 같다",
    record.files.length === paths.length - 2 &&
      record.files.every(({ path, sha256 }) => sums.get(path) === sha256) &&
      !record.files.some(({ path }) => /^(config|bundle)\.json$/.test(path)) &&
      !record.pending,
    { files: record.files.length, paths: paths.length },
  );
  const text = (folder, needle) =>
    walk(folder).filter((path) =>
      readFileSync(join(folder, path)).includes(needle),
    );
  check(
    "가짜 인증 값 · API 표본 행 · 작성자의 파일 이름이 어느 파일에도 없다",
    text(bundle, "MOCK-").length === 0 &&
      text(bundle, "author-secret-name").length === 0,
    [...text(bundle, "MOCK-"), ...text(bundle, "author-secret-name")],
  );
  const parts = text(join(bundle, "project"), "fonts.outside.example");
  check(
    "외부 주소의 서체는 실리지 않고, 참조는 문서에 남는다",
    parts.length === 0 && text(join(bundle, "project"), "{{secret.").length > 0,
    parts,
  );
  check(
    "라이선스 · 안내 · 환경 설정이 있다",
    [
      "README.txt",
      "config.json",
      "config.example.json",
      "licenses/THIRD-PARTY-NOTICES.txt",
      "licenses/Pretendard-LICENSE.txt",
      `project/assets/${made.first}.svg`,
      `project/assets/${made.own}.woff2`,
    ].every((path) => paths.includes(path)) && !paths.includes("runtime.json"),
    paths.filter((path) => !path.startsWith("assets/")),
  );

  // ── 3) 폴더 (OPFS) ──
  await page.evaluate(() => {
    window.showDirectoryPicker = async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle(
        window.__at ?? "site",
        {
          create: true,
        },
      );
    window.__folder = async () => {
      const root = await window.showDirectoryPicker();
      const out = {};
      const visit = async (dir, at) => {
        for await (const [name, item] of dir.entries())
          if (item.kind === "directory") await visit(item, `${at}${name}/`);
          else {
            const bytes = await (await item.getFile()).arrayBuffer();
            out[at + name] = [
              ...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
            ]
              .map((byte) => byte.toString(16).padStart(2, "0"))
              .join("");
          }
      };
      await visit(root, "");
      return out;
    };
    window.__put = async (path, value) => {
      let dir = await window.showDirectoryPicker();
      const names = path.split("/");
      for (const name of names.slice(0, -1))
        dir = await dir.getDirectoryHandle(name, { create: true });
      const file = await (
        await dir.getFileHandle(names.at(-1), { create: true })
      ).createWritable();
      await file.write(value);
      await file.close();
    };
    window.__text = async (path) => {
      let dir = await window.showDirectoryPicker();
      const names = path.split("/");
      for (const name of names.slice(0, -1))
        dir = await dir.getDirectoryHandle(name);
      return (await (await dir.getFileHandle(names.at(-1))).getFile()).text();
    };
  });
  const folder = () => page.evaluate(() => window.__folder());
  const read = (path) => page.evaluate((path) => window.__text(path), path);
  const put = (path, value) =>
    page.evaluate(([path, value]) => window.__put(path, value), [path, value]);
  const toFolder = async () => {
    await openDialog();
    await button("Write to folder…").click();
    await dialog
      .getByText(/^(Exported \d+ files|Not exported)/)
      .waitFor({ timeout: 60_000 });
    const said = await dialog.innerText();
    await close();
    return said;
  };
  const same = (a, b, skip = []) => {
    const of = (item) =>
      JSON.stringify(
        Object.entries(item)
          .filter(([path]) => !skip.includes(path))
          .sort(([x], [y]) => (x < y ? -1 : 1)),
      );
    return of(a) === of(b);
  };
  /** 폴더가 기록과 같다 — 기록에 없는 파일은 `more` 뿐이다. */
  const whole = async (more = []) => {
    const now = await folder();
    const own = JSON.parse(await read("bundle.json"));
    const listed = Object.fromEntries(
      own.files.map(({ path, sha256 }) => [path, sha256]),
    );
    return (
      !own.pending &&
      !own.pendingConfig &&
      same(now, listed, ["bundle.json", "config.json", ...more])
    );
  };

  await toFolder();
  const fresh = await folder();
  check(
    "빈 폴더에 쓴 것이 zip 과 같다 (bundle.json 은 내보낸 시각만 다르다)",
    same(fresh, Object.fromEntries(sums), ["bundle.json"]) &&
      JSON.stringify({
        ...JSON.parse(await read("bundle.json")),
        exportedAt: "",
      }) === JSON.stringify({ ...record, exportedAt: "" }),
    { fresh: Object.keys(fresh).length, zip: sums.size },
  );

  const custom = `{"formatVersion":1,"apiServers":{"main":{"baseUrl":"/erp"}}}`;
  for (const [name, config] of [
    ["빈 파일", ""],
    ["주소 오류", custom.replace("/erp", "prod.example/api")],
  ]) {
    await put("config.json", config);
    const before = await folder();
    const response = await toFolder();
    check(
      `갱신: 고객의 config.json 이 잘못되면 쓰기 전에 멈춘다 (${name})`,
      /Not exported/.test(response) &&
        /config\.json is empty or invalid/.test(response) &&
        same(before, await folder()),
      response,
    );
  }
  await put("config.json", custom);
  await put("their-notes.txt", "keep");
  await setTitle("Second version");
  await toFolder();
  const second = await folder();
  check(
    "갱신: 고친 config.json 과 고객의 파일은 그대로, 나머지는 새 기록과 같다 — 이전 판의 파일은 없다",
    (await read("config.json")) === custom &&
      (await read("their-notes.txt")) === "keep" &&
      (await whole(["their-notes.txt"])) &&
      (await read("index.html")).includes("<title>Second version</title>") &&
      Object.keys(fresh).some((path) => !(path in second)),
  );

  await put("licenses/Inter-LICENSE.txt", "edited by the customer");
  const edited = await folder();
  await setTitle("Third version");
  const refused = await toFolder();
  check(
    "고객이 고친 파일이 있으면 쓰기 전에 멈추고 목록을 보인다 — 폴더가 그대로다",
    /Nothing was written/.test(refused) &&
      refused.includes("licenses/Inter-LICENSE.txt") &&
      same(await folder(), edited),
    refused,
  );
  await put(
    "licenses/Inter-LICENSE.txt",
    readFileSync(join(bundle, "licenses/Inter-LICENSE.txt"), "utf8"),
  );

  const mine = await read("bundle.json");
  await put("bundle.json", mine.replace(record.project.id, "project:other"));
  const others = await folder();
  const foreign = await toFolder();
  check(
    "다른 프로젝트의 묶음 폴더는 쓰기 전에 멈춘다",
    /another project/.test(foreign) && same(await folder(), others),
    foreign,
  );
  await put("bundle.json", mine);

  await page.evaluate(() => {
    const { removeEntry } = FileSystemDirectoryHandle.prototype;
    FileSystemDirectoryHandle.prototype.removeEntry = async function () {
      FileSystemDirectoryHandle.prototype.removeEntry = removeEntry;
      throw new DOMException("locked", "NoModificationAllowedError");
    };
  });
  const stopped = await toFolder();
  const halfway = JSON.parse(await read("bundle.json"));
  check(
    "지우기 실패는 실패다 — 기록에 치우지 못한 파일이 남는다",
    /Writing stopped at/.test(stopped) && halfway.pending?.length > 0,
    { stopped, pending: halfway.pending },
  );
  await setTitle("Fourth version");
  await toFolder();
  check(
    "그 사이 문서를 바꿔 다시 내보내면 성공하고 남는 파일이 없다",
    (await whole(["their-notes.txt"])) &&
      (await read("index.html")).includes("<title>Fourth version</title>"),
  );
  // 새 폴더에 쓰다 멈춘다 — 브라우저는 내용보다 빈 파일을 먼저 만든다
  for (const [at, stop] of [
    ["stop-record", 0],
    ["stop-config", 1],
    ["stop-file", 40],
  ]) {
    await page.evaluate(
      ([at, stop]) => {
        window.__at = at;
        const { write } = FileSystemWritableFileStream.prototype;
        let count = 0;
        FileSystemWritableFileStream.prototype.write = async function (data) {
          if (count++ < stop) return write.call(this, data);
          FileSystemWritableFileStream.prototype.write = write;
          throw new DOMException("full", "QuotaExceededError");
        };
      },
      [at, stop],
    );
    const said = await toFolder();
    const left = Object.values(await folder()).filter((hash) =>
      hash.startsWith("e3b0c44298fc"),
    ).length;
    await toFolder();
    check(
      `쓰다 멈춘 새 폴더 (${at} — 빈 파일 ${left}) 를 다음 내보내기가 끝낸다`,
      /Writing stopped at/.test(said) &&
        left === 1 &&
        (await whole()) &&
        (await read("config.json")).includes('"main"'),
      { said, left },
    );
  }
  check("Builder 의 page error 0", errors.length === 0, errors);
} catch (error) {
  check("Builder 를 끝까지 돌았다", false, String(error).slice(0, 900));
  await page.screenshot({ path: join(OUT, "failure.png") });
}
await context.close();

// ── 4) 푼 zip 을 연다 ──
const bundle = join(OUT, "bundle");
if (existsSync(join(bundle, "index.html"))) {
  const manifest = JSON.parse(
    readFileSync(join(bundle, "project/manifest.json"), "utf8"),
  );
  const hashes = manifest.assets.map(({ hash }) => hash);
  for (const [engine, browser] of [
    ["chromium", chrome],
    ["webkit", await webkit.launch()],
  ])
    for (const prefix of ["/", "/a/b/"]) {
      const got = [];
      const host = await listen(files(bundle, prefix, got));
      const ctx = await browser.newContext({ locale: "en-US" });
      const tab = await ctx.newPage();
      tab.setDefaultTimeout(15_000);
      const asked = [];
      const failed = [];
      tab.on("request", (request) => asked.push(request.url()));
      tab.on("pageerror", (error) => failed.push(String(error).slice(0, 200)));
      const named = (text) => `${engine} ${prefix}: ${text}`;
      const origin = `http://localhost:${host.port}`;
      api.got.length = 0;
      try {
        await tab.goto(
          `${origin}${prefix}?project=https://outside.example/manifest.json`,
        );
        await tab.getByText("Live Bora").first().waitFor();
        await tab.waitForTimeout(800);
        const shown = await tab.evaluate(async () => {
          await document.fonts.ready;
          const image = document.querySelector('img[alt="picture"]');
          return {
            title: document.title,
            lang: document.documentElement.lang,
            descriptions: [
              ...document.querySelectorAll('meta[name="description"]'),
            ].map((item) => item.content),
            icons: [...document.querySelectorAll('link[rel="icon"]')].map(
              (item) => item.href,
            ),
            image: image && [image.currentSrc, image.naturalWidth],
            fonts: [...document.fonts]
              .filter(({ family }) => /Live/.test(family))
              .map(({ family, status }) => `${family} ${status}`),
          };
        });
        const project = `${origin}${prefix}project/`;
        const [first, icon] = [
          asked.find(
            (url) => url.includes("/project/assets/") && url.endsWith(".svg"),
          ),
          shown.icons[0],
        ];
        check(
          named("열린다 — 404 0 · 외부 요청 0 · page error 0"),
          got.every(({ status }) => status === 200) &&
            asked.every(
              (url) =>
                /^(data|blob):/.test(url) ||
                url.startsWith(origin) ||
                url.startsWith(`http://localhost:${api.port}/api/`),
            ) &&
            failed.length === 0,
          {
            missing: got.filter(({ status }) => status !== 200),
            asked: asked.filter((url) => !url.startsWith(origin)),
            failed,
          },
        );
        check(
          named("제목 · 언어 · 설명 · favicon 이 한 번씩이다"),
          shown.title === `A & B "site"` &&
            shown.lang === "ko" &&
            shown.descriptions.join() === "Live <b>description</b>" &&
            shown.icons.length === 1 &&
            icon.startsWith(`${project}assets/`),
          shown,
        );
        check(
          named(
            "이미지와 서체를 묶음의 주소로 받는다 · 외부 서체는 선언하지 않는다",
          ),
          !!first &&
            shown.image?.[0].startsWith(`${project}assets/`) &&
            shown.image[1] > 0 &&
            shown.fonts.join() === "Own Live loaded",
          shown,
        );
        const askedAssets = () =>
          hashes.filter((hash) => asked.some((url) => url.includes(hash)));
        const before = askedAssets();
        await tab.evaluate(() => {
          location.hash = "#/second";
        });
        await tab.waitForTimeout(800);
        check(
          named("둘째 화면의 이미지는 그 화면을 열 때 받는다"),
          before.length < hashes.length &&
            askedAssets().length === before.length + 1,
          { before, after: askedAssets() },
        );
        const count = (path) => got.filter(({ url }) => url === path).length;
        check(
          named(
            "문서 part 를 한 번만 받고, manifest 와 config 는 캐시 없이 읽는다",
          ),
          Object.values(manifest.parts).every(
            ({ path }) => count(`${prefix}project/${path}`) === 1,
          ) &&
            ["project/manifest.json", "config.json"].every((path) =>
              got.some(
                ({ url, headers }) =>
                  url === prefix + path &&
                  /no-cache/.test(headers["cache-control"] ?? ""),
              ),
            ),
          got
            .filter(({ url }) => /project|config/.test(url))
            .map(({ url, headers }) => [url, headers["cache-control"]]),
        );
        check(
          named("API 요청에 인증 값도 참조도 없다"),
          api.got.length > 0 &&
            !/MOCK|secret|token/i.test(JSON.stringify(api.got)),
          api.got,
        );
        await tab.screenshot({
          path: join(OUT, `${engine}${prefix.replaceAll("/", "_")}.png`),
        });
      } catch (error) {
        check(named("끝까지 돌았다"), false, {
          error: String(error).slice(0, 400),
          text: await tab
            .evaluate(() => document.body.innerText)
            .catch(() => ""),
        });
      }
      await ctx.close();
      host.server.close();
    }
  await chrome.close();
}
const bad = checks.filter(({ pass }) => !pass);
console.log(`\n${checks.length - bad.length}/${checks.length} PASS`);
process.exit(bad.length || !checks.length ? 1 : 0);
