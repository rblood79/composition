#!/usr/bin/env node
// adr352-phase5-live.mjs — ADR-352 Phase 5 live: 실제 Builder 에 드릴다운 treemap · sunburst, 표 · 내려받기를 켠 선 · 선택을 켠
// treemap 을 놓고 (한 설정은 패널에서 켠다) 저장 · 새로고침한 뒤, Publish 에서 누르기 · 키보드 · 메뉴 · 범례 · 표 · 실제 내려받은
// 파일을 확인한다. 파일은 따로 읽어 (SVG = XML, PNG = 픽셀) 화면과 대조한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase5-live.mjs --out <dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase5",
);
mkdirSync(OUT, { recursive: true });
const url = process.env.BUILDER_URL ?? "http://localhost:5173";
const auth =
  process.env.ADR352_AUTH_STATE ??
  resolve("apps/builder/scripts/.auth-session.json");
const errors = [];
const checks = [];
const check = (name, ok, detail) => {
  checks.push({ name, ok: !!ok, detail });
  console.log(
    `${ok ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail ?? "")}`,
  );
};

const TREE = [
  ["Platform", "Compute", "Kubernetes", 62],
  ["Platform", "Compute", "VMs", 46],
  ["Platform", "Database", "Postgres", 21],
  ["Platform", "Cache", "Redis", 7],
  ["Machine Learning", "Training", "GPU", 40],
  ["Machine Learning", "Inference", "Edge", 28],
  ["Web", "Cache", "CDN", 12],
  ["Web", "Compute", "Functions", 6],
].map(([team, service, resource, cost]) => ({ team, service, resource, cost }));
const LINE = Array.from({ length: 24 }, (_, i) => ({
  month: `2026-${String((i % 12) + 1).padStart(2, "0")}-01`,
  plan: i < 12 ? "Pro" : "Team",
  mrr: (i < 12 ? 18000 : 9000) + (i % 12) * 1400,
}));

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on("pageerror", (e) => errors.push(`builder: ${e}`));
  await page.goto(`${url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const nameBox = page.getByRole("textbox", { name: /project name/i });
  await nameBox.waitFor();
  await nameBox.fill("zz-adr352-phase5");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace &&
      window.__COMPOSITION_CATALOG__?.canvas,
  );
  await page.waitForTimeout(1200);
  await page.evaluate(
    ({ TREE, LINE }) => {
      const {
        workspace: ws,
        commands: c,
        palette,
      } = window.__COMPOSITION_CATALOG__;
      const graph = ws.runtime.graph;
      const body = graph.getEntry(graph.getEntry(graph.projectId).pageIds[0])
        .children[0];
      const set = (value) => ({ kind: "set", value });
      const insert = (name, props) => {
        const id = `project:node:p5-${name}`;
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
                  Object.entries(props).map(([key, value]) => [
                    key,
                    set(value),
                  ]),
                ),
                visual: {},
                sizing: { width: set(640), height: set(380) },
                descendantOverrides: [],
              },
            ],
            rootIds: [id],
            newId: ws.newId,
          }),
        );
      };
      const tree = {
        pathFields: ["team", "service", "resource"],
        metric: "cost",
        color: "",
        data: TREE,
        showTooltip: true,
        showValueLabels: true,
        labelKey: "category",
        isAnimationActive: false,
      };
      insert("tree", {
        ...tree,
        chartType: "treemap",
        drillDepth: 2,
        tableView: true,
        exportAs: "both",
      });
      insert("sun", {
        ...tree,
        chartType: "sunburst",
        drillDown: true,
        branchLegend: true,
        legendPosition: "right",
      });
      insert("line", {
        chartType: "line",
        dimension: "month",
        dimensionScale: "time",
        metric: "mrr",
        color: "plan",
        data: LINE,
        showLegend: true,
        legendToggle: true,
        gridFade: true,
        edgeFade: "both",
        showTooltip: true,
        isAnimationActive: false,
        tableView: true,
        exportAs: "both",
        exportScale: 2,
      });
      insert("pick", {
        ...tree,
        chartType: "treemap",
        drillDown: true,
        selectionMode: "single",
      });
      // (테마는 OS 를 따르게 — Publish 에서 어두운 쪽을 켜 본다.)
      ws.execute(
        c.updateTheme({
          id: graph.getEntry(graph.projectId).themeIds[0],
          preset: { darkMode: "system" },
        }),
      );
      ws.selectRecords([ws.root.recordsOfSource("project:node:p5-tree")[0]]);
    },
    { TREE, LINE },
  );
  // 패널에서 켠다 — 칸이 보이고 문서에 적힌다.
  await page
    .getByRole("button", { name: /^Design/ })
    .first()
    .click();
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  for (const id of ["chartLabels", "chartBehavior"])
    await panel
      .locator(`[data-section-id="${id}"] .section-trigger`)
      .first()
      .click();
  const toggle = panel.getByText("Drill Down").first();
  await toggle.waitFor();
  check(
    "드릴다운을 켜기 전에는 단계 칸이 없다",
    (await panel.getByText("Visible Levels").count()) === 0,
  );
  await toggle.click();
  await panel.getByText("Visible Levels").first().waitFor();
  check(
    "패널에 표 · 내려받기 · 배율 · 가지 범례 칸이 있다",
    (
      await Promise.all(
        ["Table Button", "Download Buttons", "PNG Scale", "Branch Legend"].map(
          (name) => panel.getByText(name).count(),
        ),
      )
    ).every((n) => n > 0),
  );
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1500);
  const kept = await page.evaluate(() => {
    const read = (id) =>
      window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(id).props;
    const tree = read("project:node:p5-tree");
    return [
      tree.drillDown?.value,
      tree.drillDepth?.value,
      tree.tableView?.value,
      tree.exportAs?.value,
      read("project:node:p5-line").exportScale?.value,
      read("project:node:p5-sun").branchLegend?.value,
    ];
  });
  check(
    "저장 · 새로고침",
    JSON.stringify(kept) === '[true,2,true,"both",2,true]',
    kept,
  );
  await page.screenshot({ path: join(OUT, "canvas.png") });

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.setDefaultTimeout(10000);
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.waitForFunction(
    () =>
      document.querySelectorAll("[data-chart-targets]").length === 4 &&
      document.querySelectorAll("[data-chart-drill]").length === 3,
  );
  await pub.waitForTimeout(600);
  await pub.screenshot({ path: join(OUT, "publish.png"), fullPage: true });
  const chart = (i) => pub.locator(".react-aria-Chart").nth(i);
  const [tree, sun, line, pick] = [0, 1, 2, 3].map(chart);
  const crumbs = async (own) =>
    (await own.locator(".chart-crumb-link").allTextContents()).join(" › ");
  const until = async (fn, ms = 5000) => {
    const end = Date.now() + ms;
    let last;
    do {
      last = await fn();
      if (last) return last;
      await pub.waitForTimeout(50);
    } while (Date.now() < end);
    return last;
  };
  const pressText = async (own, text) => {
    const el = own.locator("[data-chart-family] text", { hasText: text });
    await own.scrollIntoViewIfNeeded();
    const box = await el.first().boundingBox();
    await pub.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };

  // ── 드릴다운
  await pressText(tree, "Compute");
  check(
    "treemap — 칸을 누르면 그 가지로",
    await until(
      async () => (await crumbs(tree)) === "All › Platform › Compute",
    ),
    await crumbs(tree),
  );
  await tree.screenshot({ path: join(OUT, "tree-in.png") });
  await tree.locator(".chart-crumb-link").nth(1).click();
  check(
    "경로 표시줄로 한 단계 위로",
    await until(async () => (await crumbs(tree)) === "All › Platform"),
    await crumbs(tree),
  );
  const arc = sun.locator("[data-chart-targets]");
  // (누른 경로가 초점을 그림으로 옮기는 한 프레임을 기다린다.)
  check(
    "경로를 누르면 초점이 그림으로 온다",
    await until(() =>
      tree
        .locator("[data-chart-targets]")
        .evaluate((el) => document.activeElement === el),
    ),
  );
  await arc.focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("Enter");
  check(
    "sunburst — 키보드로 들어간다",
    await until(async () => (await crumbs(sun)) === "All › Platform"),
    await crumbs(sun),
  );
  const active = () =>
    arc.evaluate(
      (el) =>
        document.getElementById(el.getAttribute("aria-activedescendant") ?? "")
          ?.textContent ?? "",
    );
  check(
    "들어가면 첫 조각에 선다",
    await until(async () => /^Platform › Compute/.test(await active())),
    await active(),
  );
  await sun.screenshot({ path: join(OUT, "sun-in.png") });
  const mid = await arc.boundingBox();
  const hole = await sun
    .locator("[data-chart-family] text", { hasText: "‹" })
    .first()
    .boundingBox();
  await pub.mouse.click(hole.x + hole.width / 2, hole.y + hole.height / 2);
  check(
    "sunburst — 가운데를 누르면 위로",
    await until(async () => (await crumbs(sun)) === "All"),
    [await crumbs(sun), mid.width],
  );
  const legend = sun.getByRole("button", { name: "Open Web" });
  await legend.hover();
  await pub.waitForTimeout(400);
  const dim = await sun.evaluate(
    (el) =>
      [...el.querySelectorAll(".chart-key")].filter(
        (own) => Number(getComputedStyle(own).opacity) < 0.5,
      ).length,
  );
  check("가지 범례를 가리키면 나머지 가지가 흐려진다", dim > 0, dim);
  await sun.screenshot({ path: join(OUT, "sun-legend.png") });
  await legend.click();
  check(
    "가지 범례로 들어간다",
    await until(async () => (await crumbs(sun)) === "All › Web"),
    await crumbs(sun),
  );
  await pressText(pick, "Kubernetes");
  await pub.waitForTimeout(300);
  check(
    "선택을 켠 차트 — 누르기는 선택이고 들어가지 않는다",
    (await crumbs(pick)) === "All" &&
      (await pick.locator('[role="option"][aria-selected="true"]').count()) ===
        1,
    await crumbs(pick),
  );
  await pick.getByRole("button", { name: "Open a branch" }).click();
  await pub.getByRole("menuitem", { name: "Web" }).click();
  check(
    "선택을 켠 차트 — 메뉴로 들어간다",
    await until(async () => (await crumbs(pick)) === "All › Web"),
    await crumbs(pick),
  );

  // ── 표
  await line.getByRole("button", { name: "Team" }).click();
  await line.getByRole("button", { name: "Show as table" }).click();
  const grid = line.getByRole("grid");
  await grid.waitFor();
  const head = await grid.getByRole("columnheader").allTextContents();
  const first = await grid.getByRole("row").nth(1).textContent();
  check(
    "표 — 숨긴 계열은 없고 값 · 서식이 툴팁과 같다",
    head.length === 2 && head[1] === "Pro" && /18,000/.test(first),
    [head, first],
  );
  await line.screenshot({ path: join(OUT, "line-table.png") });
  const tabbed = await pub.evaluate(() => {
    const plot = document.querySelectorAll("[data-chart-targets]")[2];
    plot.focus();
    return document.activeElement === plot;
  });
  check("표를 보는 동안 가린 그림은 초점을 받지 않는다", !tabbed);
  await line.getByRole("button", { name: "Show as table" }).click();
  await grid.waitFor({ state: "detached" });

  // ── 내려받기: 화면과 같은 그림인가
  const save = async (own, name, file) => {
    const [got] = await Promise.all([
      pub.waitForEvent("download"),
      own.getByRole("button", { name: `Download ${name}` }).click(),
    ]);
    const path = join(OUT, file);
    await got.saveAs(path);
    return { path, name: got.suggestedFilename() };
  };
  await pub.mouse.move(2, 2);
  for (const [own, name] of [
    [line, "line"],
    [tree, "tree"],
  ]) {
    const svg = await save(own, "SVG", `${name}.svg`);
    const png = await save(own, "PNG", `${name}.png`);
    const text = readFileSync(svg.path, "utf8");
    check(
      `${name}.svg — 숨긴 이름 · 바깥 주소 · 스크립트 · 풀리지 않은 값이 없다`,
      !/Team|var\(|currentColor|<script|<style|foreignObject|href|\son\w+=/.test(
        text,
      ) && !/https?:/.test(text.replace(/xmlns="[^"]+"/g, "")),
      [svg.name, text.length],
    );
    // 두 형식을 브라우저의 다른 창에서 열어 화면 캡처와 견준다.
    const shot = await own.screenshot();
    const compare = await context.newPage();
    const diff = await compare.evaluate(
      async ({ shot, png, svg }) => {
        const load = async (type, data) => {
          const image = new Image();
          image.src = `data:${type};base64,${data}`;
          await image.decode();
          return image;
        };
        const [screen, file, vector] = await Promise.all([
          load("image/png", shot),
          load("image/png", png),
          load("image/svg+xml", svg),
        ]);
        const w = vector.naturalWidth;
        const h = vector.naturalHeight;
        const cut = screen.naturalHeight - h;
        const read = (image, dy) => {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, w, h);
          if (dy === null) ctx.drawImage(image, 0, 0, w, h);
          else ctx.drawImage(image, 0, -dy);
          return ctx.getImageData(0, 0, w, h).data;
        };
        const a = read(screen, cut);
        const far = (b) => {
          let n = 0;
          // (둘레 2px 은 차트 상자의 테두리다 — 그림이 아니다. 경로 표시줄의 자리도 버튼이라 뺀다.)
          for (let y = cut === 0 ? 34 : 2; y < h - 2; y++)
            for (let x = 2; x < w - 2; x++) {
              const i = (y * w + x) * 4;
              if (
                Math.abs(a[i] - b[i]) +
                  Math.abs(a[i + 1] - b[i + 1]) +
                  Math.abs(a[i + 2] - b[i + 2]) >
                90
              )
                n++;
            }
          return Math.round((n / (w * h)) * 1e5) / 1e3;
        };
        return {
          size: [w, h],
          png: [file.naturalWidth, file.naturalHeight],
          pngOff: far(read(file, null)),
          svgOff: far(read(vector, 0)),
        };
      },
      {
        shot: shot.toString("base64"),
        png: readFileSync(png.path).toString("base64"),
        svg: readFileSync(svg.path).toString("base64"),
      },
    );
    await compare.close();
    check(
      `${name} — PNG 는 SVG 의 두 배 크기`,
      diff.png[0] === diff.size[0] * 2 && diff.png[1] === diff.size[1] * 2,
      diff,
    );
    check(
      `${name}.png 가 화면과 같다 (다른 픽셀 %)`,
      diff.pngOff < 1,
      diff.pngOff,
    );
    check(
      `${name}.svg 도 같다 (글꼴이 없는 곳에서는 글자 모양이 다르다)`,
      diff.svgOff < 3,
      diff.svgOff,
    );
  }
  const treeSvg = readFileSync(join(OUT, "tree.svg"), "utf8");
  check(
    "들어간 가지의 파일 — 경로가 있고 다른 가지는 없다",
    /All › Platform</.test(treeSvg) && !/Training|CDN/.test(treeSvg),
  );

  // ── 어두운 테마 · 고대비 · 브라우저 확대 · 한국어
  const cdp = await context.newCDPSession(pub);
  const backOf = (file) =>
    /<rect[^>]*fill="(#[0-9a-f]{6})"/.exec(
      readFileSync(join(OUT, file), "utf8"),
    )?.[1];
  const inkOf = (file) => [
    ...new Set(
      [
        ...readFileSync(join(OUT, file), "utf8").matchAll(
          /<text[^>]*fill="(#[0-9a-f]{6})"/g,
        ),
      ].map((m) => m[1]),
    ),
  ];
  const light = (color) =>
    [1, 3, 5].reduce((n, i) => n + parseInt(color.slice(i, i + 2), 16), 0) /
    765;
  await pub.emulateMedia({ colorScheme: "dark" });
  await pub.waitForTimeout(600);
  await pub.mouse.move(2, 2);
  await save(line, "SVG", "line-dark.svg");
  // (전체 화면 캡처는 창을 잠깐 1 × 1 로 줄여 중단점을 넘긴다 — 페이지가 새로 그려져 표가 닫힌다.)
  await tree.screenshot({ path: join(OUT, "tree-dark.png") });
  const [back, inks] = [backOf("line-dark.svg"), inkOf("line-dark.svg")];
  check(
    "어두운 테마 — 파일의 바탕과 글자가 서로 읽힌다",
    light(back) < 0.3 &&
      inks.length > 0 &&
      inks.every((ink) => Math.abs(light(ink) - light(back)) > 0.35),
    [back, inks],
  );
  await line.getByRole("button", { name: "Show as table" }).click();
  await grid.waitFor();
  await line.screenshot({ path: join(OUT, "line-table-dark.png") });
  await pub.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await pub.waitForTimeout(400);
  await line.screenshot({ path: join(OUT, "forced-table.png") });
  await tree.screenshot({ path: join(OUT, "forced-tree.png") });
  const seenIn = await grid.evaluate((el) => {
    const head = getComputedStyle(el.querySelector('[role="columnheader"]'));
    return [head.color, head.backgroundColor, head.borderBottomColor];
  });
  check(
    "고대비 — 표 머리글의 글자와 바탕이 다르다",
    seenIn[0] !== seenIn[1],
    seenIn,
  );
  await line.getByRole("button", { name: "Show as table" }).click();
  await grid.waitFor({ state: "detached" });
  await pub.emulateMedia({ forcedColors: null, colorScheme: null });
  // (확대 200 % = CSS 폭이 절반이고 화소 비율이 두 배인 창.)
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 840,
    height: 525,
    deviceScaleFactor: 2,
    mobile: false,
  });
  await pub.waitForTimeout(800);
  await line.scrollIntoViewIfNeeded();
  const zoomed = await save(line, "PNG", "line-zoom.png");
  const wide = await line.evaluate((el) => el.getBoundingClientRect().width);
  check(
    "브라우저 확대 — PNG 의 크기는 화소 비율이 아니라 고른 배율이다",
    Math.abs(readFileSync(zoomed.path).readUInt32BE(16) - wide * 2) <= 2,
    [readFileSync(zoomed.path).readUInt32BE(16), wide],
  );
  await pressText(tree, "Compute");
  check(
    "브라우저 확대 — 칸을 눌러 들어간다",
    await until(
      async () => (await crumbs(tree)) === "All › Platform › Compute",
    ),
    await crumbs(tree),
  );
  await cdp.send("Emulation.clearDeviceMetricsOverride");
  await cdp.send("Emulation.setUserAgentOverride", {
    userAgent: await pub.evaluate(() => navigator.userAgent),
    acceptLanguage: "ko-KR",
  });
  await pub.evaluate(() => window.dispatchEvent(new Event("languagechange")));
  await pub.waitForTimeout(600);
  const korean = await tree.evaluate((el) =>
    [...el.querySelectorAll("button[aria-label], ol[aria-label]")].map((own) =>
      own.getAttribute("aria-label"),
    ),
  );
  check(
    "한국어 — 버튼 · 경로의 이름",
    ["하위 가지 열기", "차트 경로", "표로 보기", "SVG 내려받기"].every((name) =>
      korean.includes(name),
    ),
    korean,
  );
  await pub.screenshot({ path: join(OUT, "publish-ko.png"), fullPage: true });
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
