#!/usr/bin/env node
// builtin-fonts-live.mjs — 기본 제공 서체 (Pretendard · Inter) 를 외부 요청이 막힌 상태에서 본다 (ADR-356 G1).
//
//   (기본)  dev 서버의 Builder 에 글자를 놓고 상자 폭을 글자 폭의 바로 아래 · 위로 준다. 줄 수가 Canvas ·
//           Preview · Publish 에서 같은지, 한 family 의 @font-face 가 하나인지, localhost 밖 요청이 0 인지 본다.
//           프로젝트 파일을 <out>/project.json 에 남긴다.
//             node apps/builder/scripts/builtin-fonts-live.mjs --out <dir>
//   --dist  빌드한 Publish (assets · publish 가 든 폴더 — 서체도 그 안에 있다) 를 Chromium 과 WebKit 에서 연다. 여럿이면
//           첫 화면과 서체 도착 시각을 견준다 (빠른 연결 · Fast 4G, 번갈아 5회 중앙값).
//             node apps/builder/scripts/builtin-fonts-live.mjs --out <dir> --dist before=<dir> --dist after=<dir>
//           --project <file> 로 다른 프로젝트 파일을 연다 (표본 글자가 있어야 한다).
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { createGzip } from "node:zlib";
import { chromium, webkit } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const args = (name) =>
  process.argv.flatMap((arg, i) => (arg === name ? [process.argv[i + 1]] : []));
const OUT = resolve(args("--out")[0] ?? "/private/tmp/builtin-fonts-live");
mkdirSync(OUT, { recursive: true });

