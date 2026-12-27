#!/usr/bin/env node
// adr352-phase7-live.mjs — ADR-352 Phase 7 live: 프리셋 갤러리 (그림 · 고르기 · 다시 고르기 · 못 고르는 이유 · 되돌리기), 패널의 새
// 칸, 복사 · 붙여넣기, 카드 조립 3건 (차트 카드 + 기간 + KPI + 표 · 스파크라인 지표 · 탭) 을 실제 팔레트 · 패널 · Publish 에서 한다.
// 사용: BUILDER_URL=http://localhost:5174 ADR352_AUTH_STATE=<file> node apps/builder/scripts/adr352-phase7-live.mjs --out <dir>
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const at = process.argv.indexOf("--out");
const OUT = resolve(
  at >= 0 ? process.argv[at + 1] : ".agent/runs/adr352-phase7",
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
    `${ok ? "PASS" : "FAIL"} ${name} ${JSON.stringify(detail ?? "").slice(0, 400)}`,
  );
};
const DAY = 86_400_000;
const dayOf = (i) =>
  new Date(Date.UTC(2026, 5, 1) + i * DAY).toISOString().slice(0, 10);
const FLIGHTS = Array.from({ length: 30 }, (_, i) => ({
  id: `f${i + 1}`,
  name: dayOf(i),
  type: i % 2 ? "Night" : "Day",
  status: "Done",
  day: dayOf(i),
  hours: 4 + ((i * 7) % 9),
  sorties: 2 + (i % 5),
}));

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    storageState: loadStorageState(auth, new URL(url).origin),
    viewport: { width: 1680, height: 1050 },
    locale: "en-US",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(`builder: ${e}`));
  await page.goto(`${url}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  const nameBox = page.getByRole("textbox", { name: /project name/i });
  await nameBox.waitFor();
  await nameBox.fill("zz-adr352-phase7");
  await nameBox.press("Enter");
  await page.waitForURL(/\/builder\//, { waitUntil: "commit" });
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1000);
  const search = page.getByRole("searchbox", { name: "Search components" });
  if (!(await search.isVisible().catch(() => false)))
    await page.keyboard.press("Alt+Digit2");
  await search.waitFor();

  const records = () =>
    page.evaluate(() => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return [...ws.root.domInputs.values()].map((r) => ({
        id: r.id,
        src: r.sourceId,
        type: ws.root.typeOf(r),
        parent: r.parentId,
      }));
    });
  const select = (id) =>
    page.evaluate(
      (id) =>
        window.__COMPOSITION_CATALOG__.workspace.selectRecords(id ? [id] : []),
      id,
    );
  /** 팔레트를 눌러 고른 요소에 넣는다. */
  const insert = async (label, parent) => {
    await select(parent);
    const before = new Set((await records()).map((r) => r.id));
    await search.fill(label);
    await page.waitForTimeout(250);
    await page
      .locator("button.list-item")
      .filter({ hasText: new RegExp(`^${label}$`, "i") })
      .first()
      .click();
    await page.waitForFunction(
      (n) => window.__COMPOSITION_CATALOG__.workspace.root.domInputs.size > n,
      before.size,
    );
    await page.waitForTimeout(400);
    return (await records()).filter((r) => !before.has(r.id));
  };
  const write = async (id, fields) => {
    await select(id);
    await page.evaluate((fields) => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      const wrap = (o) =>
        o &&
        Object.fromEntries(
          Object.entries(o).map(([k, v]) => [k, { kind: "set", value: v }]),
        );
      ws.execute(
        commands.setFields({
          targets: ws.session
            .getSnapshot()
            .selection.map((item) => item.target),
          breakpoint: ws.session.getSnapshot().breakpoint,
          props: wrap(fields.props),
          sizing: wrap(fields.sizing),
          layout: wrap(fields.layout),
          visual: wrap(fields.visual),
        }),
      );
    }, fields);
    await select(null);
  };
  const remove = async (id) => {
    await select(id);
    await page.evaluate(() => {
      const { workspace: ws, commands } = window.__COMPOSITION_CATALOG__;
      ws.execute(
        commands.removeTargets({
          targets: ws.session
            .getSnapshot()
            .selection.map((item) => item.target),
          newId: ws.newId,
        }),
      );
    });
    await page.waitForTimeout(250);
  };
  const propsOf = (id) =>
    page.evaluate((id) => {
      const ws = window.__COMPOSITION_CATALOG__.workspace;
      return JSON.parse(JSON.stringify(ws.root.domInputs.get(id).props));
    }, id);

  // ── 1. 프리셋 갤러리
  const [bar] = (await insert("bar chart", null)).filter(
    (r) => r.type === "Chart",
  );
  await select(bar.id);
  await page
    .getByRole("button", { name: /^Design/ })
    .first()
    .click();
  const panel = page.locator('.panel-wrapper[data-panel="properties"]');
  const openSections = async () => {
    for (const section of await panel.locator(".section-trigger").all())
      if ((await section.getAttribute("aria-expanded")) === "false")
        await section.click();
  };
  await openSections();
  const gallery = async () => {
    await panel
      .getByRole("button", { name: /preset/i })
      .first()
      .click();
    const box = page.locator(".chart-preset-grid");
    await box.waitFor();
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll(".chart-preset-grid svg")].every(
          (svg) => svg.querySelectorAll("path, rect, line").length > 0,
        ),
      null,
      { timeout: 8000 },
    );
    return box;
  };
  {
    const box = await gallery();
    await page.waitForTimeout(300);
    const cards = await box.evaluate((el) =>
      [...el.querySelectorAll("[role=option]")].map((card) => ({
        name: card.querySelector("[slot=label]")?.textContent,
        note: card.querySelector("[slot=description]")?.textContent ?? "",
        chosen: card.getAttribute("aria-selected") === "true",
        off: card.getAttribute("aria-disabled") === "true",
        // 그린 도형이 색을 가졌는가 (변수가 비면 currentColor 하나로 칠해진다).
        fills: new Set(
          [...card.querySelectorAll("svg path, svg rect")].map(
            (m) => getComputedStyle(m).fill,
          ),
        ).size,
        box: card.querySelector("svg").getBoundingClientRect().width,
      })),
    );
    check(
      "갤러리 — 프리셋마다 그림 · 이름, 지금 것이 골라져 있다",
      cards.length >= 4 &&
        cards.every((c) => c.name && c.box > 80) &&
        cards.filter((c) => c.chosen).length === 1 &&
        cards.some((c) => c.fills > 1),
      cards,
    );
    await page.screenshot({ path: join(OUT, "presets.png") });
    await box.getByRole("option", { name: "Stacked", exact: true }).click();
    await page.waitForTimeout(400);
    check(
      "프리셋을 고르면 문서에 적히고 닫힌다",
      (await propsOf(bar.id)).stackType === "stacked" &&
        !(await page.locator(".chart-preset-grid").isVisible()),
      (await propsOf(bar.id)).stackType,
    );
    const before = await propsOf(bar.id);
    // 직접 고친 뒤 같은 프리셋을 다시 고르면 그 프리셋으로 돌아간다. 관련 없는 설정은 남는다.
    await write(bar.id, {
      props: { stackType: "dodged", valueMax: 900, showLegend: true },
    });
    await select(bar.id);
    await openSections();
    const custom = await gallery();
    check(
      "직접 고치면 고른 프리셋이 없거나 다른 것이다",
      !(await custom
        .getByRole("option", { name: "Stacked", exact: true })
        .getAttribute("aria-selected")
        .then((v) => v === "true")),
    );
    await custom.getByRole("option", { name: "Stacked", exact: true }).click();
    await page.waitForTimeout(400);
    const after = await propsOf(bar.id);
    check(
      "다시 골라도 데이터 · 관련 없는 설정은 그대로",
      after.stackType === "stacked" &&
        after.valueMax === 900 &&
        JSON.stringify(after.data) === JSON.stringify(before.data),
      [after.stackType, after.valueMax],
    );
  }
  {
    // 값 필드가 없는 데이터에서는 못 고르고, 이유를 말한다.
    await write(bar.id, {
      props: { data: [{ label: "A" }, { label: "B" }], dimension: "label" },
    });
    await select(bar.id);
    await openSections();
    const box = await gallery().catch(() => page.locator(".chart-preset-grid"));
    const notes = await box
      .locator("[role=option][aria-disabled=true] [slot=description]")
      .allTextContents();
    check(
      "필요한 필드가 없으면 못 고르고 이유가 보인다",
      notes.length > 0 && notes.every((t) => /^Needs \S/.test(t)),
      notes,
    );
    await page.screenshot({ path: join(OUT, "presets-needs.png") });
    await page.keyboard.press("Escape");
  }
  await remove(bar.id);

  // ── 2. 패널의 새 칸 — 적으면 문서에 적히고 Canvas 가 따라온다
  {
    const [ring] = (await insert("radial chart", null)).filter(
      (r) => r.type === "Chart",
    );
    await write(ring.id, {
      props: { showTotal: true, startAngle: -90, endAngle: 90 },
      sizing: { width: 420, height: 260 },
    });
    await select(ring.id);
    await openSections();
    for (const [label, text] of [
      ["Center Label", "flight hours"],
      ["Center Note", "June 2026"],
    ]) {
      const field = panel.getByRole("textbox", { name: label }).first();
      await field.scrollIntoViewIfNeeded();
      await field.fill(text);
      await field.press("Enter");
    }
    await page.waitForTimeout(400);
    const own = await propsOf(ring.id);
    check(
      "패널 — 가운데 글자 두 줄",
      own.centerLabel === "flight hours" && own.centerNote === "June 2026",
      [own.centerLabel, own.centerNote],
    );
    await page.screenshot({ path: join(OUT, "radial-canvas.png") });

    // 복사 · 붙여넣기 — 새 설정까지 같은 차트가 하나 더.
    await select(ring.id);
    await page
      .locator("canvas")
      .first()
      .focus()
      .catch(() => undefined);
    const count = (await records()).filter((r) => r.type === "Chart").length;
    await page.keyboard.press("ControlOrMeta+c");
    await page.waitForTimeout(300);
    await page.keyboard.press("ControlOrMeta+v");
    await page.waitForTimeout(700);
    const charts = (await records()).filter((r) => r.type === "Chart");
    const twin = charts.find((r) => r.id !== ring.id);
    const strip = ({ id: _id, ...rest }) => rest;
    check(
      "복사 · 붙여넣기 — 설정이 같다",
      charts.length === count + 1 &&
        twin &&
        JSON.stringify(strip(await propsOf(twin.id))) ===
          JSON.stringify(strip(own)),
      charts.length,
    );
    for (const chart of charts) await remove(chart.id);
  }

  // ── 3. 카드 조립 — 기존 삽입 명령만
  await page.evaluate((rows) => {
    const { workspace: ws, commands: c } = window.__COMPOSITION_CATALOG__;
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
              {
                id: "f-sorties",
                key: "sorties",
                type: "number",
                label: "Sorties",
              },
            ],
            mockData: rows,
            useMockData: true,
          },
        ],
      }),
    );
  }, FLIGHTS);
  const bind = (id) =>
    page.evaluate((id) => {
      const { workspace: ws, binding } = window.__COMPOSITION_CATALOG__;
      ws.selectRecords([id]);
      const targets = ws.session
        .getSnapshot()
        .selection.map((item) => item.target);
      ws.execute(
        binding.catalogBindingCommand(
          targets,
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "flights",
            name: "Flights",
          }),
        ),
      );
      ws.selectRecords([]);
    }, id);
  const bare = {
    borderWidth: 0,
    paddingTop: 0,
    paddingRight: 0,
    paddingBottom: 0,
    paddingLeft: 0,
    backgroundColor: "transparent",
  };
  const card = async (title, width) => {
    const added = await insert("card", null);
    const of = (type) => added.filter((r) => r.type === type);
    const content = of("Content")[0];
    const texts = added.filter(
      (r) => r.type === "Text" && r.parent === content.id,
    );
    for (const gone of [of("CardPreview")[0], of("Button")[0], texts[1]].filter(
      Boolean,
    ))
      await remove(gone.id);
    await write(of("Card")[0].id, { sizing: { width } });
    await write(texts[0].id, { props: { children: title } });
    return { root: of("Card")[0], content };
  };
  const chartIn = async (label, parent, props, size) => {
    const chart = (await insert(label, parent)).find((r) => r.type === "Chart");
    await bind(chart.id);
    await write(chart.id, {
      props: { isAnimationActive: false, ...props },
      visual: bare,
      sizing: size,
    });
    return chart;
  };
  // (1) 차트 카드 + 기간 + KPI + 표
  const main = await card("Flight hours", 640);
  const kpi = (await insert("text", main.content.id)).find(
    (r) => r.type === "Text",
  );
  await write(kpi.id, {
    props: { children: "{{ hovered.value }} h · {{ span.count }} days" },
    visual: { fontSize: 24, fontWeight: 700 },
  });
  const trend = await chartIn(
    "line chart",
    main.content.id,
    {
      dimension: "day",
      metric: "hours",
      color: "",
      dimensionScale: "time",
      showLegend: false,
      zoomControls: true,
      rangePresets: ["7", "14"],
      brush: "zoom",
      syncId: "ops",
    },
    { height: 240 },
  );
  const table = (await insert("table", main.content.id)).find(
    (r) => r.type === "Table",
  );
  await bind(table.id);
  await write(table.id, {
    props: { syncId: "ops" },
    sizing: { height: 260 },
  });
  await page.evaluate(async (src) => {
    const { workspace: ws } = window.__COMPOSITION_CATALOG__;
    const path =
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter(
          (entry) =>
            new URL(entry).pathname ===
            "/src/builder/catalogRuntime/stateVariables.ts",
        )
        .at(-1) ?? "/src/builder/catalogRuntime/stateVariables.ts";
    const { catalogVariableCommands: v } = await import(path);
    const graph = ws.runtime.graph;
    const pageId = graph.getEntry(graph.projectId).pageIds[0];
    for (const [prop, name] of [
      ["activeValue", "hovered"],
      ["visibleRange", "span"],
    ])
      ws.execute(
        v.nameSource(
          pageId,
          src,
          { prop, type: "object" },
          undefined,
          name,
          ws.newId,
        ),
      );
  }, trend.src);
  // (2) 스파크라인 지표
  const stat = await card("Sorties", 300);
  const spark = await chartIn(
    "sparkline",
    stat.content.id,
    { dimension: "day", metric: "sorties", color: "", trendColor: true },
    { height: 90 },
  );
  // (3) 탭마다 차트
  const tabbed = await card("By measure", 480);
  const tabs = await insert("tabs", tabbed.content.id);
  const panels = tabs.filter((r) => r.type === "TabPanel");
  const inTabs = [];
  for (const [i, metric] of ["hours", "sorties"].entries())
    if (panels[i])
      inTabs.push(
        await chartIn(
          "area chart",
          panels[i].id,
          { dimension: "day", metric, color: "", showLegend: false },
          { height: 200 },
        ),
      );
  check("조립 — 카드 셋 · 차트 넷 · 표 하나", inTabs.length === 2, {
    trend: trend.src,
    spark: spark.src,
    tabs: panels.length,
  });
  await select(null);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(OUT, "assembly-canvas.png") });
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForFunction(() => window.__COMPOSITION_CATALOG__?.canvas);
  await page.waitForTimeout(1500);

  const opened = context.waitForEvent("page");
  await page
    .getByRole("button", { name: /^(Preview|미리보기)$/ })
    .first()
    .click();
  const pub = await opened;
  pub.setDefaultTimeout(10000);
  pub.on("pageerror", (e) => errors.push(`publish: ${e}`));
  pub.on("console", (m) => {
    if (m.type() === "error") errors.push(`publish console: ${m.text()}`);
  });
  await pub.waitForFunction(
    () =>
      document.querySelectorAll(".react-aria-Card").length === 3 &&
      document.querySelectorAll('[role="row"][data-key]').length > 3 &&
      document.querySelectorAll(".react-aria-Chart svg path").length > 3,
  );
  await pub.waitForTimeout(1000);
  await pub.screenshot({ path: join(OUT, "assembly.png"), fullPage: true });
  const cards = pub.locator(".react-aria-Card");
  const line = cards.nth(0).locator(".react-aria-Chart");
  const points = () =>
    line.evaluate(
      (el) =>
        (
          el.querySelector(".recharts-line-curve")?.getAttribute("d") ?? ""
        ).match(/[MLC]/g)?.length ?? 0,
    );
  const kpiText = () =>
    cards
      .nth(0)
      .evaluate((el) => /(\S+) h · (\d+) days/.exec(el.innerText)?.[0] ?? "");
  check(
    "KPI — 쉬는 값과 전체 기간",
    (await kpiText()) === `${FLIGHTS.at(-1).hours} h · 30 days`,
    await kpiText(),
  );
  await line.locator('[data-chart-range-tool="last-7"]').click();
  await pub.waitForTimeout(500);
  check(
    "기간을 고르면 차트와 KPI 가 같이 바뀐다",
    (await points()) === 7 && /· 7 days/.test(await kpiText()),
    [await points(), await kpiText()],
  );
  {
    const box = await line.locator("[data-chart-targets]").boundingBox();
    await pub.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5, {
      steps: 3,
    });
    await pub.waitForTimeout(400);
    const text = await kpiText();
    const marked = await pub.evaluate(
      () => document.querySelector("[data-sync-active]")?.innerText ?? "",
    );
    const hours = FLIGHTS.find((r) => marked.includes(r.day))?.hours;
    check(
      "가리킨 날 — KPI 와 표의 행이 같은 자료",
      hours !== undefined && text.startsWith(`${hours} h`),
      { text, marked },
    );
    await pub.screenshot({ path: join(OUT, "assembly-hover.png") });
    await pub.mouse.move(2, 2);
  }
  const drawn = (i) =>
    cards
      .nth(i)
      .locator(".react-aria-Chart")
      .first()
      .evaluate((el) => ({
        w: el.getBoundingClientRect().width,
        d: [...el.querySelectorAll("svg path")]
          .map((p) => p.getAttribute("d") ?? "")
          .join().length,
      }));
  check("스파크라인 카드", (await drawn(1)).d > 50, await drawn(1));
  const first = await drawn(2);
  await cards.nth(2).getByRole("tab").nth(1).click();
  await pub.waitForTimeout(700);
  const second = await drawn(2);
  check(
    "탭을 바꾸면 다른 지표의 차트가 제 크기로 그려진다",
    first.d > 100 && second.d > 100 && second.w > 200 && second.d !== first.d,
    [first, second],
  );
  await cards.nth(2).screenshot({ path: join(OUT, "assembly-tabs.png") });
  const over = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Card")].flatMap((card) => {
      const edge = card.getBoundingClientRect();
      return [...card.querySelectorAll(".react-aria-Chart, [role=grid]")]
        .map((el) => el.getBoundingClientRect())
        .filter((b) => b.right > edge.right + 0.5 || b.left < edge.left - 0.5)
        .map((b) => [b.left, b.right, edge.left, edge.right]);
    }),
  );
  check("카드 밖으로 넘친 차트 · 표 없음", over.length === 0, over);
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
