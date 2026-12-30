#!/usr/bin/env node
// ADR-327 Phase 6 종결 live (G6 — 사용자 결정 6 「대표」): family 마다 대표 + 행 정책 셋 (each · sum · sample) 을
//   대시보드 페이지와 목록 상세 페이지에서 양방향으로, 실제 Builder → Publish 에서 본다. Phase 6 의 Builder 패널 안내도 같이.
//
//   Users (u1 … u6 — type A A B B C C · status off on … · score 10 … 60 · lng · lat) 하나를 읽는다.
//   대시보드 「/」 — FilterBar 범위 = Table 1 (검색 칸 · 선택) + Chart 여덟:
//     bar (시리즈 격자 · sum) · scatter (each) · map (geo · each) · barList (category · sum) · histogram (distribution · sample)
//     · gauge (kpi · sum) · heatmap (matrix · sum) · sankey (network · sum)
//     범위 밖 = Table 2 (type = !var.pickType) · Table 3 (selectedKeys ← rowKeys) · bar 2 (type = !var.rowType) · scatter (idKey = type)
//     · Orders (끝을 알리지 않는 endpoint) 를 읽는 bar · FilterBar 2 범위의 Table 4 (검색 열 하나가 역할 이름 `label`)
//   목록 상세 「/detail」 — Table (선택 → curName) · 상세 bar (name = !var.curName) · pie (선택 → fType → Table 거르기)
//
//   B1. Builder 패널 — idKey = type scatter: 「duplicate」 · 「differs」 안내 (Table 은 id 로 key)
//   B2. Builder 패널 — 끝을 알리지 않는 endpoint 를 읽는 Chart: 「incomplete」 안내
//   B3. Builder 패널 — 검색 열에 역할 이름이 있는 범위 Table: 검색 안내 (그 열 이름), 범위 1 의 Table 1 은 안내 없음
//   D1. 대표 일곱 (bar · scatter · barList · histogram · gauge · heatmap · sankey) — 키보드 (방향키 + Space) 로 표식 하나를 고르면
//       option 하나가 고른 것이고 규칙이 변수에 쓴다. listbox 이름 · option 이름 (접근성 트리) 을 같이 적는다
//   D2. Chart → Table (sum): barList 선택 → pickType → Table 2 가 그 type 의 두 행
//   D3. Chart → Table (each): scatter 선택 → rowKeys → Table 3 의 그 행이 고른 것
//   D4. Chart → 값 (sample): histogram 선택 → cnt = 그 구간의 수
//   D5. Table → Chart: Table 1 의 User 5 행 → map (each) 의 고른 option 하나 · bar 2 (sum, 보기 조건) 가 type C 의 두 행
//   D6. Table → Chart (범위 검색): Table 1 검색 칸 「User 2」 → 범위의 Chart 여덟이 한 행, 범위 밖 bar 2 · Table 2 그대로
//   L1. 목록 → 상세: 목록 Table 의 User 3 행 → 상세 글자 · 상세 bar 한 행
//   L2. 상세 → 목록: pie 의 첫 조각 → fType → 목록 Table 이 그 type 의 두 행
//   E.  page error 0
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p6-live.mjs <out-dir> [--headless]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { openPanels } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p6-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const HEADLESS = process.argv.includes("--headless");

