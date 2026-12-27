#!/usr/bin/env node
// adr352-phase4-file-live.mjs — ADR-352 Phase 4 (G4c) live: 실제 Builder 의 Design 패널에서 데이터 파일을 고르고 (비공개 열 포함)
// 공개할 열을 정해 연결 → 바꾸기 → undo · redo → 새로고침 → 내보낸 파일을 Builder 저장소가 없는 다른 브라우저의 Publish 에서 연다.
// 선 10만 행 × 2계열과 산점도 5만 점, 한 파일을 쓰는 두 차트, 마지막 행만 극값인 파일로 바꾸기를 함께 본다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase4-file-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase4-file",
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

const T = Date.UTC(2026, 0, 1);
const SECRET = "PILOT-SECRET-7731";
const flight = (last) =>
  Array.from({ length: 100_000 }, (_, i) => ({
    id: `s${i}`,
    at: new Date(T + i * 60_000).toISOString(),
    egt: i === 99_999 ? last : 600 + ((i * 7919) % 90),
    n1: 90 + ((i * 104_729) % 5),
    pilot: SECRET,
  }));
const wear = (last) =>
  Array.from({ length: 50_000 }, (_, i) => ({
    id: `p${i}`,
    x: (i * 7919) % 10_007,
    y: i === 49_999 ? last : (i * 104_729) % 9973,
    pilot: SECRET,
  }));
const upload = (name, rows) => ({
  name,
  mimeType: "application/json",
  buffer: Buffer.from(JSON.stringify(rows)),
});

