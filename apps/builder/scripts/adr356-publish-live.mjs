#!/usr/bin/env node
// adr356-publish-live.mjs — 빌드한 게시 런타임 폴더 하나만 정적 서버에 올려 두 브라우저로 연다 (ADR-356 G0 · G2).
//
//   node apps/builder/scripts/adr356-publish-live.mjs --runtime <dist/publish> [--out <dir>] [--no-bundle] [--expect-http-fail]
//
// 서버는 없는 파일에 404 를 낸다 (index.html 로 돌려주지 않는다 — `perfDist.mjs` 는 그렇게 해서 누락을 숨긴다).
// 판정 기준은 이 서버의 수신 기록과 브라우저의 요청 기록이다. 제품이 만든 목록은 대조되는 쪽이다.
//
//   경로     `/` 와 `/a/b/` 에서 표본 문서 다섯 (단순 · 폼 · 규칙 · 전체 팔레트 · 팔레트 밖의 type — 뒤의 둘이 모든 type 을 담는다) 이 열리고 404 · 외부 요청이 0 이다
//   HTTP     `localhost` 가 아닌 HTTP 주소 (이 기기의 LAN 주소) 에서도 열린다
//            `--rows <파일>` 을 주면 (게시한 프로젝트 — `adr356-publish-button-live.mjs` 의 published.json) 거기서 Gantt 의
//            「Add task」 로 새 행을 만든다 (id 생성)
//   목록     `runtime.json` 의 파일을 전부 받아 크기 · sha256 (shasum) 을 대조하고, 폴더의 실제 파일과 견준다
//   묶음     진입 문서에 「묶음」 표시를 넣고 v2 프로젝트를 옆에 둔 폴더 — 외부 주소를 준 `?project=` 를 첫 요청부터
//            따르지 않는다 · 프로젝트가 없으면 사유 화면이고 파일 놓기 화면이 아니다
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces, tmpdir } from "node:os";
import { extname, join, relative, resolve } from "node:path";
import { chromium, webkit } from "playwright";

const flag = (name) => process.argv.includes(name);
const option = (name) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? undefined : process.argv[at + 1];
};
const REPO = resolve(import.meta.dirname, "../../..");
const RUNTIME = resolve(option("--runtime") ?? "apps/builder/dist/publish");
const OUT = resolve(option("--out") ?? mkdtempSync(join(tmpdir(), "adr356-")));
mkdirSync(OUT, { recursive: true });
const SAMPLES = [
  "simple",
  "form",
  "interactive",
  "full-palette",
  "other-types",
];
const sampleFile = (name) =>
  join(
    REPO,
    "apps/publish/src/__tests__/fixtures",
    name === "other-types" ? "adr356" : "adr353",
    `${name}.json`,
  );

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
  ".md": "text/plain",
};

/** `mounts`: 주소 앞부분 → 폴더. 받은 요청을 전부 적는다. */
async function serve(mounts) {
  const log = [];
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const mount = Object.keys(mounts)
      .sort((a, b) => b.length - a.length)
      .find((prefix) => path.startsWith(prefix));
    let file = mount && join(mounts[mount], path.slice(mount.length));
    if (file && path.endsWith("/")) file = join(file, "index.html");
    const found = file && existsSync(file) && statSync(file).isFile();
    log.push({ path, status: found ? 200 : 404 });
    res.writeHead(found ? 200 : 404, {
      "content-type": found
        ? (TYPES[extname(file)] ?? "application/octet-stream")
        : "text/plain",
    });
    res.end(found ? readFileSync(file) : "not found");
  });
  await new Promise((done) => server.listen(0, "0.0.0.0", done));
  return {
    log,
    port: server.address().port,
    close: () => new Promise((done) => server.close(done)),
  };
}

const lan = Object.values(networkInterfaces())
  .flat()
  .find((item) => item && item.family === "IPv4" && !item.internal)?.address;