const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail).slice(0, 1400)}\n`,
  );
};

const state = JSON.parse(
  readFileSync(
    process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = await chromium.launch({
  headless: HEADLESS,
  channel: "chrome",
});
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1400 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));

/** 대시보드의 Chart 순서 (DOM 순서 = body 의 자식 순서). */
const CHARTS = [
  "bar",
  "scatter",
  "map",
  "barList",
  "hist",
  "gauge",
  "heat",
  "sankey",
  "bar2",
  "dup",
  "orders",
];
const SCOPED = CHARTS.slice(0, 8);
const at = (name) => CHARTS.indexOf(name);

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr327 p6 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);

  const setup = await page.evaluate(
    async ({ REPO }) => {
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
      const { setFilterBarTargets } = await import(
        loaded(
          /catalog\/commands\/filterBar\.ts$/,
          `/@fs${REPO}/packages/shared/src/catalog/commands/filterBar.ts`,
        )
      );
      const set = (value) => ({ kind: "set", value });
      const schema = [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string", label: "Name" },
        { id: "f-type", key: "type", type: "string", label: "Type" },
        { id: "f-status", key: "status", type: "string", label: "Status" },
        { id: "f-score", key: "score", type: "number", label: "Score" },
        { id: "f-lng", key: "lng", type: "number", label: "Lng" },
        { id: "f-lat", key: "lat", type: "number", label: "Lat" },
      ];
      ws.execute(
        c.setDataEntries({
          puts: [
            {
              kind: "collection",
              id: "data:collection:users",
              name: "Users",
              schema,
              mockData: ["A", "A", "B", "B", "C", "C"].map((type, i) => ({
                id: `u${i + 1}`,
                name: `User ${i + 1}`,
                type,
                status: i % 2 ? "on" : "off",
                score: (i + 1) * 10,
                lng: -100 + i * 40,
                lat: 10 + i * 8,
              })),
              useMockData: true,
            },
            // (끝을 알리지 않는 endpoint 가 채우는 표 — total 도 쪽 선언도 없다.)
            {
              kind: "collection",
              id: "data:collection:orders",
              name: "Orders",
              schema: [
                { id: "o-id", key: "id", type: "string" },
                { id: "o-name", key: "name", type: "string" },
                { id: "o-amount", key: "amount", type: "number" },
              ],
              mockData: [],
              useMockData: false,
            },
            {
              kind: "apiServer",
              id: "data:apiServer:api",
              name: "api",
              key: "api",
              baseUrl: "https://api.example.test",
              credentials: "same-origin",
            },
            {
              kind: "endpoint",
              id: "data:endpoint:orders",
              name: "listOrders",
              method: "GET",
              serverId: "data:apiServer:api",
              path: "/orders",
              headers: [],
              queryParams: [],
              bodyType: "none",
              responseMapping: { dataPath: "items" },
              targetCollectionId: "data:collection:orders",
              executionMode: "client",
            },
          ],
        }),
      );
      const graph = () => ws.runtime.graph;
      const pageId = graph().getEntry(graph().projectId).pageIds[0];
      const body = graph().getEntry(pageId).children[0];
      const DETAIL = "project:page:detail";
      const DETAIL_BODY = "project:node:detail-body";
      ws.execute(
        c.createPage({
          page: {
            kind: "page",
            id: DETAIL,
            route: "/detail",
            name: "detail",
            children: [DETAIL_BODY],
          },
          entries: [
            {
              kind: "node",
              id: DETAIL_BODY,
              definitionId: "lib:definition:type-body",
              name: "Body",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
        }),
      );
      const N = (name) => `project:node:p6-${name}`;
      const insert = (name, type, parent = body) =>
        ws.execute(
          c.insertNodes({
            parent: { kind: "node", id: parent },
            entries: [
              {
                kind: "node",
                id: N(name),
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
            rootIds: [N(name)],
            newId: ws.newId,
          }),
        );
      const bind = (name, collectionId = "users", label = "Users") =>
        ws.execute(
          binding.catalogBindingCommand(
            [{ kind: "node", id: N(name) }],
            binding.catalogBindingRef({
              source: "dataTable",
              collectionId,
              name: label,
            }),
          ),
        );
      const props = (name, values) =>
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id: N(name) }],
            props: Object.fromEntries(
              Object.entries(values).map(([k, v]) => [k, set(v)]),
            ),
          }),
        );
      const variable = (name, ownerId = pageId) => {
        const id = `project:stateVariable:p6-${name}`;
        ws.execute(
          c.addRecord({
            entry: {
              kind: "stateVariable",
              id,
              ownerId,
              name,
              valueType: "string",
              defaultValue: "",
            },
          }),
        );
        return id;
      };
      const rule = (name, trigger, actions) => {
        const owner = { ownerId: N(name) };
        ws.execute(
          ix.catalogInteractionsCommand(
            owner,
            [
              ix.catalogNewInteraction(owner, trigger, actions[0], ws.newId),
            ].map((r) => ({ ...r, actions })),
            "Rules",
          ),
        );
      };
      const write = (variableId, value) => ({
        opcode: "setState",
        variableId,
        op: "set",
        value,
      });
      const filterBy = (name, key, variableId) => {
        const f = schema.find((s) => s.key === key);
        const { command } = views.catalogStaticConditionCommand(
          {
            listId: N(name),
            field: { id: f.id, key: f.key, type: f.type },
            op: "equals",
          },
          ws.newId,
        );
        ws.execute(command);
        const items = graph().getEntry(N(name)).binding.view.where.items;
        ws.execute(
          views.catalogEditFilterCondition(N(name), items.at(-1).id, {
            value: `!var.${variableId}`,
            skip: "",
          }),
        );
      };
      const followVar = (name, variableId) =>
        ws.execute(
          follow.catalogPropFollowCommand(graph(), N(name), "selectedKeys", {
            prop: "selectedKeys",
            kind: "variable",
            variableId,
          }),
        );
      const searchBox = (name) =>
        ws.execute(
          views.catalogTableSearchCommand(
            graph(),
            { tableId: N(name), label: `Search ${name}` },
            ws.newId,
          ).command,
        );

      // ── 대시보드 ──────────────────────────────────────────────────────────
      const row = variable("row");
      const rowType = variable("rowType");
      const pickType = variable("pickType");
      const rowKeys = variable("rowKeys");
      const cnt = variable("cnt");
      insert("bar-1", "FilterBar");
      insert("table1", "Table");
      bind("table1");
      props("table1", { selectionMode: "single" });
      rule("table1", "onSelectionChange", [
        write(row, "!event.keys"),
        write(rowType, "!item.keys.type"),
      ]);
      const chartProps = {
        bar: { chartType: "bar", dimension: "name", metric: "score" },
        scatter: { chartType: "scatter", dimension: "score", metric: "score" },
        map: {
          chartType: "map",
          dimension: "lng",
          metric: "lat",
          labelField: "name",
        },
        barList: { chartType: "barList", dimension: "type", metric: "score" },
        hist: { chartType: "histogram", metric: "score" },
        gauge: { chartType: "gauge", dimension: "type", metric: "score" },
        heat: {
          chartType: "heatmap",
          dimension: "type",
          rowField: "status",
          metric: "score",
        },
        sankey: {
          chartType: "sankey",
          sourceField: "type",
          targetField: "status",
          metric: "score",
        },
      };
      const sel = {};
      for (const [name, values] of Object.entries(chartProps)) {
        insert(name, "Chart");
        bind(name);
        props(name, { color: "", ...values, selectionMode: "single" });
        if (name === "map") {
          // (Table → Chart: 선택이 Table 의 row 를 따른다.)
          followVar(name, row);
          continue;
        }
        sel[name] = variable(`sel_${name}`);
        rule(name, "onSelectionChange", [
          write(sel[name], "!event.keys"),
          ...(name === "barList" ? [write(pickType, "!item.keys.type")] : []),
          ...(name === "scatter" ? [write(rowKeys, "!event.keys")] : []),
          ...(name === "hist" ? [write(cnt, "!item.keys.count")] : []),
        ]);
      }
      insert("table2", "Table");
      bind("table2");
      filterBy("table2", "type", pickType);
      insert("table3", "Table");
      bind("table3");
      props("table3", { selectionMode: "single" });
      followVar("table3", rowKeys);
      insert("bar2", "Chart");
      bind("bar2");
      props("bar2", {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
      });
      filterBy("bar2", "type", rowType);
      // (B1 — key 열 값이 겹치고 Table 의 key 열과 다르다.)
      insert("dup", "Chart");
      bind("dup");
      props("dup", {
        chartType: "scatter",
        dimension: "score",
        metric: "score",
        color: "",
        selectionMode: "multiple",
        idKey: "type",
      });
      // (B2 — 끝을 알리지 않는 endpoint.)
      insert("orders", "Chart");
      bind("orders", "orders", "Orders");
      props("orders", {
        chartType: "bar",
        dimension: "name",
        metric: "amount",
        color: "",
      });
      // (B3 — 검색 열 하나가 역할 이름.)
      insert("bar-2", "FilterBar");
      insert("table4", "Table");
      bind("table4");
      insert("vars", "Text");
      props("vars", {
        children: `vars=${Object.keys(sel)
          .map((name) => `${name}:{{ sel_${name} }}`)
          .join("|")}|cnt:{{ cnt }}|row:{{ row }}`,
      });
      insert("go", "Button");
      props("go", { label: "Go detail" });
      rule("go", "onPress", [{ opcode: "navigate", pageId: DETAIL }]);
      searchBox("table1");
      searchBox("table4");
      ws.execute(
        setFilterBarTargets(N("bar-1"), [
          N("table1"),
          ...Object.keys(chartProps).map(N),
        ]),
      );
      ws.execute(setFilterBarTargets(N("bar-2"), [N("table4")]));

      // ── 목록 상세 ─────────────────────────────────────────────────────────
      const curName = variable("curName", DETAIL);
      const fType = variable("fType", DETAIL);
      insert("list", "Table", DETAIL_BODY);
      bind("list");
      props("list", { selectionMode: "single" });
      rule("list", "onSelectionChange", [write(curName, "!item.keys.name")]);
      filterBy("list", "type", fType);
      insert("detail-text", "Text", DETAIL_BODY);
      props("detail-text", { children: "detail={{ curName }}" });
      insert("detail-bar", "Chart", DETAIL_BODY);
      bind("detail-bar");
      props("detail-bar", {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
      });
      filterBy("detail-bar", "name", curName);
      insert("pie", "Chart", DETAIL_BODY);
      bind("pie");
      props("pie", {
        chartType: "pie",
        dimension: "type",
        metric: "score",
        color: "",
        selectionMode: "single",
      });
      rule("pie", "onSelectionChange", [write(fType, "!item.keys.type")]);

      // (B3 — Table 4 의 검색 열 하나를 역할 이름으로.)
      await new Promise((r) => setTimeout(r, 300));
      const recordOf = (name) => ws.root.recordsOfSource(N(name))[0];
      const table4 = ws.root.domInputs.get(recordOf("table4"));
      const header = table4.children
        .map((id) => ws.root.domInputs.get(id))
        .find((r) => r?.ruleId === "TableHeader");
      const columns = header.children
        .map((id) => ws.root.domInputs.get(id))
        .filter((r) => r?.ruleId === "Column");
      const last = columns.at(-1);
      ws.execute(
        c.setFields({
          targets: [ws.positionOfRecord(last.id).target],
          props: { key: set("label") },
        }),
      );
      ws.selectRecords([]);
      return {
        records: Object.fromEntries(
          ["dup", "orders", "table4", "table1", "bar"].map((name) => [
            name,
            recordOf(name),
          ]),
        ),
        columns: columns.map((r) => r.props.key),
      };
    },
    { REPO },
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/0-canvas.png` });

  await openPanels(page, ["design"]);
  // ── Builder 패널 안내 ─────────────────────────────────────────────────────
  const panel = async (name) => {
    await page.evaluate(
      (id) => window.__COMPOSITION_CATALOG__.workspace.selectRecords([id]),
      setup.records[name],
    );
    await page.waitForTimeout(900);
    await page.evaluate(() =>
      document
        .querySelector(
          "[data-chart-authoring-notice], [data-table-search-notice]",
        )
        ?.scrollIntoView({ block: "center" }),
    );
    await page.waitForTimeout(300);
    return page.evaluate(() => ({
      chart: [
        ...document.querySelectorAll("[data-chart-authoring-notice]"),
      ].map((el) => [
        el.getAttribute("data-chart-authoring-notice"),
        el.textContent,
      ]),
      search: [...document.querySelectorAll("[data-table-search-notice]")].map(
        (el) => [el.getAttribute("data-table-search-notice"), el.textContent],
      ),
    }));
  };
  const dupPanel = await panel("dup");
  await page.screenshot({ path: `${OUT}/b1-dup-panel.png` });
  record(
    "B1. panel — idKey = type scatter: duplicate + differs (type vs id)",
    dupPanel.chart.map(([code]) => code).join() === "duplicate,differs" &&
      /type/.test(dupPanel.chart[1][1]) &&
      /id/.test(dupPanel.chart[1][1]),
    dupPanel,
  );
  const ordersPanel = await panel("orders");
  record(
    "B2. panel — endpoint declaring no total · pages: incomplete",
    ordersPanel.chart.map(([code]) => code).join() === "incomplete",
    ordersPanel,
  );
  const barPanel = await panel("bar");
  const table4Panel = await panel("table4");
  await page.screenshot({ path: `${OUT}/b3-table-panel.png` });
  const table1Panel = await panel("table1");
  record(
    "B3. panel — scoped Table with a role-named search Column: notice names it; Table 1 · plain bar: none",
    table4Panel.search.length === 1 &&
      table4Panel.search[0][0] === "label" &&
      table1Panel.search.length === 0 &&
      barPanel.chart.length === 0,
    { table4Panel, table1Panel, barPanel, columns: setup.columns },
  );
  await page.evaluate(() =>
    window.__COMPOSITION_CATALOG__.workspace.selectRecords([]),
  );

  // ── Publish ───────────────────────────────────────────────────────────────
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
    (n) => document.querySelectorAll(".react-aria-Chart").length >= n,
    CHARTS.length,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(3000);

  const chart = (name) => pub.locator(".react-aria-Chart").nth(at(name));
  const rowCounts = () =>
    pub.evaluate(() =>
      [...document.querySelectorAll(".react-aria-Chart")].map((el) =>
        Number(el.getAttribute("data-chart-row-count")),
      ),
    );
  const selected = (locator) =>
    locator.evaluate((el) =>
      [...el.querySelectorAll('[role="option"][aria-selected="true"]')].map(
        (o) => o.textContent,
      ),
    );
  const vars = () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("body *")].find(
          (el) =>
            el.children.length === 0 && el.textContent.startsWith("vars="),
        )?.textContent ?? "",
    );
  const varOf = async (name) =>
    new RegExp(`(?:^vars=|\\|)${name}:([^|]*)`).exec(await vars())?.[1] ?? "";
  const users = (n) =>
    pub.evaluate((n) => {
      const grid = document.querySelectorAll('[role="grid"]')[n];
      return grid
        ? [...grid.querySelectorAll('[role="row"]')]
            .map((r) => /User \d/.exec(r.textContent)?.[0])
            .filter(Boolean)
        : null;
    }, n);
  const selectedRows = (n) =>
    pub.evaluate((n) => {
      const grid = document.querySelectorAll('[role="grid"]')[n];
      return [...grid.querySelectorAll('[role="row"][aria-selected="true"]')]
        .map((r) => /User \d/.exec(r.textContent)?.[0])
        .filter(Boolean);
    }, n);
  /** 키보드로 n 번째 표식을 고른다 (D1 — 방향키로 가리키고 Space). */
  const pick = async (locator, n = 1) => {
    const listbox = locator.locator('[role="listbox"]').first();
    await listbox.scrollIntoViewIfNeeded();
    await listbox.focus();
    for (let i = 0; i < n; i += 1) await pub.keyboard.press("ArrowRight");
    await pub.keyboard.press("Space");
    await pub.waitForTimeout(700);
    return {
      selected: await selected(locator),
      listbox: await listbox.evaluate((el) => ({
        role: el.getAttribute("role"),
        label:
          el.getAttribute("aria-label") ??
          el.getAttribute("aria-labelledby") ??
          null,
        multi: el.getAttribute("aria-multiselectable"),
        active: !!el.getAttribute("aria-activedescendant"),
      })),
    };
  };
  const clickRow = async (grid, name) => {
    const box = await pub.evaluate(
      ({ grid, name }) => {
        const table = document.querySelectorAll('[role="grid"]')[grid];
        const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
          r.textContent.includes(name),
        );
        row.scrollIntoView({ block: "center" });
        const cell =
          row.querySelector('[role="gridcell"], [role="rowheader"]') ?? row;
        const r = cell.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      },
      { grid, name },
    );
    await pub.mouse.click(box.x, box.y);
    await pub.waitForTimeout(1000);
  };

  const start = await rowCounts();
  record(
    "0. start — every Chart of Users draws 6 rows (Orders: its endpoint's)",
    CHARTS.every((name, i) => name === "orders" || start[i] === 6),
    { start, tables: [await users(0), await users(1)].map((t) => t?.length) },
  );

  // D1 — 대표 일곱.
  const picks = {};
  for (const name of [
    "bar",
    "scatter",
    "barList",
    "hist",
    "gauge",
    "heat",
    "sankey",
  ]) {
    const out = await pick(chart(name));
    picks[name] = { ...out, variable: await varOf(name) };
  }
  await pub.screenshot({ path: `${OUT}/d1-picks.png`, fullPage: true });
  record(
    "D1. seven representatives — one mark picked by keyboard, the rule writes the variable",
    Object.values(picks).every(
      (p) =>
        p.selected.length === 1 &&
        p.variable !== "" &&
        p.listbox.role === "listbox" &&
        !!p.listbox.label,
    ),
    picks,
  );
  const pickedType = /[ABC]/.exec(picks.barList.selected[0] ?? "")?.[0];
  const table2 = await users(1);
  record(
    "D2. Chart → Table (sum): barList pick → Table 2 = that type's two rows",
    !!pickedType && Array.isArray(table2) && table2.length === 2,
    { pickedType, table2 },
  );
  const table3 = await selectedRows(2);
  record(
    "D3. Chart → Table (each): scatter pick → Table 3 selects that row",
    table3.length === 1,
    { scatter: picks.scatter.selected, key: picks.scatter.variable, table3 },
  );
  const count = await varOf("cnt");
  record(
    "D4. Chart → value (sample): histogram pick → the bin's count",
    /^\d+$/.test(count) && Number(count) >= 1,
    { hist: picks.hist.selected, count },
  );

  // D5 — Table → Chart.
  await clickRow(0, "User 5");
  const mapSelected = await selected(chart("map"));
  const afterRow = await rowCounts();
  await pub.screenshot({
    path: `${OUT}/d5-table-to-chart.png`,
    fullPage: true,
  });
  record(
    "D5. Table → Chart: Table 1 row User 5 → map (each) selects one · bar 2 (sum) = type C's two rows",
    mapSelected.length === 1 && afterRow[at("bar2")] === 2,
    { mapSelected, bar2: afterRow[at("bar2")], row: await varOf("row") },
  );

  // D6 — 범위 검색.
  const box = pub.getByRole("searchbox").first();
  await box.scrollIntoViewIfNeeded();
  await box.click();
  await box.pressSequentially("User 2", { delay: 40 });
  await pub.waitForTimeout(1800);
  const searched = await rowCounts();
  await pub.screenshot({ path: `${OUT}/d6-scope-search.png`, fullPage: true });
  record(
    "D6. Table → Chart (scope search): the scope's eight Charts read one row, bar 2 · Table 2 as before",
    SCOPED.every((name) => searched[at(name)] === 1) &&
      searched[at("bar2")] === 2 &&
      (await users(1))?.length === 2 &&
      (await users(0))?.join() === "User 2",
    { searched, table1: await users(0), table2: await users(1) },
  );

  // ── 목록 상세 ─────────────────────────────────────────────────────────────
  await pub.getByRole("button", { name: "Go detail" }).click();
  await pub.waitForFunction(
    () =>
      [...document.querySelectorAll("body *")].some(
        (el) =>
          el.children.length === 0 && el.textContent.startsWith("detail="),
      ),
    null,
    { timeout: 30000 },
  );
  await pub.waitForTimeout(2000);
  const detailText = () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("body *")].find(
          (el) =>
            el.children.length === 0 && el.textContent.startsWith("detail="),
        )?.textContent ?? "",
    );
  const listStart = await users(0);
  await clickRow(0, "User 3");
  const detailRows = await rowCounts();
  await pub.screenshot({ path: `${OUT}/l1-detail.png`, fullPage: true });
  record(
    "L1. list → detail: row User 3 → the detail text · the detail bar reads that one row",
    (await detailText()) === "detail=User 3" && detailRows[0] === 1,
    { listStart, detail: await detailText(), detailRows },
  );
  const pie = pub.locator(".react-aria-Chart").nth(1);
  const piePick = await pick(pie);
  const listAfter = await users(0);
  await pub.screenshot({ path: `${OUT}/l2-pie.png`, fullPage: true });
  record(
    "L2. detail → list: pie slice → the list Table = that type's two rows",
    piePick.selected.length === 1 && listAfter?.length === 2,
    { piePick, listAfter },
  );

  record("E. page error 0", errors.length === 0, errors);
} catch (error) {
  record("script", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  const failed = results.filter((r) => !r.pass);
  process.stdout.write(
    `\n${results.length - failed.length}/${results.length} PASS\n`,
  );
  process.exit(failed.length ? 1 : 0);
}