/** localhost 밖 요청을 끊고 센다 (폐쇄망). */
async function offline(context) {
  const blocked = new Map();
  await context.route(
    (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
    (route) => {
      const { host } = new URL(route.request().url());
      blocked.set(host, (blocked.get(host) ?? 0) + 1);
      return route.abort("internetdisconnected");
    },
  );
  return blocked;
}

/** DOM 의 표본 글자: 줄 수 (첫 줄의 top 이 다른 것의 수) · 폭 · 서체, 그리고 문서의 face. */
const domState = async (frame, texts) => {
  await frame.getByText(REMOVED).first().waitFor();
  return frame.evaluate(async (texts) => {
    await document.fonts.ready;
    const leaves = [...document.querySelectorAll("body *")].filter(
      (el) => el.childElementCount === 0,
    );
    return {
      faces: [...document.fonts].map((face) => ({
        family: face.family.replace(/["']/g, ""),
        weight: face.weight,
        status: face.status,
      })),
      samples: texts.map((text) =>
        leaves
          .filter((el) => el.textContent === text)
          .map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return {
              lines: new Set(
                [...range.getClientRects()].map((r) => Math.round(r.top)),
              ).size,
              width: +el.getBoundingClientRect().width.toFixed(3),
              height: +el.getBoundingClientRect().height.toFixed(3),
              family: getComputedStyle(el).fontFamily,
              lang: el.closest("[lang]")?.getAttribute("lang"),
            };
          }),
      ),
    };
  }, texts);
};
const declaredOnce = (faces) =>
  ["Pretendard", "Inter", "Monoplex KR"].every(
    (name) => faces.filter((face) => face.family === name).length === 1,
  );

const SAMPLES = [
  { text: "부품 입고 검수 완료 확인", weight: 700 },
  { text: "생산 계획과 재고 현황을 한눈에 봅니다", weight: 400 },
  { text: "Purchase order approval 1204", weight: 700 },
  { text: "품질 점검 Quality check 98.5%", weight: 550 },
  { text: "Supplier delivery schedule", weight: 600, family: "Inter" },
];
/** 언어가 다른 글자 · 없어진 서체를 고른 글자 — 요청이 나가지 않고 기본 서체로 그려진다. */
const JAPANESE = "カタカナ ひらがな";
const REMOVED = "없어진 서체를 고른 글자";

async function live() {
  const BASE = (process.env.BUILDER_URL ?? "http://localhost:5173").replace(
    /\/$/,
    "",
  );
  const browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({
    storageState: loadStorageState(
      resolve("apps/builder/scripts/.auth-session.json"),
      new URL(BASE).origin,
    ),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
  });
  const blocked = await offline(context);
  const errors = [];
  context.on("page", (p) =>
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 200))),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(90000);
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const name = page.getByRole("textbox", { name: /project name/i });
  await name.fill("zz-builtin-fonts");
  await name.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForSelector(".app:not(.builder-booting)");
  const placed = await page.evaluate(
    async ({ samples, japanese, removed }) => {
      const { workspace, commands } = window.__COMPOSITION_CATALOG__;
      const library = workspace.runtime.graph.library;
      const definition = (type) =>
        [
          `lib:definition:${type.toLowerCase()}`,
          `lib:definition:type-${type}`,
        ].find((id) => library.definitions.has(id));
      const set = (o) =>
        Object.fromEntries(
          Object.entries(o)
            .filter(([, value]) => value !== undefined)
            .map(([k, value]) => [k, { kind: "set", value }]),
        );
      const entry = (
        id,
        type,
        { props = {}, visual = {}, sizing = {} },
        children = [],
      ) => ({
        kind: "node",
        id: `project:node:${id}`,
        definitionId: definition(type),
        children: children.map((child) => `project:node:${child}`),
        props: set(props),
        visual: set(visual),
        sizing: set(sizing),
        descendantOverrides: [],
      });
      const width = async ({ text, weight, family = "Pretendard" }) => {
        await document.fonts.load(`${weight} 16px "${family}"`, text);
        const span = document.body.appendChild(document.createElement("span"));
        span.textContent = text;
        span.style.cssText = `position:absolute;white-space:nowrap;font:${weight} 16px "${family}";font-feature-settings:"cv02" 1,"cv03" 1,"cv04" 1,"cv11" 1`;
        const value = span.getBoundingClientRect().width;
        span.remove();
        return value;
      };
      const entries = [];
      const rows = [];
      for (const [i, sample] of samples.entries()) {
        const natural = await width(sample);
        for (const px of [Math.floor(natural), Math.ceil(natural)]) {
          const id = `font-${i}-${px}`;
          rows.push({
            id: `project:node:${id}`,
            text: sample.text,
            natural,
            px,
          });
          entries.push(
            entry(id, "Text", {
              props: { children: sample.text },
              visual: { fontWeight: sample.weight, fontFamily: sample.family },
              sizing: { width: px },
            }),
          );
        }
      }
      entries.push(
        entry("font-ja", "frame", { props: { locale: "ja-JP" } }, [
          "font-ja-text",
        ]),
        entry("font-ja-text", "Text", { props: { children: japanese } }),
        entry("font-removed", "Text", {
          props: { children: removed },
          visual: { fontFamily: "adobe-clean-spectrum-vf" },
        }),
      );
      const nested = new Set(entries.flatMap((e) => e.children));
      workspace.execute(
        commands.insertNodes({
          parent: { kind: "node", id: "project:node:home-body" },
          entries,
          rootIds: entries.map((e) => e.id).filter((id) => !nested.has(id)),
          newId: workspace.newId,
        }),
      );
      workspace.session.clearSelection();
      return rows;
    },
    { samples: SAMPLES, japanese: JAPANESE, removed: REMOVED },
  );
  await page.waitForTimeout(2500);
  const canvas = await page.evaluate((rows) => {
    const { canvas, workspace } = window.__COMPOSITION_CATALOG__;
    return rows.map(({ id }) => {
      const record = [...workspace.root.canvasInputs.values()].find(
        (r) => r.sourceId === id || r.id === id,
      );
      const box = canvas.boundsOf(record.id);
      return { width: box.width, height: box.height, lines: box.height / 24 };
    });
  }, placed);
  await page.screenshot({ path: join(OUT, "builder-canvas.png") });

  await page.locator('.header [aria-label*="Compare mode"]').first().click();
  await page.locator("iframe#previewFrame").waitFor();
  await page.waitForFunction(() =>
    [...document.querySelectorAll("iframe")].some(
      (f) => f.id === "previewFrame",
    ),
  );
  const texts = [...SAMPLES.map((s) => s.text), JAPANESE, REMOVED];
  const preview = await domState(page.frame({ url: /preview\.html/ }), texts);
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^Preview$/ })
    .first()
    .click();
  const pub = await opened;
  await pub.waitForURL(/\/publish\//, { waitUntil: "commit" });
  const publish = await domState(pub, texts);
  // (같은 안내는 5 분에 한 번만 뜬다 — 없어진 서체의 안내는 이 첫 게시에서 본다)
  const toasts = () => page.locator("[class*=toast]").allTextContents();
  const firstNotices = await toasts();
  await pub.screenshot({ path: join(OUT, "publish.png") });
  writeFileSync(
    join(OUT, "project.json"),
    await pub.evaluate(async () =>
      (await fetch(new URLSearchParams(location.search).get("project"))).text(),
    ),
  );
  // 글꼴 목록 — 다른 서버의 서체를 고를 수 없다
  await page.bringToFront();
  await page.evaluate(
    (id) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([id]),
    await page.evaluate(
      (id) =>
        [
          ...window.__COMPOSITION_CATALOG__.workspace.root.canvasInputs.values(),
        ].find((r) => r.sourceId === id || r.id === id).id,
      placed[5].id,
    ),
  );
  await page.waitForTimeout(800);
  await page
    .locator(
      '.panel-toggle-rail button[aria-pressed="false"][aria-label="Design" i]',
    )
    .click();
  await page.waitForTimeout(800);
  await page
    .getByRole("tab", { name: /typography|text/i })
    .first()
    .click();
  await page.waitForTimeout(500);
  const family = page.getByRole("button", { name: /^Font family/ }).first();
  let options = null;
  let picked = null;
  if (await family.isVisible().catch(() => false)) {
    await family.click();
    options = await page.getByRole("option").allTextContents();
    await page.screenshot({ path: join(OUT, "font-options.png") });
    // 고르면 그 글자의 글꼴이 된다
    await page.getByRole("option", { name: "Monospace" }).click();
    await page.waitForTimeout(1500);
    picked = await page.evaluate((id) => {
      const { canvas, workspace } = window.__COMPOSITION_CATALOG__;
      const record = [...workspace.root.canvasInputs.values()].find(
        (r) => r.sourceId === id || r.id === id,
      );
      return {
        family: record.visual.fontFamily,
        height: canvas.boundsOf(record.id).height,
      };
    }, placed[5].id);
  }

  // 사이트 ja-JP + frame zh-CN — 떠 있는 Preview 가 따라 그려지고 요청이 나가지 않는다
  await page.evaluate(() => {
    const { workspace, commands } = window.__COMPOSITION_CATALOG__;
    workspace.execute(commands.setSiteSettings({ patch: { lang: "ja-JP" } }));
    workspace.execute(
      commands.setFields({
        targets: [{ kind: "node", id: "project:node:font-ja" }],
        props: { locale: { kind: "set", value: "zh-CN" } },
      }),
    );
  });
  await page.waitForTimeout(1500);
  const localized = await domState(page.frame({ url: /preview\.html/ }), [
    JAPANESE,
    REMOVED,
  ]);
  await page.screenshot({ path: join(OUT, "locale-compare.png") });

  const outsideBefore = [...blocked];
  // 올린 서체 (바이트가 있다) 와 외부 주소의 서체 — 게시 화면에는 앞의 것만 실린다 (ADR-356 결정 4)
  const inter = `data:font/woff2;base64,${readFileSync(resolve("apps/builder/public/fonts/InterVariable.woff2")).toString("base64")}`;
  await page.evaluate(
    ({ inter, ids }) => {
      const face = (family, url, type) => ({
        id: family,
        family,
        format: "woff2",
        source: { type, url },
        createdAt: "",
        updatedAt: "",
      });
      localStorage.setItem(
        "composition.font-registry",
        JSON.stringify({
          version: 2,
          faces: [
            face("Brand Sans", inter, "data-url-temp"),
            face(
              "Old CDN",
              "https://fonts.example.com/a.woff2",
              "project-asset",
            ),
            face(
              "Other Project",
              "https://fonts.example.com/b.woff2",
              "remote-url",
            ),
          ],
        }),
      );
      const { workspace, commands } = window.__COMPOSITION_CATALOG__;
      for (const [id, family] of [
        [ids[0], "Brand Sans"],
        [ids[1], "Old CDN"],
      ])
        workspace.execute(
          commands.setFields({
            targets: [{ kind: "node", id }],
            visual: { fontFamily: { kind: "set", value: family } },
          }),
        );
    },
    { inter, ids: [placed[8].id, placed[9].id] },
  );
  await page.waitForTimeout(1000);
  const reopened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^Preview$/ })
    .first()
    .click();
  const second = await reopened;
  const secondOutside = [];
  second.on("request", (request) => {
    if (/^https?:/.test(request.url()) && !/localhost/.test(request.url()))
      secondOutside.push(request.url());
  });
  await second.waitForURL(/\/publish\//, { waitUntil: "commit" });
  const registered = await domState(second, texts);
  await page.bringToFront();
  const notices = [...new Set([...firstNotices, ...(await toasts())])];
  await page.screenshot({ path: join(OUT, "publish-notices.png") });

  const rows = placed.map((row, i) => {
    const at = Math.floor(i / 2);
    return {
      text: row.text,
      natural: +row.natural.toFixed(4),
      px: row.px,
      canvas: canvas[i].lines,
      preview: preview.samples[at][i % 2]?.lines,
      publish: publish.samples[at][i % 2]?.lines,
    };
  });
  const last = (state, k) => state.samples[texts.length - k][0];
  const checks = {
    "localhost 밖 요청 0": outsideBefore.length === 0,
    "경계 폭의 줄 수: Canvas = Preview = Publish": rows.every(
      (r) => r.canvas === r.preview && r.preview === r.publish,
    ),
    "경계 폭이 실제로 줄을 가른다 (아래 2 줄 · 위 1 줄)": rows.every(
      (r, i) => r.canvas === (i % 2 ? 1 : 2),
    ),
    "Preview · Publish: 한 family 의 선언이 하나다":
      declaredOnce(preview.faces) && declaredOnce(publish.faces),
    "일본어 글자: lang 은 그대로고 서체는 문서 기본이다": [
      preview,
      publish,
    ].every(
      (state) =>
        last(state, 2).lang === "ja-JP" &&
        last(state, 2).family.startsWith("Pretendard"),
    ),
    "없어진 서체를 고른 글자가 그려진다": [preview, publish].every((state) =>
      last(state, 1).family.includes("Pretendard"),
    ),
    "글꼴 목록에 Adobe Clean 이 없다":
      !!options && options.length > 0 && !options.join().includes("Adobe"),
    "올린 서체는 게시 화면에 실리고 외부 주소의 서체는 선언도 요청도 없다":
      secondOutside.length === 0 &&
      registered.faces.some(
        (f) => f.family === "Brand Sans" && f.status === "loaded",
      ) &&
      !registered.faces.some((f) => /Old CDN|Other Project/.test(f.family)),
    "작성자에게 알린다: 외부 주소의 서체 · 없어진 서체":
      notices.some((n) => n.includes("Old CDN") && !n.includes("Other P")) &&
      notices.some((n) => n.includes("no longer offered")),
    // (한 줄이던 1204 글자가 고정폭으로 넓어져 두 줄이 된다)
    "Design 패널에서 고른 Monospace 가 그 글자의 글꼴이 된다":
      picked?.family === "monospace" && picked.height > canvas[5].height,
    "사이트 ja-JP + frame zh-CN: Preview 가 그려지고 서체는 문서 기본이다":
      localized.samples[0][0]?.lang === "zh-CN" &&
      localized.samples[1][0]?.lang === "ja-JP" &&
      localized.samples[0][0].family.startsWith("Pretendard"),
    "페이지 오류 0": errors.length === 0,
  };
  await browser.close();
  return {
    rows,
    options,
    picked,
    notices,
    secondOutside,
    localized: localized.samples,
    faces: publish.faces,
    blocked: [...blocked],
    errors,
    checks,
  };
}

const MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".woff2": "font/woff2",
};
/** `/composition/` 아래에 dist 를, `/project.json` 에 프로젝트를 준다. */
function serve(dist) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
    let file =
      path === "/project.json"
        ? resolve(args("--project")[0] ?? join(OUT, "project.json"))
        : join(dist, path.replace(/^\/composition\//, ""));
    if (file.endsWith("/")) file = join(file, "index.html");
    if (path.includes("..") || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    const gzip = [".html", ".js", ".css", ".json"].includes(extname(file));
    response.writeHead(200, {
      "content-type": MIME[extname(file)] ?? "application/octet-stream",
      ...(gzip && { "content-encoding": "gzip" }),
    });
    const body = createReadStream(file);
    (gzip ? body.pipe(createGzip()) : body).pipe(response);
  });
  return new Promise((done) =>
    server.listen(0, "127.0.0.1", () =>
      done({
        url: `http://127.0.0.1:${server.address().port}/composition/publish/?project=/project.json`,
        close: () => server.close(),
      }),
    ),
  );
}

const median = (values) =>
  [...values].sort((a, b) => a - b)[values.length >> 1];
// Chrome DevTools 의 「Fast 4G」
const FAST_4G = {
  offline: false,
  latency: 165,
  downloadThroughput: (9e6 / 8) * 0.9,
  uploadThroughput: (1.5e6 / 8) * 0.9,
};