/** 한 주소를 연다: 그려진 노드 수 · 오류 화면 · 콘솔 오류 · 그 origin 밖의 요청. */
async function open(browser, url, { waitFor = "[data-catalog-id]", act } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
  });
  const own = new URL(url).origin;
  const requests = [];
  const outside = [];
  await context.route("**/*", (route) => {
    const target = route.request().url();
    requests.push(target);
    if (/^https?:/.test(target) && new URL(target).origin !== own) {
      outside.push(target);
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
  page.on("console", (message) => {
    if (/error|warning/.test(message.type()))
      errors.push(message.text().slice(0, 200));
  });
  await page.goto(url);
  const opened = await page
    .waitForSelector(`${waitFor}, .publish-error`, {
      timeout: 20_000,
      state: "attached",
    })
    .then(
      () => true,
      () => false,
    );
  await page.waitForLoadState("networkidle");
  const state = await page.evaluate(() => ({
    secure: isSecureContext,
    nodes: document.querySelectorAll("[data-catalog-id]").length,
    alert: document.querySelector(".publish-error")?.textContent ?? null,
    fileInputs: document.querySelectorAll('input[type="file"][accept*=".zip"]')
      .length,
    dropZone: document.querySelectorAll(".publish-upload").length,
  }));
  const acted = act ? await act(page) : undefined;
  await context.close();
  return { opened, ...state, errors, outside, requests, acted };
}

/** Gantt 의 「Add task」 — 새 행의 key 는 id 생성 함수가 만든다. */
async function addTask(page) {
  await page.getByRole("button", { name: "Add task" }).first().click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByRole("textbox", { name: /Task/ }).fill("Added over HTTP");
  await dialog.getByRole("textbox", { name: /Task/ }).press("Enter");
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("Added over HTTP", { exact: true }).first().waitFor();
  return {
    added: await page.getByText("Added over HTTP", { exact: true }).count(),
    native: await page.evaluate(() => typeof crypto.randomUUID),
  };
}

const checks = [];
const check = (name, pass, detail) => {
  checks.push({ name, pass, detail });
  console.log(
    `${pass ? "PASS" : "FAIL"}  ${name}${pass || detail === undefined ? "" : `\n      ${JSON.stringify(detail).slice(0, 900)}`}`,
  );
};

const projects = join(OUT, "projects");
rmSync(projects, { recursive: true, force: true });
mkdirSync(projects, { recursive: true });
for (const name of SAMPLES)
  cpSync(sampleFile(name), join(projects, `${name}.json`));
const browsers = {
  chromium: await chromium.launch({ channel: "chrome" }),
  webkit: await webkit.launch(),
};

// ── 경로 · HTTP ── (자리마다 서버 하나 — 수신 기록이 섞이지 않고 나란히 돈다)
if (!lan) check("LAN 주소가 있다 (HTTP 확인의 전제)", false);
const places = [
  ["/", "localhost"],
  ["/a/b/", "localhost"],
  ...(lan ? [["/a/b/", lan]] : []),
];
await Promise.all(
  Object.entries(browsers).flatMap(([engine, browser]) =>
    places.map(async ([path, host]) => {
      const insecure = host !== "localhost";
      const site = await serve({ [path]: RUNTIME, "/__projects/": projects });
      const place = insecure ? `HTTP (LAN) ${path}` : path;
      for (const name of SAMPLES) {
        site.log.length = 0;
        const result = await open(
          browser,
          `http://${host}:${site.port}${path}?project=${encodeURIComponent(`/__projects/${name}.json`)}`,
        );
        const missing = site.log.filter(
          (item) => item.status === 404 && item.path !== "/favicon.ico",
        );
        const expectFail = insecure && flag("--expect-http-fail");
        check(
          `${engine} ${place} ${name}: ${expectFail ? "열리지 않는다 (변경 전)" : "열린다 · 404 0 · 외부 0"} (노드 ${result.nodes} · 요청 ${site.log.length})`,
          (insecure ? !result.secure : result.secure) &&
            (expectFail
              ? result.nodes === 0 && /digest/.test(result.alert ?? "")
              : result.opened &&
                !result.alert &&
                result.nodes > 0 &&
                missing.length === 0 &&
                result.outside.length === 0 &&
                result.errors.length === 0),
          { ...result, requests: undefined, missing },
        );
        if (engine === "chromium" && place === "/")
          writeFileSync(
            join(OUT, `requests-${name}.json`),
            JSON.stringify(
              site.log.map((item) => item.path),
              null,
              1,
            ),
          );
      }
      const rows = option("--rows");
      if (insecure && rows) {
        cpSync(resolve(rows), join(projects, "rows.json"));
        const result = await open(
          browser,
          `http://${host}:${site.port}${path}?project=/__projects/rows.json`,
          { act: addTask },
        );
        check(
          `${engine} ${place}: 새 행이 생긴다 (randomUUID ${result.acted?.native})`,
          result.acted?.added === 1 && result.acted.native === "undefined",
          { ...result, requests: undefined },
        );
      }
      await site.close();
    }),
  ),
);

// ── 목록 (runtime.json) ──
const walk = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => relative(dir, join(item.parentPath, item.name)))
    .sort();
const shasum = (file) =>
  execFileSync("shasum", ["-a", "256", file], { encoding: "utf8" }).split(
    " ",
  )[0];
if (existsSync(join(RUNTIME, "runtime.json"))) {
  const manifest = JSON.parse(
    readFileSync(join(RUNTIME, "runtime.json"), "utf8"),
  );
  const listed = manifest.files.map((file) => file.path).sort();
  const actual = walk(RUNTIME).filter((path) => path !== "runtime.json");
  check(
    `runtime.json: 폴더의 파일과 같다 — 누락 0 · 남는 것 0 (${actual.length})`,
    JSON.stringify(listed) === JSON.stringify(actual),
    {
      missing: actual.filter((path) => !listed.includes(path)),
      extra: listed.filter((path) => !actual.includes(path)),
    },
  );
  const wrong = manifest.files.filter(
    (file) =>
      statSync(join(RUNTIME, file.path)).size !== file.bytes ||
      shasum(join(RUNTIME, file.path)) !== file.sha256,
  );
  check("runtime.json: 크기 · sha256 이 shasum 과 같다", !wrong.length, wrong);
} else if (!flag("--no-bundle")) check("runtime.json 이 있다", false);

// ── 묶음 ──
if (!flag("--no-bundle")) {
  const { markBundleEntry, writeBundleConfig, writeBundleProject } =
    await import("./adr356BundleFolder.mjs");
  const bundle = join(OUT, "bundle");
  const empty = join(OUT, "bundle-empty");
  for (const folder of [bundle, empty]) {
    rmSync(folder, { recursive: true, force: true });
    cpSync(RUNTIME, folder, { recursive: true });
    rmSync(join(folder, "runtime.json"));
    markBundleEntry(folder);
    writeBundleConfig(folder);
  }
  const written = await writeBundleProject(bundle, sampleFile("form"));
  check(
    `묶음의 프로젝트는 v2 세대다 (part ${written.parts})`,
    written.parts > 0,
  );
  const site = await serve({ "/a/b/": bundle, "/empty/": empty });
  const outsideProject = "https://outside.example/evil/manifest.json";
  const hosts = [`http://localhost:${site.port}`];
  if (lan) hosts.push(`http://${lan}:${site.port}`);
  for (const [engine, browser] of Object.entries(browsers))
    for (const host of hosts) {
      const where = `${engine} 묶음 ${host.includes("localhost") ? "localhost" : "LAN"}`;
      const plain = await open(browser, `${host}/a/b/`);
      check(
        `${where}: 묶음의 프로젝트가 열린다 (노드 ${plain.nodes})`,
        plain.opened && !plain.alert && plain.outside.length === 0,
        { ...plain, requests: undefined },
      );
      for (const query of [
        outsideProject,
        "/empty/other.json",
        "blob:http://x/1",
      ]) {
        site.log.length = 0;
        const named = await open(
          browser,
          `${host}/a/b/?project=${encodeURIComponent(query)}`,
        );
        const first = named.requests.findIndex((url) =>
          url.endsWith("/a/b/project/manifest.json"),
        );
        check(
          `${where}: ?project=${query.slice(0, 24)}… 를 따르지 않는다`,
          named.opened &&
            named.nodes === plain.nodes &&
            named.outside.length === 0 &&
            !site.log.some((item) => item.path === "/empty/other.json") &&
            first > 0,
          { ...named, requests: named.requests.slice(0, 5) },
        );
      }
      const missing = await open(
        browser,
        `${host}/empty/?project=${encodeURIComponent(outsideProject)}`,
        { waitFor: ".publish-error" },
      );
      check(
        `${where}: 프로젝트가 없으면 사유 화면이다 — 파일 고르기 · 놓기 없음`,
        missing.opened &&
          !!missing.alert &&
          missing.fileInputs === 0 &&
          missing.dropZone === 0 &&
          missing.outside.length === 0,
        { ...missing, requests: missing.requests.slice(0, 5) },
      );
    }
  await site.close();
}

for (const browser of Object.values(browsers)) await browser.close();
writeFileSync(join(OUT, "result.json"), JSON.stringify(checks, null, 1));
const failed = checks.filter((item) => !item.pass).length;
console.log(`\n${checks.length - failed}/${checks.length} PASS — ${OUT}`);
process.exitCode = failed ? 1 : 0;