const browser = await chromium.launch({ headless: true });
let other;
let page0;
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
  });
  const page = await context.newPage();
  page0 = page;
  page.setDefaultTimeout(20000);
  page.on("console", (m) => {
    if (/assets|failed/i.test(m.text()))
      console.log("  ·", m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => errors.push(`builder: ${e}`));
  await page.goto(`${url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const nameBox = page.getByRole("textbox", { name: /project name/i });
  await nameBox.waitFor();
  await nameBox.fill("zz-adr352-phase4-file");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  const ready = () =>
    page.waitForFunction(
      () =>
        window.__COMPOSITION_CATALOG__?.workspace &&
        window.__COMPOSITION_CATALOG__?.canvas,
    );
  await ready();
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const {
      workspace: ws,
      commands: c,
      palette,
    } = window.__COMPOSITION_CATALOG__;
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    const body = graph.getEntry(pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    const look = {
      showLegend: set(false),
      showTooltip: set(true),
      isAnimationActive: set(false),
    };
    for (const [name, props] of [
      ["line", { chartType: set("line"), zoomControls: set(true) }],
      ["twin", { chartType: set("line") }],
      ["dots", { chartType: set("scatter") }],
    ]) {
      const id = `project:node:f-${name}`;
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
              props: { ...look, ...props },
              visual: {},
              sizing: { width: set(640), height: set(240) },
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
    }
  });
  const select = (name) =>
    page.evaluate((name) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      const id = `project:node:f-${name}`;
      const record = [...ws.root.domInputs.values()].find(
        (r) => r.sourceId === id || r.collapsedSourceIds?.includes(id),
      );
      ws.selectRecords([record.id]);
    }, name);
  const stored = (name) =>
    page.evaluate((name) => {
      const own =
        window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
          `project:node:f-${name}`,
        );
      return {
        ...Object.fromEntries(
          Object.entries(own.props).map(([k, v]) => [k, v.value]),
        ),
        size: JSON.stringify(own).length,
      };
    }, name);
  const control = page.locator("[data-chart-data-file]");
  const pick = async (name, file) => {
    await select(name);
    await control.waitFor();
    await page.waitForTimeout(300);
    const chooser = page.waitForEvent("filechooser");
    await control.getByRole("button", { name: /Choose file|Replace/ }).click();
    await (await chooser).setFiles(file);
    await page.waitForFunction(
      () =>
        document.querySelector("[data-chart-data-file]")?.dataset
          .chartDataFile === "draft",
      null,
      { timeout: 10000 },
    );
  };
  const connect = async (name, before) => {
    await control.getByRole("button", { name: "Connect" }).click();
    await page.waitForFunction(
      ([name, before]) => {
        const v =
          window.__COMPOSITION_CATALOG__.workspace.runtime.graph.getEntry(
            `project:node:f-${name}`,
          ).props.dataAsset?.value;
        return v && v !== before;
      },
      [name, before],
      { timeout: 10000 },
    );
  };
  await select("line");
  await page.waitForTimeout(500);
  if (!(await control.isVisible().catch(() => false)))
    await page
      .getByRole("button", { name: /^(design|properties)$/i })
      .first()
      .click();
  await control.waitFor();
  await pick("line", upload("egt.json", flight(612)));
  await page.screenshot({ path: join(OUT, "panel-draft.png") });
  // 둘째 값 열을 더한다 — 비공개 열은 고르지 않는다.
  await control
    .locator(".react-aria-Select button, button[aria-haspopup]")
    .first()
    .click();
  await page.getByRole("option", { name: "n1" }).click();
  await page.keyboard.press("Escape");
  await connect("line");
  const first = await stored("line");
  check(
    "패널에서 고르고 연결한다 — 역할이 파일의 열, 문서에는 참조만",
    first.dimension === "at" &&
      first.dimensionScale === "time" &&
      first.data === undefined &&
      first.size < 2500,
    { ...first, dataAsset: first.dataAsset.slice(0, 24) },
  );
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(OUT, "canvas-line.png") });

  // 값 두 열을 한 차트에, 같은 파일을 둘째 차트에도.
  await page.evaluate(() => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const set = (value) => ({ kind: "set", value });
    const read = (key) =>
      ws.runtime.graph.getEntry("project:node:f-line").props[key];
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: "project:node:f-line" }],
        props: { dataMode: set("columns"), valueFields: set(["egt", "n1"]) },
      }),
    );
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: "project:node:f-twin" }],
        props: {
          dataAsset: read("dataAsset"),
          dimension: set("at"),
          dimensionScale: set("time"),
          metric: set("n1"),
          color: set(""),
        },
      }),
    );
  });
  await pick("dots", upload("wear.json", wear(5000)));
  await connect("dots");

  // 바꾸기 — 마지막 행만 극값.
  await pick("line", upload("egt-spike.json", flight(5000)));
  await connect("line", first.dataAsset);
  const second = await stored("line");
  const history = (which) =>
    page.evaluate(
      (which) => window.__COMPOSITION_CATALOG__.workspace[which](),
      which,
    );
  await history("undo");
  const undone = (await stored("line")).dataAsset;
  await history("redo");
  const redone = (await stored("line")).dataAsset;
  check(
    "바꾸면 새 참조 하나 · undo · redo 가 오간다",
    second.dataAsset !== first.dataAsset &&
      undone === first.dataAsset &&
      redone === second.dataAsset &&
      Math.abs(second.size - first.size) < 200,
    [first.size, second.size],
  );
  // (바꾸면 역할을 다시 맞춘다 — 값 두 열로 둔다.)
  await page.evaluate(() => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
    const set = (value) => ({ kind: "set", value });
    ws.execute(
      c.setFields({
        targets: [{ kind: "node", id: "project:node:f-line" }],
        props: { dataMode: set("columns"), valueFields: set(["egt", "n1"]) },
      }),
    );
  });
  await page.waitForTimeout(2000);
  await page.reload();
  await ready();
  await page.waitForTimeout(2500);
  check(
    "새로고침 뒤에도 연결이 남는다",
    (await stored("line")).dataAsset === second.dataAsset &&
      !!(await stored("dots")).dataAsset,
  );
  await page.screenshot({ path: join(OUT, "canvas-all.png") });
  check(
    "새로고침 뒤 Canvas 도 파일을 그린다",
    await page.evaluate(
      async ({ path, refs }) => {
        const { peekChartFile } = await import(path);
        return refs.every((ref) => peekChartFile(ref).status === "ready");
      },
      {
        path: `/@fs${resolve("packages/shared/src/components/chart/source/fileStore.ts")}`,
        refs: [second.dataAsset, (await stored("dots")).dataAsset],
      },
    ),
  );

  // 내보낸 파일 — Preview 버튼이 만드는 것 그대로.
  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const own = await opened;
  await own.waitForURL(/project=/);
  const blob = new URL(own.url()).searchParams.get("project");
  const text = await page.evaluate(
    async (blob) => (await fetch(blob)).text(),
    blob,
  );
  await own.close();
  const project = JSON.parse(text);
  const files = Object.values(project.assets).map((v) =>
    Buffer.from(String(v).split(",")[1], "base64").toString("utf8"),
  );
  check(
    "내보낸 파일 — 참조 셋에 파일 셋, 고르지 않은 열 · 표식 문자열 0, 문서에 원행 0",
    files.length === 3 &&
      files.every((f) => !f.includes(SECRET) && !f.includes("pilot")) &&
      !text.includes(SECRET) &&
      !JSON.stringify(project.document).includes("s99999"),
    { files: files.map((f) => f.length), total: text.length },
  );

  // 저장소가 다른 브라우저.
  other = await chromium.launch({ headless: true });
  const pub = await other.newPage({ viewport: { width: 1280, height: 900 } });
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  await pub.goto(`${url}/publish/`);
  const from = Date.now();
  await pub.locator("input[type=file]").setInputFiles({
    name: "project.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await pub.waitForFunction(
    () => document.querySelectorAll("[data-chart-targets]").length === 3,
    null,
    { timeout: 10000 },
  );
  const openMs = Date.now() - from;
  await pub.waitForTimeout(500);
  await pub.screenshot({ path: join(OUT, "publish.png") });
  const chart = (i) => pub.locator(".react-aria-Chart").nth(i);
  const surface = (i) => chart(i).locator("[data-chart-targets]");
  const tip = (i) =>
    chart(i)
      .locator(".react-aria-Chart-tooltip")
      .textContent({ timeout: 3000 })
      .catch(() => "");
  check(
    "다른 브라우저에서 세 차트가 전량을 읽는다",
    JSON.stringify(
      await Promise.all(
        [0, 1, 2].map((i) =>
          chart(i).evaluate((el) => el.dataset.chartRowCount),
        ),
      ),
    ) === '["100000","100000","50000"]',
    { openMs },
  );
  await surface(0).focus();
  await pub.keyboard.press("End");
  await pub.waitForTimeout(150);
  const last = await tip(0);
  check(
    "선 — 마지막 키의 극값",
    last.includes("5,000") &&
      last.includes(new Date(T + 99_999 * 60_000).toISOString()),
    last,
  );
  await surface(1).focus();
  await pub.keyboard.press("End");
  await pub.waitForTimeout(150);
  check(
    "같은 자료를 쓰는 다른 차트는 자기 값",
    /n1/.test(await tip(1)),
    await tip(1),
  );
  const box = await surface(2).boundingBox();
  let found = "";
  for (let k = 0; k < 12 && !found; k++) {
    await pub.mouse.move(box.x + 90 + k * 40, box.y + box.height / 2);
    await pub.waitForTimeout(60);
    found = await chart(2)
      .locator(".react-aria-Chart-tooltip")
      .textContent({ timeout: 100 })
      .catch(() => "");
  }
  check("산점도 — 가리킨 점의 원행 값", /\d/.test(found), found);

  // 끌기 · 가리킴의 frame time (60 Hz 기준 p95).
  const frames = async (act) => {
    await pub.evaluate(() => {
      window.__f = [];
      let before = performance.now();
      window.__run = true;
      const step = (now) => {
        window.__f.push(now - before);
        before = now;
        if (window.__run) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    await act();
    return pub.evaluate(() => {
      window.__run = false;
      const f = window.__f.slice(2).sort((a, b) => a - b);
      const q = (p) => Math.round(f[Math.floor(f.length * p)] * 10) / 10;
      return { n: f.length, p50: q(0.5), p95: q(0.95), p99: q(0.99) };
    });
  };
  const line = await surface(0).boundingBox();
  const hover = await frames(async () => {
    for (let k = 0; k < 240; k++) {
      await pub.mouse.move(
        line.x + 60 + ((k * 7) % 540),
        line.y + 120 + (k % 20),
      );
      await pub.waitForTimeout(8);
    }
  });
  const tool = (name) => chart(0).locator(`[data-chart-range-tool="${name}"]`);
  await tool("in").click();
  await tool("in").click();
  await tool("pan").click();
  const pan = await frames(async () => {
    await pub.mouse.move(line.x + 320, line.y + 140);
    await pub.mouse.down();
    for (let k = 0; k < 180; k++) {
      await pub.mouse.move(
        line.x + 320 + Math.round(Math.sin(k / 12) * 180),
        line.y + 140,
      );
      await pub.waitForTimeout(8);
    }
    await pub.mouse.up();
  });
  check("가리킴 — frame p95 가 한 프레임 안", hover.p95 <= 17.5, hover);
  check("이동 — frame p95 가 한 프레임 안", pan.p95 <= 17.5, pan);
  await pub.screenshot({ path: join(OUT, "publish-pan.png") });
  check("페이지 오류 0", errors.length === 0, errors);
} catch (error) {
  for (const [i, own] of [...browser.contexts(), ...(other?.contexts() ?? [])]
    .flatMap((c) => c.pages())
    .entries())
    await own
      .screenshot({ path: join(OUT, `failed-${i}.png`) })
      .catch(() => {});
  if (!page0.isClosed())
    console.log(
      await page0
        .locator("[data-chart-data-file]")
        .innerText()
        .catch(() => ""),
    );
  check("끝까지 실행", false, String(error).slice(0, 900));
} finally {
  writeFileSync(
    join(OUT, "live.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await other?.close();
  await browser.close();
}
const failed = checks.filter((c) => !c.ok).length;
console.log(`${checks.length - failed}/${checks.length}`);
process.exit(failed ? 1 : 0);
