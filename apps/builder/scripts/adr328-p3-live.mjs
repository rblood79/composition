#!/usr/bin/env node
// ADR-328 Phase 3 live — 직교 레이어의 DOM 경로가 실제 Builder → Publish 에서 돈다 (scene host · 창 Slider · 선택 왕복).
//   Users (6 행: id u1..u6 · name · score 10..60 · target 60..10) · Wide (200 행: name c0..c199 · v · w).
//   1. Publish — 레이어가 있는 직교 Chart 셋을 scene host 가 그린다 (`[data-chart-family]`).
//   2. 점 선택 → 변수 → Table: bar + scatter 레이어 (single) onSelectionChange → pick = !item.keys.id,
//      pickName = !item.keys.name — User 3 의 target 점을 누르면 두 Table 이 User 3 한 행 (점의 항목 = 원본 행, §6.2).
//   3. base 막대 선택 → pickName (기존 327 항목 — name) → Table 이 User 5 한 행.
//   4. hover — 점 위는 레이어 이름 (Target).
//   5. 창 Slider — 200 범주 bar + line 레이어: 시작 thumb 을 끝까지 → 마지막 범주 c199, 레이어 선도 같이.
//   6. Table 선택 → 변수 → Chart: row = !event.keys (원본 행 key) 를 따르는 bar + scatter 레이어 — User 5 행을 누르면
//      그 행의 점 하나가 고른 option (aria-selected) · 나머지 표식은 neutral.
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr328-p3-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr328-p3-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1200)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(`${REPO}/apps/builder/scripts/.auth-session.json`, "utf8"),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: process.argv.includes("--headless"),
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1400, height: 1000 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr328 p3 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const setup = await page.evaluate(async () => {
    const {
      workspace: ws,
      commands: c,
      palette,
      binding,
    } = window.__COMPOSITION_CATALOG__;
    const loaded = (pattern, fallback) =>
      performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((entry) => pattern.test(new URL(entry).pathname))
        .at(-1) ?? fallback;
    const ix = await import(
      loaded(
        /catalogRuntime\/interactions\.ts$/,
        "/src/builder/catalogRuntime/interactions.ts",
      )
    );
    const follow = await import(
      loaded(
        /catalogRuntime\/propFollow\.ts$/,
        "/src/builder/catalogRuntime/propFollow.ts",
      )
    );
    const views = await import(
      loaded(
        /catalogRuntime\/viewAuthoring\.ts$/,
        "/src/builder/catalogRuntime/viewAuthoring.ts",
      )
    );
    const set = (value) => ({ kind: "set", value });
    const schema = [
      { id: "f-id", key: "id", type: "string" },
      { id: "f-name", key: "name", type: "string", label: "Name" },
      { id: "f-score", key: "score", type: "number", label: "Score" },
      { id: "f-target", key: "target", type: "number", label: "Target" },
    ];
    ws.execute(
      c.setDataEntries({
        puts: [
          {
            kind: "collection",
            id: "data:collection:users",
            name: "Users",
            schema,
            mockData: Array.from({ length: 6 }, (_, i) => ({
              id: `u${i + 1}`,
              name: `User ${i + 1}`,
              score: (i + 1) * 10,
              target: 70 - (i + 1) * 10,
            })),
            useMockData: true,
          },
          {
            kind: "collection",
            id: "data:collection:wide",
            name: "Wide",
            schema: [
              { id: "w-id", key: "id", type: "string" },
              { id: "w-name", key: "name", type: "string", label: "Name" },
              { id: "w-v", key: "v", type: "number", label: "V" },
              { id: "w-w", key: "w", type: "number", label: "W" },
            ],
            mockData: Array.from({ length: 200 }, (_, i) => ({
              id: `w${i}`,
              name: `c${i}`,
              v: 10 + (i % 7),
              w: 5 + (i % 5),
            })),
            useMockData: true,
          },
        ],
      }),
    );
    const graph = () => ws.runtime.graph;
    const pageId = graph().getEntry(graph().projectId).pageIds[0];
    const body = graph().getEntry(pageId).children[0];
    const insert = (id, type) =>
      ws.execute(
        c.insertNodes({
          parent: { kind: "node", id: body },
          entries: [
            {
              kind: "node",
              id,
              definitionId: palette.catalogPaletteDefinitionId(
                graph().library,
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
    const bind = (id, collectionId = "users", name = "Users") =>
      ws.execute(
        binding.catalogBindingCommand(
          [{ kind: "node", id }],
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId,
            name,
          }),
        ),
      );
    const accepted = [];
    const props = (id, values) => {
      try {
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(values).map(([k, v]) => [k, set(v)]),
            ),
          }),
        );
        accepted.push([id, true]);
      } catch (e) {
        accepted.push([id, String(e?.code ?? e?.message ?? e).slice(0, 80)]);
      }
    };
    const variable = (name) => {
      const id = `project:stateVariable:${name}`;
      ws.execute(
        c.addRecord({
          entry: {
            kind: "stateVariable",
            id,
            ownerId: pageId,
            name,
            valueType: "string",
            defaultValue: "",
          },
        }),
      );
      return id;
    };
    const rule = (ownerId, trigger, actions) => {
      const owner = { ownerId };
      ws.execute(
        ix.catalogInteractionsCommand(
          owner,
          [ix.catalogNewInteraction(owner, trigger, actions[0], ws.newId)].map(
            (r) => ({ ...r, actions }),
          ),
          "Rules",
        ),
      );
    };
    const filterBy = (listId, key, variableId) => {
      const f = schema.find((s) => s.key === key);
      const { command } = views.catalogStaticConditionCommand(
        graph(),
        { listId, field: { id: f.id, key: f.key, type: f.type }, op: "equals" },
        ws.newId,
      );
      ws.execute(command);
      const items = graph().getEntry(listId).binding.view.where.items;
      ws.execute(
        views.catalogEditFilterCondition(graph(), listId, items.at(-1).id, {
          value: `!var.${variableId}`,
          skip: "",
        }),
      );
    };
    const ids = {
      PICK: "project:node:p3-pick",
      T_ID: "project:node:p3-table-id",
      T_NAME: "project:node:p3-table-name",
      WIN: "project:node:p3-window",
      T_ROW: "project:node:p3-table-row",
      FOLLOW: "project:node:p3-follow",
    };
    const pick = variable("pick");
    const pickName = variable("pickName");
    const row = variable("row");
    const POINT = [
      {
        id: "L1",
        type: "scatter",
        value: "target",
        label: "Target",
        dotRadius: 6,
      },
    ];
    // 2 · 3 · 4.
    insert(ids.PICK, "Chart");
    bind(ids.PICK);
    props(ids.PICK, {
      chartType: "bar",
      dimension: "name",
      metric: "score",
      color: "",
      showTooltip: true,
      selectionMode: "single",
      layers: POINT,
    });
    rule(ids.PICK, "onSelectionChange", [
      {
        opcode: "setState",
        variableId: pick,
        op: "set",
        value: "!item.keys.id",
      },
      {
        opcode: "setState",
        variableId: pickName,
        op: "set",
        value: "!item.keys.name",
      },
    ]);
    insert(ids.T_ID, "Table");
    bind(ids.T_ID);
    filterBy(ids.T_ID, "id", pick);
    insert(ids.T_NAME, "Table");
    bind(ids.T_NAME);
    filterBy(ids.T_NAME, "name", pickName);
    // 5.
    insert(ids.WIN, "Chart");
    bind(ids.WIN, "wide", "Wide");
    props(ids.WIN, {
      chartType: "bar",
      dimension: "name",
      metric: "v",
      color: "",
      budgetOverflow: "window",
      layers: [{ id: "L1", type: "line", value: "w", label: "W" }],
    });
    // 6.
    insert(ids.T_ROW, "Table");
    bind(ids.T_ROW);
    props(ids.T_ROW, { selectionMode: "single" });
    rule(ids.T_ROW, "onSelectionChange", [
      { opcode: "setState", variableId: row, op: "set", value: "!event.keys" },
    ]);
    insert(ids.FOLLOW, "Chart");
    bind(ids.FOLLOW);
    props(ids.FOLLOW, {
      chartType: "bar",
      dimension: "name",
      metric: "score",
      color: "",
      selectionMode: "single",
      layers: POINT,
    });
    ws.execute(
      follow.catalogPropFollowCommand(graph(), ids.FOLLOW, "selectedKeys", {
        prop: "selectedKeys",
        kind: "variable",
        variableId: row,
      }),
    );
    ws.selectRecords([]);
    await new Promise((r) => setTimeout(r, 1500));
    const charts = [...ws.root.domInputs.values()].filter(
      (r) => ws.root.typeOf(r) === "Chart",
    );
    return {
      accepted,
      charts: charts.map((r) => ({
        id: r.sourceId,
        layers: r.props?.layers?.length ?? null,
        width: ws.root.getGeometry([r.id]).get(r.id)?.width ?? 0,
      })),
    };
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${OUT}/0-canvas.png` });
  record(
    "0. builder — charts take `layers` · selection props and draw",
    setup.accepted.every(([, v]) => v === true) &&
      setup.charts.length === 3 &&
      setup.charts.every((c) => c.layers === 1 && c.width > 0) &&
      errors.length === 0,
    setup,
  );

  const popup = context.waitForEvent("page", { timeout: 30000 });
  await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .find((b) =>
        ["Preview", "미리보기"].includes(b.getAttribute("aria-label")),
      )
      ?.click(),
  );
  const pub = await popup;
  pub.on("pageerror", (e) => errors.push(`publish: ${e.message}`));
  await pub.bringToFront();
  await pub.waitForURL((url) => String(url) !== "about:blank", {
    timeout: 30000,
  });
  await pub.waitForFunction(
    () =>
      document.querySelectorAll(".react-aria-Chart [data-chart-family]")
        .length >= 3,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const CHART = { pick: 0, win: 1, follow: 2 };
  const plot = (i) => pub.locator("[data-chart-targets]").nth(i);
  const hosts = await pub.evaluate(() =>
    [...document.querySelectorAll(".react-aria-Chart")].map((el) => ({
      family: el.querySelector("[data-chart-family]")?.dataset.chartFamily,
      marks: Number(
        el.querySelector("[data-chart-family]")?.dataset.chartMarkCount ?? 0,
      ),
      recharts: el.querySelectorAll(".recharts-bar-rectangle").length,
    })),
  );
  await pub.screenshot({ path: `${OUT}/1-publish.png`, fullPage: true });
  record(
    "1. publish — three layered cartesian charts drawn by the scene host",
    hosts.length === 3 &&
      hosts.every((h) => h.family === "bar" && h.marks > 4 && h.recharts === 0),
    hosts,
  );

  /** i 번째 Chart 의 레이어 점 (색 자리 2 의 원) 가운데 — x 순서. */
  const dots = (i) =>
    plot(i).evaluate((el) => {
      el.scrollIntoView({ block: "center" });
      const out = [];
      for (const path of el.querySelectorAll("[data-chart-family] path")) {
        const d = path.getAttribute("d") ?? "";
        if (!/a/i.test(d)) continue;
        for (const sub of d.split(/(?=M)/)) {
          const probe = path.cloneNode(false);
          probe.setAttribute("d", sub);
          path.parentNode.append(probe);
          const r = probe.getBoundingClientRect();
          probe.remove();
          if (Math.abs(r.width - 12) < 1 && Math.abs(r.height - 12) < 1)
            out.push({
              x: r.x + r.width / 2,
              y: r.y + r.height / 2,
              fill: path.getAttribute("fill") ?? "",
            });
        }
      }
      return out.sort((a, b) => a.x - b.x);
    });
  const tableRows = (n) =>
    pub.evaluate((n) => {
      const table = document.querySelectorAll('[role="grid"]')[n];
      return table
        ? [
            ...table.querySelectorAll(
              'tbody [role="row"], [role="rowgroup"] [role="row"]',
            ),
          ]
            .map((r) => r.textContent)
            .filter((t) => /User/.test(t))
        : null;
    }, n);

  // 4. hover — 점 위.
  const pickDots = await dots(CHART.pick);
  await pub.mouse.move(pickDots[2].x, pickDots[2].y);
  await pub.waitForTimeout(500);
  const tip = await pub.evaluate(
    () => document.querySelector(".react-aria-Chart-tooltip")?.textContent,
  );
  record(
    "4. hover on a layer point — the layer's name · value",
    /Target/.test(tip ?? "") && /40/.test(tip ?? ""),
    { tip },
  );

  // 2. 점 → Table.
  await pub.mouse.click(pickDots[2].x, pickDots[2].y);
  await pub.waitForTimeout(900);
  const idRows = await tableRows(0);
  const nameRows = await tableRows(1);
  const afterDot = await dots(CHART.pick);
  await pub.screenshot({ path: `${OUT}/2-point.png`, fullPage: true });
  record(
    "2. layer point selection → !item.keys.id · name (source row) → two Tables show User 3",
    idRows?.length === 1 &&
      /User 3/.test(idRows[0]) &&
      nameRows?.length === 1 &&
      /User 3/.test(nameRows[0]) &&
      afterDot.filter((d) => !d.fill.includes("--chart-others")).length === 1,
    { idRows, nameRows, fills: afterDot.map((d) => d.fill) },
  );

  // 3. base 막대 (User 5 — 점 아래, 막대 밑동).
  const barAt = await plot(CHART.pick).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { bottom: r.bottom };
  });
  const five = afterDot[4];
  const axisY = await plot(CHART.pick).evaluate((el) => {
    // 가장 아래 막대 변 = 값 0 의 자리.
    let bottom = 0;
    for (const path of el.querySelectorAll("[data-chart-family] path")) {
      const f = path.getAttribute("fill") ?? "";
      if (!f.startsWith("url(") && !f.includes("--chart-series-1")) continue;
      bottom = Math.max(bottom, path.getBoundingClientRect().bottom);
    }
    return bottom;
  });
  await pub.mouse.click(five.x, axisY - 6);
  await pub.waitForTimeout(900);
  const nameRows5 = await tableRows(1);
  record(
    "3. base bar selection → !item.keys.name (the group item) → Table shows User 5",
    nameRows5?.length === 1 && /User 5/.test(nameRows5[0]),
    { nameRows5, idRows: await tableRows(0), barAt, axisY },
  );

  // 5. 창 Slider.
  const win = await plot(CHART.win).evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const chart = el.closest(".react-aria-Chart");
    const texts = [...chart.querySelectorAll("[data-chart-family] text")].map(
      (t) => t.textContent,
    );
    const thumbs = chart.querySelectorAll(".react-aria-SliderThumb input");
    thumbs[0]?.focus();
    return {
      texts: texts.filter((t) => /^c\d+$/.test(t)),
      thumbs: thumbs.length,
    };
  });
  for (let k = 0; k < 8; k++) {
    await pub.keyboard.press("End");
    await pub.waitForTimeout(250);
  }
  const winEnd = await plot(CHART.win).evaluate((el) => {
    const chart = el.closest(".react-aria-Chart");
    const texts = [...chart.querySelectorAll("[data-chart-family] text")]
      .map((t) => t.textContent)
      .filter((t) => /^c\d+$/.test(t));
    const line = [...chart.querySelectorAll("[data-chart-family] path")].find(
      (p) => (p.getAttribute("stroke") ?? "").includes("--chart-series-2"),
    );
    const bars = [...chart.querySelectorAll("[data-chart-family] path")]
      .filter((p) => (p.getAttribute("fill") ?? "").startsWith("url("))
      .map((p) => p.getBoundingClientRect());
    const lineBox = line?.getBoundingClientRect();
    return {
      texts,
      slider: chart
        .querySelector("[data-chart-window-start]")
        ?.getAttribute("data-chart-window-end"),
      line: lineBox ? { left: lineBox.left, right: lineBox.right } : null,
      barsLeft: Math.min(...bars.map((b) => b.left + b.width / 2)),
      barsRight: Math.max(...bars.map((b) => b.left + b.width / 2)),
    };
  });
  await pub.screenshot({ path: `${OUT}/5-window.png`, fullPage: true });
  record(
    "5. window Slider to the end — base and layer both reach the last category (c199)",
    win.thumbs === 2 &&
      win.texts.includes("c0") &&
      !winEnd.texts.includes("c0") &&
      winEnd.slider === "200" &&
      winEnd.line !== null &&
      Math.abs(winEnd.line.left - winEnd.barsLeft) < 1.5 &&
      Math.abs(winEnd.line.right - winEnd.barsRight) < 1.5,
    { before: win, after: winEnd },
  );

  // 6. Table 행 → Chart.
  const rowBox = await pub.evaluate(() => {
    const table = document.querySelectorAll('[role="grid"]')[2];
    const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
      r.textContent.includes("User 5"),
    );
    row.scrollIntoView({ block: "center" });
    const cell =
      row.querySelector('[role="gridcell"], [role="rowheader"]') ?? row;
    const r = cell.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await pub.mouse.click(rowBox.x, rowBox.y);
  await pub.waitForTimeout(1000);
  const followed = await plot(CHART.follow).evaluate((el) => ({
    selected: [
      ...el.querySelectorAll('[role="option"][aria-selected="true"]'),
    ].map((o) => o.textContent),
    neutral: [...el.querySelectorAll("[data-chart-family] [fill]")].filter(
      (m) => (m.getAttribute("fill") ?? "").includes("--chart-others"),
    ).length,
  }));
  const followDots = await dots(CHART.follow);
  await pub.screenshot({ path: `${OUT}/6-follow.png`, fullPage: true });
  record(
    "6. Table row → !event.keys (source row key) → the row's layer point is selected (paint · aria-selected)",
    followed.selected.length === 1 &&
      /Target/.test(followed.selected[0]) &&
      followed.neutral > 0 &&
      followDots.filter((d) => !d.fill.includes("--chart-others")).length ===
        1 &&
      Math.abs(
        followDots.find((d) => !d.fill.includes("--chart-others")).x -
          followDots[4].x,
      ) < 1,
    { followed, fills: followDots.map((d) => d.fill) },
  );
  record("E. no page errors", errors.length === 0, errors);
} catch (error) {
  record("X. script error", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  writeFileSync(`${OUT}/result.json`, JSON.stringify(results, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.pass) ? 0 : 1);
}
