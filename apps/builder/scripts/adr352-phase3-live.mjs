#!/usr/bin/env node
// adr352-phase3-live.mjs — ADR-352 Phase 3 live: 실제 Builder 에 개요 1 · 상세 2 · 도구 줄 차트 · 표 · 이름 붙인 상태를 읽는
// 글자 · 칸 폭을 고정한 heatmap 을 놓고 저장 · 새로고침한 뒤 Publish 에서 끌기 · 손잡이 · Ctrl + 휠 · 버튼 · 표 ↔ 차트 ·
// 글자 갱신을 확인한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase3-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase3",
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

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
    timezoneId: "America/New_York",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(`builder: ${e}`));
  await page.goto(`${url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const nameBox = page.getByRole("textbox", { name: /project name/i });
  await nameBox.waitFor();
  await nameBox.fill("zz-adr352-phase3");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(
    () =>
      window.__COMPOSITION_CATALOG__?.workspace &&
      window.__COMPOSITION_CATALOG__?.canvas,
  );
  await page.waitForTimeout(1200);

  await page.evaluate(async () => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    const loaded = (path) =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((entry) => new URL(entry).pathname === path)
        .at(-1) ?? path;
    const { catalogVariableCommands: v } = await import(
      loaded("/src/builder/catalogRuntime/stateVariables.ts")
    );
    const DAY = 86_400_000;
    // (DST 가 바뀌는 3월 — 미국은 3/8.)
    const dayOf = (i) =>
      new Date(Date.UTC(2026, 1, 25) + i * DAY).toISOString().slice(0, 10);
    const flights = Array.from({ length: 24 }, (_, i) => ({
      id: `f${i + 1}`,
      // (표의 처음 열 셋 — name · type · status.)
      name: dayOf(i),
      type: i % 2 ? "Night" : "Day",
      status: "Done",
      day: dayOf(i),
      hours: 4 + ((i * 7) % 9),
    }));
    const bay = Array.from({ length: 40 }, (_, i) =>
      ["Engine", "Avionics", "Airframe"].map((line, k) => ({
        id: `${line}-${i}`,
        week: `W${i + 1}`,
        line,
        jobs: (i * (k + 3)) % 11,
      })),
    ).flat();
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:flights",
            name: "Flights",
            schema: [
              { id: "f-id", key: "id", type: "string" },
              { id: "f-name", key: "name", type: "string", label: "Name" },
              { id: "f-type", key: "type", type: "string", label: "Type" },
              {
                id: "f-status",
                key: "status",
                type: "string",
                label: "Status",
              },
              { id: "f-day", key: "day", type: "string", label: "Day" },
              { id: "f-hours", key: "hours", type: "number", label: "Hours" },
            ],
            mockData: flights,
            useMockData: true,
          },
        ],
      }),
    );
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    const body = graph.getEntry(pageId).children[0];
    const set = (value) => ({ kind: "set", value });
    const insert = (name, type, props, size) => {
      const id = `project:node:p3-${name}`;
      ws.execute(
        c.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: palette.catalogPaletteDefinitionId(
                graph.library,
                type,
              ),
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [id],
          newId: ws.newId,
        }),
      );
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          ...(size
            ? { sizing: { width: set(size[0]), height: set(size[1]) } }
            : {}),
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [key, set(value)]),
          ),
        }),
      );
      return id;
    };
    const write = (id, props) =>
      ws.execute(
        c.setFields({
          targets: [{ kind: "node", id }],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [key, set(value)]),
          ),
        }),
      );
    const ref = binding.catalogBindingRef({
      source: "dataTable",
      collectionId: "flights",
      name: "Flights",
    });
    const bind = (id) =>
      ws.execute(binding.catalogBindingCommand([{ kind: "node", id }], ref));
    const line = {
      chartType: "line",
      dimension: "day",
      metric: "hours",
      color: "",
      dimensionScale: "time",
      showLegend: false,
      showTooltip: true,
      isAnimationActive: false,
    };
    insert("text", "Text", {
      children: "{{ hovered.title }} = {{ hovered.value }} / {{ span.count }}",
    });
    for (const [name, own] of [
      ["overview", { ...line, syncId: "ops", syncRange: "overview" }],
      ["a", { ...line, syncId: "ops", syncRange: "detail" }],
      [
        "b",
        {
          ...line,
          chartType: "bar",
          dimensionScale: "category",
          syncId: "ops",
          syncRange: "detail",
        },
      ],
      [
        "tools",
        {
          ...line,
          brush: "zoom",
          zoomControls: true,
          rangePresets: ["7", "14"],
        },
      ],
    ]) {
      const id = insert(name, "Chart", {}, [560, 180]);
      bind(id);
      // (연결하면 역할을 다시 고른다 — 그 뒤에 적는다.)
      write(id, own);
    }
    bind(insert("table", "Table", { syncId: "ops" }, [560, 420]));
    insert(
      "heat",
      "Chart",
      {
        chartType: "heatmap",
        data: bay,
        dimension: "week",
        rowField: "line",
        metric: "jobs",
        cellWidth: 40,
        isAnimationActive: false,
      },
      [560, 200],
    );
    const nameState = (node, prop, name) =>
      ws.execute(
        v.nameSource(
          pageId,
          node,
          { prop, type: "object" },
          undefined,
          name,
          ws.newId,
        ),
      );
    nameState("project:node:p3-a", "activeValue", "hovered");
    nameState("project:node:p3-a", "visibleRange", "span");
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, "canvas.png") });
  await page.mouse.move(800, 700);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, "canvas-heat.png") });

  await page.waitForTimeout(2000);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1500);
  const kept = await page.evaluate(() => {
    const graph = window.__COMPOSITION_CATALOG__.workspace.runtime.graph;
    const read = (name, key) => {
      const v = graph.getEntry(`project:node:p3-${name}`)?.props?.[key];
      return v && typeof v === "object" && "value" in v ? v.value : v;
    };
    return [
      read("overview", "syncRange"),
      read("tools", "zoomControls"),
      read("tools", "rangePresets"),
      read("heat", "cellWidth"),
      read("table", "syncId"),
    ];
  });
  check(
    "저장 · 새로고침",
    JSON.stringify(kept) ===
      JSON.stringify(["overview", true, ["7", "14"], 40, "ops"]),
    kept,
  );

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  pub.on("console", (m) => {
    if (m.type() === "error") errors.push(`publish console: ${m.text()}`);
  });
  await pub
    .waitForFunction(
      () => document.querySelectorAll("[data-chart-targets]").length === 5,
      null,
      { timeout: 15000 },
    )
    .catch(async (error) => {
      await pub.screenshot({
        path: join(OUT, "publish-failed.png"),
        fullPage: true,
      });
      throw new Error(
        `${error.message} — ${JSON.stringify(
          await pub.evaluate(() =>
            [...document.querySelectorAll(".react-aria-Chart")].map((el) => [
              el.dataset.chartStatus,
              el.dataset.chartRowCount,
              !!el.querySelector("[data-chart-targets]"),
            ]),
          ),
        )} ${errors.join(" | ").slice(0, 600)}`,
      );
    });
  await pub.waitForSelector('[role="grid"] [role="row"][data-key="f1"]');
  await pub.waitForTimeout(1200);
  const chart = (i) => pub.locator(".react-aria-Chart").nth(i);
  const surface = (i) => chart(i).locator("[data-chart-targets]");
  const linePoints = (i) =>
    chart(i).evaluate(
      (el) =>
        (
          el.querySelector(".recharts-line-curve")?.getAttribute("d") ?? ""
        ).match(/[MLC]/g)?.length ?? 0,
    );
  const barCount = (i) => chart(i).locator(".recharts-bar-rectangle").count();
  const said = () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("*")]
          .filter((el) => el.children.length === 0)
          .map((el) => el.textContent)
          .find((t) => / = .* \/ /.test(t ?? "")) ?? null,
    );
  const marked = () =>
    pub.evaluate(() =>
      [...document.querySelectorAll("[data-sync-active]")].map(
        (el) => el.dataset.key,
      ),
    );
  const center = async (i, fx) => {
    await surface(i).scrollIntoViewIfNeeded();
    const box = await surface(i).boundingBox();
    return [box.x + box.width * fx, box.y + box.height * 0.45];
  };
  await pub.screenshot({ path: join(OUT, "publish-rest.png"), fullPage: true });
  check(
    "쉬는 글자 = 마지막 값",
    /2026-03-20 = .+ \/ 24/.test((await said()) ?? ""),
    await said(),
  );

  // 개요 → 상세 둘 (230px 끌기)
  {
    const [x, y] = await center(0, 0.2);
    await pub.mouse.move(x, y);
    await pub.mouse.down();
    await pub.mouse.move(x + 100, y, { steps: 4 });
    await pub.mouse.move(x + 230, y, { steps: 4 });
    await pub.mouse.up();
    await pub.waitForTimeout(600);
    const seen = [await linePoints(0), await linePoints(1), await barCount(2)];
    check(
      "개요 230px 끌기 → 상세 둘이 같은 구간",
      seen[0] === 24 && seen[1] > 5 && seen[1] < 20 && seen[2] === seen[1],
      seen,
    );
    check(
      "구간 상태의 글자",
      (await said())?.endsWith(`/ ${seen[1]}`),
      await said(),
    );
    await chart(0).screenshot({ path: join(OUT, "overview.png") });
    const handle = chart(0).locator('[data-chart-overview-handle="end"] input');
    await handle.focus();
    await pub.keyboard.press("ArrowRight");
    await pub.waitForTimeout(400);
    check(
      "손잡이 키보드 한 칸",
      (await linePoints(1)) === seen[1] + 1,
      await linePoints(1),
    );
    await surface(0).focus();
    await pub.keyboard.press("Escape");
    await pub.waitForTimeout(400);
    check("Escape 로 전체", (await linePoints(1)) === 24, await linePoints(1));
  }
  // 차트 ↔ 표
  {
    const [x, y] = await center(1, 0.5);
    await pub.mouse.move(x, y, { steps: 3 });
    await pub.waitForTimeout(500);
    const keys = await marked();
    const text = await said();
    const row = keys[0]
      ? await pub.locator(`[role="row"][data-key="${keys[0]}"]`).innerText()
      : "";
    check(
      "차트를 가리키면 같은 날의 표 행 하나",
      keys.length === 1 && text && row.includes(text.split(" = ")[0]),
      { keys, text, row },
    );
    const paint = await pub
      .locator(`[role="row"][data-key="${keys[0]}"]`)
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const other = await pub
      .locator(`[role="row"][data-key]:not([data-sync-active])`)
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    check("표시한 행의 바탕이 다르다", paint !== other, [paint, other]);
    await pub.screenshot({ path: join(OUT, "linked.png"), fullPage: true });
    await pub.locator('[role="row"][data-key="f3"]').hover();
    await pub.waitForTimeout(500);
    const guides = await pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")]
        .slice(0, 4)
        .map(
          (el) =>
            el.querySelector("[data-chart-interaction] text")?.textContent ??
            null,
        ),
    );
    check(
      "표 행을 가리키면 묶음의 차트 셋에 그날의 안내선",
      guides.slice(0, 3).every((t) => t?.includes("2026-02-27")) &&
        guides[3] === null,
      guides,
    );
    await pub.mouse.move(3, 3);
    await pub.waitForTimeout(400);
    check("떠나면 지워진다", (await marked()).length === 0, await marked());
  }
  // 도구 줄 · 휠
  {
    const tool = (name) =>
      chart(3).locator(`[data-chart-range-tool="${name}"]`);
    await tool("last-7").click();
    await pub.waitForTimeout(400);
    check(
      "최근 7일 (DST 와 무관하게 7점)",
      (await linePoints(3)) === 7,
      await linePoints(3),
    );
    await chart(3).screenshot({ path: join(OUT, "tools.png") });
    await tool("all").click();
    const [x, y] = await center(3, 0.5);
    const scroll = () => pub.evaluate(() => scrollY);
    await pub.evaluate(() => {
      window.__wheel = [];
      addEventListener("wheel", (e) => window.__wheel.push(e.defaultPrevented));
    });
    const prevented = () => pub.evaluate(() => window.__wheel.at(-1));
    await pub.mouse.move(x, y);
    await surface(3).focus();
    const top = await scroll();
    await pub.mouse.wheel(0, -40);
    await pub.waitForTimeout(400);
    check(
      "기본 휠은 페이지 것",
      (await prevented()) === false && (await linePoints(3)) === 24,
      [top, await scroll()],
    );
    const [x2, y2] = await center(3, 0.5);
    await pub.mouse.move(x2, y2);
    await pub.keyboard.down("Control");
    await pub.mouse.wheel(0, -120);
    await pub.keyboard.up("Control");
    await pub.waitForTimeout(500);
    const zoomed = await linePoints(3);
    check(
      "Ctrl + 휠은 차트를 확대",
      (await prevented()) === true && zoomed < 24,
      zoomed,
    );
    await tool("pan").click();
    const [px, py] = await center(3, 0.5);
    await pub.mouse.move(px, py);
    await pub.mouse.down();
    await pub.mouse.move(px + 160, py, { steps: 5 });
    await pub.mouse.up();
    await pub.waitForTimeout(400);
    check(
      "이동은 폭을 지킨다",
      (await linePoints(3)) === zoomed,
      await linePoints(3),
    );
  }
  // heatmap 가로 넘기기
  {
    const heat = chart(4);
    await heat.scrollIntoViewIfNeeded();
    const labels = () =>
      heat.evaluate((el) =>
        [...el.querySelectorAll("text")].map((t) => t.textContent),
      );
    const before = await labels();
    await heat.locator("[data-chart-window-n] input").first().focus();
    for (let i = 0; i < 4; i++) await pub.keyboard.press("ArrowRight");
    await pub.waitForTimeout(400);
    const after = await labels();
    const start = await heat
      .locator("[data-chart-window-n]")
      .getAttribute("data-chart-window-start");
    check(
      "heatmap — 열은 넘어가고 행 이름은 제자리",
      start === "4" &&
        before.includes("Engine") &&
        after.includes("Engine") &&
        JSON.stringify(before) !== JSON.stringify(after),
      { start },
    );
    const [bar, week] = await heat.evaluate((el) => [
      el.querySelector(".react-aria-SliderFill").getBoundingClientRect(),
      [...el.querySelectorAll("text")]
        .find((t) => t.textContent === "W7")
        .getBoundingClientRect(),
    ]);
    check(
      "창 막대가 열 이름을 덮지 않는다",
      bar.height <= 8 && bar.top >= week.bottom,
      [bar.height, bar.top - week.bottom],
    );
    const start0 = () =>
      heat
        .locator("[data-chart-window-n]")
        .getAttribute("data-chart-window-start");
    const x = (bar.left + bar.right) / 2;
    const y = bar.bottom + 6;
    await pub.mouse.move(x, y);
    await pub.mouse.down();
    await pub.mouse.move(x + 80, y, { steps: 4 });
    await pub.mouse.up();
    await pub.waitForTimeout(300);
    check(
      "막대 밖을 끌어도 창이 옮겨진다",
      Number(await start0()) > 4,
      await start0(),
    );
    await heat.screenshot({ path: join(OUT, "heat.png") });
  }
  check("콘솔 · 페이지 오류 0", errors.length === 0, errors.slice(0, 5));
} catch (error) {
  check("run", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  writeFileSync(
    join(OUT, "report.json"),
    JSON.stringify({ checks, errors }, null, 2),
  );
  await browser.close();
  const failed = checks.filter((c) => !c.ok).length;
  console.log(`합계 ${checks.length - failed}/${checks.length}`);
  process.exit(failed ? 1 : 0);
}
