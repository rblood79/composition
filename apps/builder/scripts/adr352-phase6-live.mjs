#!/usr/bin/env node
// adr352-phase6-live.mjs — ADR-352 Phase 6 live: 새 차트 10 종을 실제 팔레트에서 눌러 만들고, 패널에서 한 설정을 바꾸고, 저장 ·
// 새로고침한 뒤 Canvas 와 Publish 를 같은 크기로 찍는다. Publish 에서 지도 확대 · 이동 · 지역 누르기, 지구본 돌리기, 노드 이동, 가지
// 접기를 마우스 · 키보드로 하고 표 · 내려받은 파일 · 어두운 테마 · 고대비 · 한국어를 본다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase6-live.mjs --out <dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase6",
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

/** 팔레트 이름 · 종류. */
const KINDS = [
  ["ECDF Chart", "ecdf"],
  ["Hexbin Chart", "hexbin"],
  ["2D Density Chart", "density2d"],
  ["Vector Field", "vectorField"],
  ["Tree Chart", "nodeTree"],
  ["Network Chart", "nodeLink"],
  ["Choropleth Map", "choropleth"],
  ["Bubble Map", "bubbleMap"],
  ["Route Map", "routeMap"],
  ["Globe", "globe"],
];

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
  await nameBox.fill("zz-adr352-phase6");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace &&
      window.__COMPOSITION_CATALOG__?.canvas,
  );
  await page.waitForTimeout(1200);

  // ── 팔레트에서 만든다
  const rail = page
    .locator('.panel-toggle-rail button[aria-label="components" i]')
    .first();
  if ((await rail.getAttribute("aria-pressed")) === "false") await rail.click();
  const charts = () =>
    page.evaluate(() => {
      const graph = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
      const body = graph.getEntry(graph.getEntry(graph.projectId).pageIds[0])
        .children[0];
      return graph.getEntry(body).children.map((id) => ({
        id,
        type: graph.getEntry(id).props?.chartType?.value,
        rows: graph.getEntry(id).props?.data?.value?.length ?? 0,
      }));
    });
  for (const [name, type] of KINDS) {
    const before = (await charts()).length;
    // (다음 것이 앞의 차트 안이 아니라 페이지에 놓이게 선택을 푼다.)
    await page.evaluate(() =>
      window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
    );
    const item = page.getByRole("button", { name, exact: true }).first();
    await item.scrollIntoViewIfNeeded();
    await item.click();
    await page.waitForFunction(
      (n) => {
        const graph = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
        const body = graph.getEntry(graph.getEntry(graph.projectId).pageIds[0])
          .children[0];
        return graph.getEntry(body).children.length > n;
      },
      before,
      { timeout: 8000 },
    );
    const made = (await charts()).at(-1);
    check(`팔레트 — ${name}`, made.type === type && made.rows > 0, made);
  }
  const ids = (await charts()).map((own) => own.id);
  await page.evaluate((ids) => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const set = (value) => ({ kind: "set", value });
    ws.execute(
      c.setFields({
        targets: ids.map((id) => ({ kind: "node", id })),
        sizing: { width: set(640), height: set(400) },
        props: { isAnimationActive: set(false) },
      }),
    );
    ws.execute(
      c.setFields({
        targets: [ids[4], ids[6]].map((id) => ({ kind: "node", id })),
        props: { tableView: set(true), exportAs: set("both") },
      }),
    );
    const graph = ws.runtime.graph;
    ws.execute(
      c.updateTheme({
        id: graph.getEntry(graph.projectId).themeIds[0],
        preset: { darkMode: "system" },
      }),
    );
    ws.selectRecords([ws.root.recordsOfSource(ids[4])[0]]);
  }, ids);

  // ── 패널: 트리 방향을 고르면 문서에 적힌다
  await page
    .getByRole("button", { name: /^Design/ })
    .first()
    .click();
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const layout = panel.getByText(/^Tree Layout$/).first();
  for (const section of await panel.locator(".section-trigger").all())
    if ((await section.getAttribute("aria-expanded")) === "false")
      await section.click();
  await layout.waitFor();
  check(
    "패널 — 트리의 칸 (방향 · 펼친 깊이 · 가지 접기)",
    (
      await Promise.all(
        ["Tree Layout", "Open Levels", "Collapse Branches"].map((name) =>
          panel.getByText(name, { exact: true }).count(),
        ),
      )
    ).every((n) => n > 0),
  );
  await panel.screenshot({ path: join(OUT, "panel-tree.png") });

  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(2500);
  const kept = await charts();
  check(
    "저장 · 새로고침",
    JSON.stringify(kept.map((own) => own.type)) ===
      JSON.stringify(KINDS.map((own) => own[1])),
    kept.length,
  );
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );
  await page.screenshot({ path: join(OUT, "canvas.png") });

  // ── Publish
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
      document.querySelectorAll("[data-chart-targets]").length === 10 &&
      document.querySelectorAll("[data-chart-visit]").length === 4,
  );
  await pub.waitForTimeout(800);
  await pub.screenshot({ path: join(OUT, "publish.png"), fullPage: true });
  const chart = (type) =>
    pub.locator(".react-aria-Chart").nth(KINDS.findIndex((k) => k[1] === type));
  for (const [, type] of KINDS)
    await chart(type).screenshot({ path: join(OUT, `${type}.png`) });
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
  const art = (own) =>
    own.evaluate((el) =>
      [...el.querySelectorAll("[data-chart-family] path")]
        .map((p) => p.getAttribute("d"))
        .join(),
    );
  const texts = (own) =>
    own.locator("[data-chart-family] text").allTextContents();
  const tool = (own, name) => own.locator(`[data-chart-visit-tool="${name}"]`);
  const drag = async (own, from, by) => {
    const box = await own.locator("[data-chart-targets]").boundingBox();
    await pub.mouse.move(box.x + from[0], box.y + from[1]);
    await pub.mouse.down();
    await pub.mouse.move(box.x + from[0] + by[0], box.y + from[1] + by[1], {
      steps: 6,
    });
    await pub.mouse.up();
  };

  // 가리킨 모습 — 종류마다 한 장.
  for (const [, type] of KINDS) {
    const own = chart(type);
    await own.scrollIntoViewIfNeeded();
    await own.locator("[data-chart-targets]").focus();
    for (let i = 0; i < 3; i++) await pub.keyboard.press("ArrowRight");
    await pub.waitForTimeout(150);
    const said = await own
      .locator(".react-aria-Chart-tooltip")
      .first()
      .textContent()
      .catch(() => "");
    check(`키보드로 가리킨다 — ${type}`, said.length > 0, said);
    await own.screenshot({ path: join(OUT, `${type}-hover.png`) });
    await pub.evaluate(() => document.activeElement?.blur());
  }

  // ── 지도
  const map = chart("choropleth");
  await map.scrollIntoViewIfNeeded();
  const world = await art(map);
  await tool(map, "in").click();
  check("지도 확대", await until(async () => (await art(map)) !== world));
  await pub.waitForTimeout(500);
  const near = await art(map);
  await tool(map, "pan").click();
  await drag(map, [320, 200], [90, 20]);
  check("이동 모드에서 끌면 옮겨 간다", (await art(map)) !== near);
  await map.screenshot({ path: join(OUT, "choropleth-zoom.png") });
  await tool(map, "pan").click();
  await tool(map, "home").click();
  check("전체 보기", await until(async () => (await art(map)) === world));
  await pub.keyboard.down("Control");
  const scrolled = await pub.evaluate(() => scrollY);
  await map.locator("[data-chart-targets]").focus();
  await map.locator("[data-chart-targets]").hover();
  await pub.mouse.wheel(0, -120);
  await pub.keyboard.up("Control");
  check(
    "Ctrl + 휠은 지도만 확대한다",
    (await until(async () => (await art(map)) !== world)) &&
      (await pub.evaluate(() => scrollY)) === scrolled,
  );
  await pub.keyboard.press("Escape");
  check("Escape — 전체로", await until(async () => (await art(map)) === world));
  await tool(map, "menu").click();
  await pub.getByRole("menuitem", { name: /Korea/ }).first().click();
  await pub.waitForTimeout(600);
  check("지역 메뉴로 확대", (await art(map)) !== world);
  await map.screenshot({ path: join(OUT, "choropleth-korea.png") });
  await tool(map, "home").click();
  await until(async () => (await art(map)) === world);
  await drag(map, [120, 140], [0, 0]);
  await pub.waitForTimeout(600);
  check("나라를 누르면 확대", (await art(map)) !== world);
  await tool(map, "home").click();
  await until(async () => (await art(map)) === world);

  // ── 지구본
  const globe = chart("globe");
  await globe.scrollIntoViewIfNeeded();
  const front = await art(globe);
  await drag(globe, [320, 210], [120, 30]);
  check("지구본 — 끌어 돌린다", (await art(globe)) !== front);
  await globe.screenshot({ path: join(OUT, "globe-turned.png") });
  await tool(globe, "home").click();
  check(
    "지구본 — 처음으로",
    await until(async () => (await art(globe)) === front),
  );
  await tool(globe, "west").focus();
  await pub.keyboard.press("Enter");
  check(
    "지구본 — 버튼을 키보드로",
    await until(async () => (await art(globe)) !== front),
  );

  // ── 관계망
  const net = chart("nodeLink");
  await net.scrollIntoViewIfNeeded();
  const placed = await art(net);
  await tool(net, "move").click();
  await pub.getByRole("option", { name: "Base A" }).click();
  const right = pub.locator('[data-chart-node-nudge="right"]');
  await right.focus();
  for (let i = 0; i < 4; i++) await pub.keyboard.press("ArrowUp");
  check("노드 — 대화상자에서 방향키로", (await art(net)) !== placed);
  await pub.screenshot({ path: join(OUT, "network-dialog.png") });
  await pub.keyboard.press("Escape");
  check(
    "노드 — Escape 는 열기 전 자리, 초점은 버튼",
    await until(
      async () =>
        (await art(net)) === placed &&
        (await tool(net, "move").evaluate(
          (el) => document.activeElement === el,
        )),
    ),
  );
  const depot = await net.evaluate((el) => {
    const label = [...el.querySelectorAll("[data-chart-family] text")].find(
      (t) => t.textContent === "Central depot",
    );
    const box = el
      .querySelector("[data-chart-targets]")
      .getBoundingClientRect();
    const own = label.getBoundingClientRect();
    return [own.left - box.left - 12, own.top - box.top + own.height / 2];
  });
  await drag(net, depot, [60, 50]);
  check("노드를 끌어 옮긴다", (await art(net)) !== placed, depot);
  await net.screenshot({ path: join(OUT, "network-moved.png") });

  // ── 트리
  const tree = chart("nodeTree");
  await tree.scrollIntoViewIfNeeded();
  const engine = await tree
    .locator("[data-chart-family] text", { hasText: /^Engine$/ })
    .boundingBox();
  await pub.mouse.click(engine.x + engine.width / 2, engine.y + 6);
  check(
    "트리 — 가지를 누르면 접힌다",
    await until(async () => !(await texts(tree)).includes("Turbine")),
    await texts(tree),
  );
  await tree.screenshot({ path: join(OUT, "tree-closed.png") });
  await tool(tree, "menu").click();
  await pub.getByRole("menuitemcheckbox", { name: "Engine" }).click();
  check(
    "트리 — 메뉴로 펼친다",
    await until(async () => (await texts(tree)).includes("Turbine")),
  );
  await pub.keyboard.press("Escape");

  // ── 표 · 파일
  await tree.getByRole("button", { name: "Show as table" }).click();
  await tree.getByRole("grid").waitFor();
  const cells = await tree.getByRole("grid").textContent();
  check("표 — 노드와 상위 노드", /Turbine/.test(cells) && /Engine/.test(cells));
  await tree.screenshot({ path: join(OUT, "tree-table.png") });
  await tree.getByRole("button", { name: "Show as table" }).click();
  for (const [own, name] of [
    [map, "map"],
    [tree, "tree"],
  ])
    for (const as of ["SVG", "PNG"]) {
      const [got] = await Promise.all([
        pub.waitForEvent("download"),
        own.getByRole("button", { name: `Download ${as}` }).click(),
      ]);
      const path = join(OUT, `${name}.${as.toLowerCase()}`);
      await got.saveAs(path);
      const file = readFileSync(path);
      check(
        `${name}.${as.toLowerCase()} 내려받기`,
        as === "PNG"
          ? file.readUInt32BE(16) === 1280
          : !/var\(|currentColor|<script|<style/.test(file.toString("utf8")),
        file.length,
      );
    }

  // ── 어두운 테마 · 고대비 · 한국어
  await pub.mouse.move(2, 2);
  await pub.emulateMedia({ colorScheme: "dark" });
  await pub.waitForTimeout(600);
  for (const [, type] of KINDS)
    await chart(type).screenshot({ path: join(OUT, `${type}-dark.png`) });
  await pub.emulateMedia({ forcedColors: "active", colorScheme: "dark" });
  await pub.waitForTimeout(400);
  for (const type of ["choropleth", "nodeTree", "globe"])
    await chart(type).screenshot({ path: join(OUT, `${type}-forced.png`) });
  await pub.emulateMedia({ forcedColors: null, colorScheme: null });
  const cdp = await context.newCDPSession(pub);
  await cdp.send("Emulation.setUserAgentOverride", {
    userAgent: await pub.evaluate(() => navigator.userAgent),
    acceptLanguage: "ko-KR",
  });
  await pub.evaluate(() => window.dispatchEvent(new Event("languagechange")));
  await pub.waitForTimeout(600);
  const names = await pub.evaluate(() =>
    [...document.querySelectorAll("[data-chart-visit] [aria-label]")].map(
      (el) => el.getAttribute("aria-label"),
    ),
  );
  check(
    "한국어 — 도구의 이름",
    ["지역으로 확대", "서쪽으로 돌리기", "노드 옮기기", "펼친 가지"].every(
      (own) => names.includes(own),
    ),
    names,
  );
  check("페이지 오류 0", errors.length === 0, errors);
} catch (error) {
  check("끝까지 실행", false, String(error).slice(0, 900));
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