async function dists(entries) {
  const servers = {};
  for (const [name, dir] of entries) servers[name] = await serve(resolve(dir));
  const texts = [...SAMPLES.map((s) => s.text), JAPANESE, REMOVED];
  const opened = {};
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    for (const [name] of entries) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
      });
      const blocked = await offline(context);
      const fonts = [];
      context.on("response", (r) => {
        if (/\.(woff2?|ttf)$/.test(new URL(r.url()).pathname))
          fonts.push(`${r.status()} ${new URL(r.url()).pathname}`);
      });
      const page = await context.newPage();
      await page.goto(servers[name].url);
      await page.getByText(REMOVED).waitFor();
      await page.waitForTimeout(1000);
      const state = await domState(page, texts);
      await page.screenshot({
        path: join(OUT, `dist-${name}-${engine.name()}.png`),
      });
      opened[`${name} · ${engine.name()}`] = {
        blocked: [...blocked],
        fonts,
        loaded: state.faces.filter((f) => f.status === "loaded"),
        once: declaredOnce(state.faces),
        lines: state.samples
          .slice(0, SAMPLES.length)
          .map((s) => s.map((x) => x.lines)),
      };
      await context.close();
    }
    await browser.close();
  }
  const timing = {};
  const browser = await chromium.launch();
  for (const [link, network] of [
    ["빠른 연결", undefined],
    ["Fast 4G", FAST_4G],
  ])
    for (let run = 0; run < 5; run++)
      for (const [name] of entries) {
        const context = await browser.newContext({
          viewport: { width: 1280, height: 900 },
        });
        await offline(context);
        const page = await context.newPage();
        if (network) {
          const cdp = await context.newCDPSession(page);
          await cdp.send("Network.enable");
          await cdp.send("Network.emulateNetworkConditions", network);
        }
        await page.goto(servers[name].url, { waitUntil: "commit" });
        await page.getByText(REMOVED).waitFor();
        const measured = await page.evaluate(async () => {
          const text = performance.now();
          await document.fonts.ready;
          const fonts = performance
            .getEntriesByType("resource")
            .filter((r) => /\.(woff2?)$/.test(r.name));
          return {
            text,
            fonts: Math.max(...fonts.map((r) => r.responseEnd)),
            bytes: fonts.reduce((sum, r) => sum + r.encodedBodySize, 0),
          };
        });
        const row = (timing[`${link} · ${name}`] ??= { text: [], fonts: [] });
        row.text.push(Math.round(measured.text));
        row.fonts.push(Math.round(measured.fonts));
        row.fontBytes = measured.bytes;
        await context.close();
      }
  await browser.close();
  for (const row of Object.values(timing)) {
    row.textMedian = median(row.text);
    row.fontsMedian = median(row.fonts);
  }
  for (const server of Object.values(servers)) server.close();
  const checks = Object.fromEntries(
    Object.entries(opened)
      .filter(([key]) => !key.startsWith("before"))
      .flatMap(([key, value]) => [
        [`${key}: 외부 요청 0`, value.blocked.length === 0],
        [`${key}: 한 family 의 선언이 하나다`, value.once],
        [
          `${key}: 경계 폭의 줄 수 2 · 1`,
          value.lines.every((l) => l.join() === "2,1"),
        ],
      ]),
  );
  return { opened, timing, checks };
}

const entries = args("--dist").map((arg) => arg.split(/=(.*)/s).slice(0, 2));
const result = entries.length ? await dists(entries) : await live();
result.pass = Object.values(result.checks).every(Boolean);
writeFileSync(
  join(OUT, entries.length ? "dist.json" : "live.json"),
  JSON.stringify(result, null, 2),
);
console.log(JSON.stringify(result, null, 1));
process.exit(result.pass ? 0 : 1);
