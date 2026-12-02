#!/usr/bin/env node
// ADR-327 Phase 3 live (headed Chrome) — 표식 선택 · 실행이 규칙 runtime 으로 실제 Builder → Publish 에서 돈다.
//   Users (6 행: id u1..u6 · name · type A A B B C C · score 10..60) 하나에 묶은 노드들.
//   1. Chart 선택 → 변수 → Table 거르기: bar Chart (single) onSelectionChange → pick = !item.keys.name → Table (name = !var.pick)
//      — User 3 막대를 누르면 Table 이 User 3 한 행. (bar 의 항목 = 범주 묶음 — 그 열은 name · score 뿐, `chartItemFields`.)
//   2. Table 선택 → 변수 → Chart 선택 (row 종류 — scatter, key 열이 같다): Table onSelectionChange → row = !event.keys,
//      scatter 의 selectedKeys 가 row 를 따른다 — User 5 행을 누르면 scatter 의 고른 option 하나 (u5).
//   3. idKey 맞춤: Table onSelectionChange → rowName = !item.keys.name, idKey = name 인 scatter 가 따른다.
//   4. key 열 값이 중복: idKey = type 인 scatter 의 기본값 ["B"] — 같은 값의 두 점이 같이 고른 것 (Canvas · Publish 칠).
//   5. onAction → 페이지 이동: 툴팁을 끈 bar Chart (selectionMode 없음) — 누르기 · Enter 둘 다 /second.
//   6. histogram onAction → cnt = !item.key.count → Text 「{{ cnt }}」 = 그 구간의 수.
//   7. HC1 — 규칙 · 선택이 없는 Chart 는 role 이 없다.
//   8. builder — 선택 칸을 받는다 (Phase 2 의 PROP_NOT_ACCEPTED 가 풀림).
//
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr327-p3-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr327-p3-live";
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
const browser = await chromium.launch({ headless: true, channel: "chrome" });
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
  await page.keyboard.type("adr327 p3 live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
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
      const set = (value) => ({ kind: "set", value });
      const schema = [
        { id: "f-id", key: "id", type: "string" },
        { id: "f-name", key: "name", type: "string", label: "Name" },
        { id: "f-type", key: "type", type: "string", label: "Type" },
        { id: "f-score", key: "score", type: "number", label: "Score" },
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
                score: (i + 1) * 10,
              })),
              useMockData: true,
            },
          ],
        }),
      );
      const graph = () => ws.runtime.graph;
      const pageId = graph().getEntry(graph().projectId).pageIds[0];
      const body = graph().getEntry(pageId).children[0];
      // (두 번째 페이지 — onAction 의 이동 대상.)
      const SECOND = "project:page:second";
      ws.execute(
        c.createPage({
          page: {
            kind: "page",
            id: SECOND,
            route: "/second",
            name: "second",
            children: ["project:node:second-body"],
          },
          entries: [
            {
              kind: "node",
              id: "project:node:second-body",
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
      const bind = (id) =>
        ws.execute(
          binding.catalogBindingCommand(
            [{ kind: "node", id }],
            binding.catalogBindingRef({
              source: "dataTable",
              collectionId: "users",
              name: "Users",
            }),
          ),
        );
      const props = (id, values) =>
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: Object.fromEntries(
              Object.entries(values).map(([k, v]) => [k, set(v)]),
            ),
          }),
        );
      const variable = (name, valueType = "string", defaultValue = "") => {
        const id = `project:stateVariable:${name}`;
        ws.execute(
          c.addRecord({
            entry: {
              kind: "stateVariable",
              id,
              ownerId: pageId,
              name,
              valueType,
              defaultValue,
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
            [
              ix.catalogNewInteraction(owner, trigger, actions[0], ws.newId),
            ].map((r) => ({
              ...r,
              actions,
            })),
            "Rules",
          ),
        );
      };
      const field = (key) => {
        const f = schema.find((s) => s.key === key);
        return { id: f.id, key: f.key, type: f.type };
      };
      const filterBy = (listId, key, variableId) => {
        const { command } = views.catalogStaticConditionCommand(
          graph(),
          { listId, field: field(key), op: "equals" },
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
      const followVar = (nodeId, variableId) =>
        ws.execute(
          follow.catalogPropFollowCommand(graph(), nodeId, "selectedKeys", {
            prop: "selectedKeys",
            kind: "variable",
            variableId,
          }),
        );

      const ids = {
        PICK_CHART: "project:node:p3-pick-chart",
        PICK_TABLE: "project:node:p3-pick-table",
        ROW_TABLE: "project:node:p3-row-table",
        ROW_SCATTER: "project:node:p3-row-scatter",
        NAME_SCATTER: "project:node:p3-name-scatter",
        DUP_SCATTER: "project:node:p3-dup-scatter",
        ACT_CHART: "project:node:p3-act-chart",
        HIST: "project:node:p3-hist",
        HIST_TEXT: "project:node:p3-hist-text",
        PLAIN: "project:node:p3-plain",
      };
      const pick = variable("pick");
      const row = variable("row");
      const rowName = variable("rowName");
      const cnt = variable("cnt");
      // 11. 숨김 기본값 (Phase 2 가 넘긴 Builder live) — 시리즈 B 를 뺀 막대 (Canvas 첫 화면 · Publish).
      insert("project:node:p3-hide", "Chart");
      bind("project:node:p3-hide");
      props("project:node:p3-hide", {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "type",
        defaultHiddenSeries: [JSON.stringify(["group", "B"])],
      });
      // 4. 중복 key 열 — 기본값.
      insert(ids.DUP_SCATTER, "Chart");
      bind(ids.DUP_SCATTER);
      props(ids.DUP_SCATTER, {
        chartType: "scatter",
        dimension: "score",
        metric: "score",
        color: "",
        selectionMode: "multiple",
        idKey: "type",
        defaultSelectedKeys: ["B"],
      });
      // 1. Chart 선택 → pick → Table 거르기.
      insert(ids.PICK_CHART, "Chart");
      bind(ids.PICK_CHART);
      props(ids.PICK_CHART, {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
        selectionMode: "single",
      });
      rule(ids.PICK_CHART, "onSelectionChange", [
        {
          opcode: "setState",
          variableId: pick,
          op: "set",
          value: "!item.keys.name",
        },
      ]);
      insert(ids.PICK_TABLE, "Table");
      bind(ids.PICK_TABLE);
      filterBy(ids.PICK_TABLE, "name", pick);
      // 2 · 3. Table 선택 → row (key) · rowName (!item.name) → scatter 둘이 따른다.
      insert(ids.ROW_TABLE, "Table");
      bind(ids.ROW_TABLE);
      props(ids.ROW_TABLE, { selectionMode: "single" });
      rule(ids.ROW_TABLE, "onSelectionChange", [
        {
          opcode: "setState",
          variableId: row,
          op: "set",
          value: "!event.keys",
        },
        {
          opcode: "setState",
          variableId: rowName,
          op: "set",
          value: "!item.keys.name",
        },
      ]);
      for (const [id, idKey, variableId] of [
        [ids.ROW_SCATTER, undefined, row],
        [ids.NAME_SCATTER, "name", rowName],
      ]) {
        insert(id, "Chart");
        bind(id);
        props(id, {
          chartType: "scatter",
          dimension: "score",
          metric: "score",
          color: "",
          selectionMode: "multiple",
          ...(idKey ? { idKey } : {}),
        });
        followVar(id, variableId);
      }
      // 5. onAction → 이동 (툴팁 끔, 선택 없음).
      insert(ids.ACT_CHART, "Chart");
      bind(ids.ACT_CHART);
      props(ids.ACT_CHART, {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
        showTooltip: false,
      });
      rule(ids.ACT_CHART, "onAction", [{ opcode: "navigate", pageId: SECOND }]);
      // 6. histogram onAction → cnt = !item.key.count.
      insert(ids.HIST, "Chart");
      bind(ids.HIST);
      props(ids.HIST, { chartType: "histogram", metric: "score", color: "" });
      rule(ids.HIST, "onAction", [
        {
          opcode: "setState",
          variableId: cnt,
          op: "set",
          value: "!item.key.count",
        },
      ]);
      insert(ids.HIST_TEXT, "Text");
      props(ids.HIST_TEXT, { children: "count={{ cnt }}" });
      insert("project:node:p3-vars", "Text");
      props("project:node:p3-vars", {
        children: "vars={{ pick }}|{{ row }}|{{ rowName }}|{{ cnt }}",
      });
      // 7. HC1.
      insert(ids.PLAIN, "Chart");
      bind(ids.PLAIN);
      props(ids.PLAIN, {
        chartType: "bar",
        dimension: "name",
        metric: "score",
        color: "",
      });
      // 9. 대상 하나 형태 (Meter) onAction → total = !item.key.score (합친 행 — 10 + … + 60).
      const total = variable("total");
      insert("project:node:p3-meter", "Chart");
      bind("project:node:p3-meter");
      props("project:node:p3-meter", {
        chartType: "meter",
        dimension: "",
        metric: "score",
        color: "",
      });
      rule("project:node:p3-meter", "onAction", [
        {
          opcode: "setState",
          variableId: total,
          op: "set",
          value: "!item.key.score",
        },
      ]);
      insert("project:node:p3-meter-text", "Text");
      props("project:node:p3-meter-text", { children: "total={{ total }}" });
      // 10. Table 의 key = fieldMap.value (name) — !event.keys 를 쓰면 idKey = name 인 산점도가 따른다 (h3).
      const rowFm = variable("rowFm");
      insert("project:node:p3-fm-chart", "Chart");
      bind("project:node:p3-fm-chart");
      props("project:node:p3-fm-chart", {
        chartType: "scatter",
        dimension: "score",
        metric: "score",
        color: "",
        selectionMode: "multiple",
        idKey: "name",
      });
      followVar("project:node:p3-fm-chart", rowFm);
      insert("project:node:p3-fm-table", "Table");
      ws.execute(
        binding.catalogBindingCommand(
          [{ kind: "node", id: "project:node:p3-fm-table" }],
          binding.catalogBindingRef({
            source: "dataTable",
            collectionId: "users",
            name: "Users",
            fieldMap: { value: "f-name" },
          }),
        ),
      );
      props("project:node:p3-fm-table", { selectionMode: "single" });
      rule("project:node:p3-fm-table", "onSelectionChange", [
        {
          opcode: "setState",
          variableId: rowFm,
          op: "set",
          value: "!event.keys",
        },
      ]);
      ws.selectRecords([]);
      // 8. 받는 칸.
      const accepted = [
        "selectionMode",
        "disallowEmptySelection",
        "defaultSelectedKeys",
        "defaultHiddenSeries",
        "idKey",
      ].map((key) => [
        key,
        key in (graph().getEntry(ids.DUP_SCATTER).props ?? {}) ||
          key === "disallowEmptySelection" ||
          key === "defaultHiddenSeries",
      ]);
      try {
        props(ids.PLAIN, {
          disallowEmptySelection: false,
          defaultHiddenSeries: [],
        });
      } catch (e) {
        accepted.push([
          "write",
          String(e?.code ?? e?.message ?? e).slice(0, 80),
        ]);
      }
      const geometry = Object.fromEntries(
        [...ws.root.domInputs.values()]
          .filter((r) => r.sourceId === ids.DUP_SCATTER)
          .map((r) => [r.id, ws.root.getGeometry([r.id]).get(r.id)]),
      );
      return { ids, accepted, geometry };
    },
    { REPO },
  );
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/0-canvas.png` });
  record(
    "8. builder — selection props accepted",
    setup.accepted.every(([, v]) => v === true) && errors.length === 0,
    setup.accepted,
  );

  // Canvas — 중복 key scatter 의 칠 (스크린샷 영역).
  const dup = Object.values(setup.geometry)[0];
  if (dup) {
    await page.evaluate(() => {});
  }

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
      document.querySelectorAll(".react-aria-Chart [data-chart-targets]")
        .length >= 7,
    null,
    { timeout: 60000 },
  );
  await pub.waitForTimeout(1500);
  const chartIndex = {
    hide: 0,
    dup: 1,
    pick: 2,
    rowScatter: 3,
    nameScatter: 4,
    act: 5,
    hist: 6,
    plain: 7,
    meter: 8,
    fm: 9,
  };
  const plot = (i) => pub.locator("[data-chart-targets]").nth(i);
  const selectedNames = (i) =>
    plot(i).evaluate((el) =>
      [...el.querySelectorAll('[role="option"][aria-selected="true"]')].map(
        (o) => o.textContent,
      ),
    );
  const others = (i) =>
    plot(i).evaluate(
      (el) =>
        [...el.querySelectorAll("[fill], stop")].filter((m) =>
          (m.getAttribute("fill") ?? m.getAttribute("style") ?? "").includes(
            "--chart-others",
          ),
        ).length,
    );
  /** i 번째 Chart 의 n 번째 막대 (x 순서) 가운데를 누른다. */
  const pressBar = async (i, n) => {
    const box = await plot(i).evaluate((el, n) => {
      el.scrollIntoView({ block: "center" });
      const paint = (m) => m.getAttribute("fill") ?? "";
      const bars = [
        ...el.querySelectorAll(
          ".recharts-bar-rectangle path, .recharts-bar-rectangle rect, [data-chart-mark-count] rect, [data-chart-mark-count] path",
        ),
      ]
        .filter(
          (m) =>
            paint(m).includes("--chart-series") ||
            paint(m).startsWith("url(#chart-fill") ||
            m.closest(".recharts-bar-rectangle"),
        )
        .map((b) => b.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .sort((a, b) => a.x - b.x);
      const r = bars[n];
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, n);
    if (!box) return false;
    await pub.mouse.click(box.x, box.y);
    await pub.waitForTimeout(500);
    return true;
  };
  const tableRows = (n) =>
    pub.evaluate((n) => {
      const table = document.querySelectorAll('[role="grid"]')[n];
      return table
        ? [
            ...table.querySelectorAll(
              'tbody [role="row"], [role="rowgroup"] [role="row"]',
            ),
          ].map((r) => r.textContent)
        : null;
    }, n);

  const vars = () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("body *")].find(
          (el) =>
            el.children.length === 0 && el.textContent.startsWith("vars="),
        )?.textContent ?? null,
    );
  // 7. HC1 (먼저 — 아무것도 누르기 전).
  const roles = await pub.evaluate(() =>
    [...document.querySelectorAll("[data-chart-targets]")].map((el) =>
      el.getAttribute("role"),
    ),
  );
  record(
    "7. HC1 — Chart without rules · selection has no role",
    roles[chartIndex.plain] === null,
    roles,
  );

  // 4. 중복 key — 기본값 ["B"] 두 점.
  const dupSelected = await plot(chartIndex.dup).evaluate(
    (el) => el.querySelectorAll('[role="option"][aria-selected="true"]').length,
  );
  const dupPaint = await plot(chartIndex.dup).evaluate((el) => {
    const count = {};
    for (const m of el.querySelectorAll("svg *")) {
      const f = m.getAttribute("fill");
      if (f && f.includes("--chart-")) count[f] = (count[f] ?? 0) + 1;
    }
    return count;
  });
  const dupDiagnostics = await plot(chartIndex.dup).evaluate((el) => {
    for (let n = el; n; n = n.parentElement) {
      const hit = n.matches("[data-chart-diagnostics]")
        ? n
        : n.querySelector("[data-chart-diagnostics]");
      if (hit) return hit.getAttribute("data-chart-diagnostics");
    }
    return null;
  });
  record(
    '4. duplicate key — default ["B"] selects both B rows (2 options selected)',
    dupSelected === 2,
    { dupSelected, dupPaint, dupDiagnostics },
  );

  // 1. Chart → pick → Table.
  const before1 = await tableRows(0);
  await pressBar(chartIndex.pick, 2);
  await pub.waitForTimeout(800);
  const after1 = await tableRows(0);
  await pub.screenshot({ path: `${OUT}/1-pick.png`, fullPage: true });
  record(
    "1. Chart selection → variable → Table filter (User 3 → its row)",
    Array.isArray(after1) &&
      after1.filter((t) => /User/.test(t)).length === 1 &&
      after1.some((t) => /User 3/.test(t)),
    {
      before: before1?.length,
      after: after1,
      selected: await selectedNames(chartIndex.pick),
      vars: await vars(),
    },
  );

  // 2 · 3. Table → scatter.
  await pub.evaluate(() => {
    const table = document.querySelectorAll('[role="grid"]')[1];
    const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
      r.textContent.includes("User 5"),
    );
    row.scrollIntoView({ block: "center" });
  });
  const rowBox = await pub.evaluate(() => {
    const table = document.querySelectorAll('[role="grid"]')[1];
    const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
      r.textContent.includes("User 5"),
    );
    const cell =
      row.querySelector('[role="gridcell"], [role="rowheader"]') ?? row;
    const r = cell.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await pub.mouse.click(rowBox.x, rowBox.y);
  await pub.waitForTimeout(1000);
  const rowSel = await selectedNames(chartIndex.rowScatter);
  const nameSel = await selectedNames(chartIndex.nameScatter);
  await pub.screenshot({ path: `${OUT}/2-row.png`, fullPage: true });
  record(
    "2. Table selection → variable → scatter selection (key column the same)",
    rowSel.length === 1 && /50/.test(rowSel[0]),
    { rowSel, others: await others(chartIndex.rowScatter), vars: await vars() },
  );
  record(
    "3. idKey = name — !item.name selects the same point",
    nameSel.length === 1 && /50/.test(nameSel[0]),
    { nameSel, others: await others(chartIndex.nameScatter) },
  );

  // 10. fieldMap.value Table → !event.keys → idKey = name 산점도.
  await pub.evaluate(() => {
    const table = document.querySelectorAll('[role="grid"]')[2];
    const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
      r.textContent.includes("User 4"),
    );
    row.scrollIntoView({ block: "center" });
  });
  const fmBox = await pub.evaluate(() => {
    const table = document.querySelectorAll('[role="grid"]')[2];
    const row = [...table.querySelectorAll('[role="row"]')].find((r) =>
      r.textContent.includes("User 4"),
    );
    const cell =
      row.querySelector('[role="gridcell"], [role="rowheader"]') ?? row;
    const r = cell.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await pub.mouse.click(fmBox.x, fmBox.y);
  await pub.waitForTimeout(1000);
  const fmSel = await selectedNames(chartIndex.fm);
  record(
    "10. Table keyed by fieldMap.value (name) → !event.keys → idKey = name scatter",
    fmSel.length === 1 && /40/.test(fmSel[0]),
    { fmSel },
  );

  // 11. 숨김 기본값 — Publish 막대 수 (6 사람 중 B 2 를 뺀 4).
  const hideBars = await plot(chartIndex.hide).evaluate(
    (el) =>
      [
        ...el.querySelectorAll(
          ".recharts-bar-rectangle path, .recharts-bar-rectangle rect",
        ),
      ].filter((m) => m.getBBox().height > 0).length,
  );
  record(
    "11. defaultHiddenSeries [B] — Publish draws 4 of 6 bars (Canvas: 0-canvas.png)",
    hideBars === 4,
    { hideBars },
  );

  // 6. histogram onAction → count.
  const histText = async () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("body *")].find(
          (el) =>
            el.children.length === 0 && el.textContent.startsWith("count="),
        )?.textContent ?? null,
    );
  const beforeHist = await histText();
  const hitHist = await pressBar(chartIndex.hist, 0);
  await pub.waitForTimeout(800);
  const afterPress = await histText();
  const histInfo = await plot(chartIndex.hist).evaluate((el) => ({
    role: el.getAttribute("role"),
    bars: el.querySelectorAll(".recharts-bar-rectangle").length,
    svgRects: el.querySelectorAll("rect, path").length,
    marks: [...el.querySelectorAll("svg *")]
      .filter(
        (m) => m.getAttribute("fill") && m.getAttribute("fill") !== "none",
      )
      .slice(0, 8)
      .map(
        (m) =>
          `${m.tagName}.${m.getAttribute("class") ?? ""}[${m.getAttribute("fill")}]@${m.parentElement?.getAttribute("class") ?? m.parentElement?.tagName}`,
      ),
    active: el.getAttribute("aria-activedescendant"),
  }));
  await plot(chartIndex.hist).focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(800);
  const afterEnter = await histText();
  record(
    "6. histogram onAction → !item.key.count (press · Enter)",
    /^count=\d+$/.test(afterPress ?? "") &&
      /^count=\d+$/.test(afterEnter ?? ""),
    {
      beforeHist,
      hitHist,
      afterPress,
      afterEnter,
      histInfo,
      vars: await vars(),
    },
  );

  // 9. Meter onAction (대상 하나) — Enter · 누르기 → total = 210.
  const meterText = async () =>
    pub.evaluate(
      () =>
        [...document.querySelectorAll("body *")].find(
          (el) =>
            el.children.length === 0 && el.textContent.startsWith("total="),
        )?.textContent ?? null,
    );
  await plot(chartIndex.meter).focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(600);
  const meterEnter = await meterText();
  const meterRole = await plot(chartIndex.meter).getAttribute("role");
  record(
    "9. Meter (one target) onAction → !item.key.score = merged row",
    meterEnter === "total=210",
    { meterEnter, meterRole },
  );

  // 12. 접근성 트리 (CDP — Chrome 이 보조기기에 내는 것): 고른 Chart (dup — multiple) 에 focus · 방향키 · Space.
  await plot(chartIndex.dup).focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("Space");
  await pub.waitForTimeout(400);
  const cdp = await pub.context().newCDPSession(pub);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const prop = (n, name) =>
    n.properties?.find((p) => p.name === name)?.value?.value;
  const listboxes = nodes.filter(
    (n) => n.role?.value === "listbox" && prop(n, "focused"),
  );
  const lb = listboxes[0];
  const opts = lb
    ? nodes.filter(
        (n) =>
          n.role?.value === "option" &&
          lb.childIds?.length &&
          nodes.some((x) => x.nodeId === n.parentId),
      )
    : [];
  const ax = nodes
    .filter((n) => n.role?.value === "option")
    .map((n) => ({
      name: n.name?.value,
      selected: prop(n, "selected"),
      posinset: prop(n, "posinset"),
      setsize: prop(n, "setsize"),
    }));
  const focusedListbox = lb
    ? {
        name: lb.name?.value,
        multiselectable: prop(lb, "multiselectable"),
        activedescendant: prop(lb, "activedescendant") ?? null,
      }
    : null;
  record(
    "12. a11y tree — focused listbox · named options · selected",
    !!lb &&
      ax.some((o) => o.selected === true) &&
      ax.every((o) => (o.name ?? "").length > 0),
    { focusedListbox, options: ax.slice(0, 8) },
  );

  // 13. 누르기 = 그린 막대 · 주 버튼만 — User 1 막대 위 빈 띠 · 오른쪽 버튼은 이동하지 않는다.
  const barTop = await plot(chartIndex.act).evaluate((el) => {
    el.scrollIntoView({ block: "center" });
    const r = [
      ...el.querySelectorAll(
        ".recharts-bar-rectangle path, .recharts-bar-rectangle rect",
      ),
    ]
      .map((b) => b.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0)
      .sort((a, b) => a.x - b.x)[0];
    return { x: r.x + r.width / 2, top: r.y, mid: r.y + r.height / 2 };
  });
  const urlBefore = pub.url();
  await pub.mouse.click(barTop.x, barTop.top - 30);
  await pub.mouse.click(barTop.x, barTop.mid, { button: "right" });
  await pub.keyboard.press("Escape");
  await pub.waitForTimeout(800);
  record(
    "13. press = drawn bar · primary button (empty band · right click do nothing)",
    pub.url() === urlBefore,
    { urlBefore, after: pub.url() },
  );

  // 5. onAction → page (tooltip off): press, back, Enter.
  const url0 = pub.url();
  await pressBar(chartIndex.act, 1);
  await pub.waitForTimeout(1200);
  const urlPress = pub.url();
  await pub.goBack();
  await pub.waitForFunction(
    () => document.querySelectorAll("[data-chart-targets]").length >= 7,
    null,
    { timeout: 30000 },
  );
  await pub.waitForTimeout(800);
  await plot(chartIndex.act).focus();
  await pub.keyboard.press("ArrowRight");
  await pub.keyboard.press("Enter");
  await pub.waitForTimeout(1200);
  const urlEnter = pub.url();
  record(
    "5. onAction (tooltip off) — press · Enter go to /second",
    /\/second/.test(urlPress) &&
      /\/second/.test(urlEnter) &&
      !/\/second/.test(url0),
    { url0, urlPress, urlEnter },
  );

  record("no page errors", errors.length === 0, errors);
} finally {
  writeFileSync(
    `${OUT}/result.json`,
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
