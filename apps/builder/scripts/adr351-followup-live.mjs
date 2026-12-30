#!/usr/bin/env node
// ADR-351 follow-up live — what the first close left unseen, in a new project of its own profile:
//   A. a Canvas list that counts each row's own children: empty until 「Read all」, then the count; an
//      edit to the endpoint empties it with no other edit, putting it back brings it back; a computed
//      column added later leaves it.
//   B. the five reasons a 「Read all」 of a hierarchy stops, as the data check says them.
//   C. the API editor's hierarchy rows (parameter format · an address with the parent in it).
//   D. the hierarchy an import offers, taken: declared with the table's key.
//   BUILDER_URL=http://localhost:5173 LOCALE=ko-KR node apps/builder/scripts/adr351-followup-live.mjs [out-dir]
import { createServer } from "node:http";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { loadStorageState } from "./perf-baseline.mjs";

const OUT = process.argv[2] ?? "/private/tmp/adr351-followup-live";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const LOCALE = process.env.LOCALE ?? "ko-KR";
const T = LOCALE.startsWith("ko") ? KO() : EN();
function KO() {
  return {
    data: "데이터",
    checks: /^데이터 점검/,
    unknown: /^미확인/,
    readAll: "전체 읽기",
    stop: {
      cap: "계층을 끝까지 읽으려면 요청이 1,000 번을 넘어 읽지 않았습니다.",
      nocount: "계층 전체 행 수 경로를 정하세요.",
      top: "맨 위를 뜻하는 값과 같은 key 를 가진 행이 있어",
      nofield: "API 설정에서 계층을 고르세요.",
      nomap: "서버가 답할 수 있는 계층이 없습니다.",
    },
    param: (name) => `「${name}」 의 부모 파라미터`,
    template: "단계별 주소가 답하는 계층",
    offer: /상위 행 \(계층\) — 이 표의 key 와 100% 일치 \(2 행\)/,
    apply: "가져오기",
  };
}
function EN() {
  return {
    data: "Data",
    checks: /^Data check/,
    unknown: /^Unverified/,
    readAll: "Read all",
    stop: {
      cap: "takes more than 1,000 requests",
      nocount: "Set the path of the hierarchy's whole row count",
      top: "A row's key is the value that asks for the top level",
      nofield: "does not say which hierarchy it answers",
      nomap: "has no hierarchy the server can answer",
    },
    param: undefined,
    template: undefined,
    offer: /100%/,
    apply: "Import",
  };
}

const TREE = [
  { id: "A", up: null },
  { id: "B", up: "A" },
  { id: "C", up: "A" },
];
const MANY = Array.from({ length: 1050 }, (_, i) => ({
  id: `m${i}`,
  up: null,
}));
let asked = 0;
const server = createServer((req, res) => {
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "content-type": "application/json",
  };
  if (req.method === "OPTIONS") return void res.writeHead(204, cors).end();
  asked += 1;
  const url = new URL(req.url, "http://x");
  const kind = url.pathname.slice(1).split("/")[0];
  const of = url.searchParams.get("parent");
  const pool =
    kind === "cap"
      ? MANY
      : kind === "top"
        ? [...TREE, { id: "root", up: null }]
        : TREE;
  const items =
    kind === "count"
      ? pool
      : pool.filter(
          (row) => (row.up ?? "") === (of === "root" ? "" : (of ?? "")),
        );
  res.writeHead(200, cors);
  res.end(
    JSON.stringify({
      items,
      ...(kind === "count" ? { total: pool.length } : {}),
      ...(kind === "nocount" ? {} : { whole: pool.length }),
    }),
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const REMOTE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: loadStorageState(
    new URL("./.auth-session.json", import.meta.url).pathname,
    new URL(BASE).origin,
  ),
  locale: LOCALE,
  viewport: { width: 1700, height: 1100 },
});

const errors = [];
const results = [];
const check = (id, ok, detail) => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${JSON.stringify(detail)}`);
};
await context.addInitScript(
  (locale) => localStorage.setItem("composition-locale", locale),
  LOCALE,
);
const page = await context.newPage();
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => errors.push(e.message));
const shot = (name) => page.screenshot({ path: `${OUT}/${name}.png` });
const until = async (read, want, ms = 8000) => {
  const end = Date.now() + ms;
  let got = await read();
  while (JSON.stringify(got) !== JSON.stringify(want) && Date.now() < end) {
    await page.waitForTimeout(100);
    got = await read();
  }
  return got;
};
try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project|새 프로젝트/i })
    .first()
    .click();
  await page.waitForTimeout(300);
  await page.keyboard.type("adr351 followup live");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(1500);
  await page.evaluate(async (remote) => {
    const module = (path) =>
      import(
        performance
          .getEntriesByType("resource")
          .map((entry) => entry.name)
          .filter((url) => new URL(url).pathname === path)
          .at(-1) ?? path
      );
    const { useDataStore } = await module("/src/builder/stores/data.ts");
    const { useDataTableEditorStore } = await module(
      "/src/builder/panels/datatable/stores/dataTableEditorStore.ts",
    );
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const field = (table, key, type = "string", rest = {}) => ({
      id: `${table}-${key}`,
      key,
      type,
      ...rest,
    });
    const table = (name, fields = []) => ({
      kind: "collection",
      id: `data:collection:${name}`,
      name,
      keyField: `${name}-id`,
      useMockData: false,
      mockData: [],
      schema: [
        field(name, "id"),
        field(name, "up", "reference", {
          reference: {
            collectionId: name,
            keyField: `${name}-id`,
            hierarchy: { name: "Assembly", kind: "containment" },
          },
        }),
        ...fields,
      ],
    });
    const endpoint = (name, format, rest = {}) => ({
      kind: "endpoint",
      id: `data:endpoint:${name}`,
      name: `list-${name}`,
      method: "GET",
      serverId: "data:apiServer:api",
      path: `/${name}`,
      headers: [],
      queryParams: [],
      bodyType: "none",
      bodyTemplate: "",
      responseMapping: {
        dataPath: "items",
        treeCountPath: "whole",
        keysUnique: true,
      },
      ...(format ? { querySerialization: format } : {}),
      targetCollectionId: `data:collection:${name}`,
      executionMode: "client",
      ...rest,
    });
    const byParam = { kind: "suffix", childParentParams: { up: "parent" } };
    const address = [
      {
        key: "parent",
        value: "{{ parentKey }}",
        type: "string",
        required: false,
      },
    ];
    const count = {
      rollup: {
        from: { collectionId: "count", field: "count-up" },
        fn: "count",
      },
    };
    ws.execute(
      h.commands.setDataEntries({
        puts: [
          {
            kind: "apiServer",
            id: "data:apiServer:api",
            name: "api",
            key: "api",
            baseUrl: remote,
            credentials: "same-origin",
          },

          table("count", [field("count", "kids", "number", count)]),
          endpoint("count", undefined, {
            responseMapping: { dataPath: "items", totalPath: "total" },
          }),
          table("cap"),
          endpoint("cap", byParam),
          table("nocount"),
          endpoint("nocount", byParam),
          table("top"),
          endpoint("top", { ...byParam, childTopValue: "root" }),
          table("nofield"),
          endpoint("nofield", undefined, { queryParams: address }),
          table("nomap"),
          endpoint("nomap", {
            kind: "suffix",
            childParentParams: { gone: "parent" },
          }),
          // (C — two hierarchies.)
          table("two", [
            field("two", "place", "reference", {
              reference: {
                collectionId: "two",
                keyField: "two-id",
                hierarchy: { name: "Location", kind: "membership" },
              },
            }),
          ]),
          endpoint("two", { kind: "suffix" }, { queryParams: address }),
          // (D — a table with its key column alone.)
          {
            ...table("own"),
            keyField: undefined,
            useMockData: true,
            schema: [field("own", "id"), field("own", "name")],
          },
        ],
        label: "data",
      }),
    );
    const g = () => ws.runtime.graph;
    const home = g().getEntry(g().getEntry(g().projectId).pageIds[0]);
    const plan = h.palette.catalogPaletteInsertPlan(
      {
        graph: g(),
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: home.children[0] }),
        newId: ws.newId,
      },
      "ListBox",
    );
    ws.execute(plan.command);
    ws.execute(
      h.binding.catalogBindingCommand(
        [{ kind: "node", id: plan.id }],
        h.binding.catalogBindingRef({
          source: "dataTable",
          collectionId: "count",
          name: "count",
          fieldMap: {
            value: "count-id",
            label: "count-id",
          },
        }),
        ws.newId,
      ),
    );
    window.__F__ = {
      h,
      ws,
      store: useDataStore,
      /** Each item says its key and its count (once a row is here). */
      say: () => {
        const label = [...ws.root.domInputs.values()].find(
          (record) =>
            ws.root.typeOf(record) === "Text" && record.props.slot === "label",
        );
        ws.execute(
          h.commands.setFields({
            targets: [ws.positionOfRecord(label.id).target],
            props: {
              children: { kind: "set", value: "{#count-id}:{#count-kids}" },
            },
            label: "text",
          }),
        );
      },
      editor: useDataTableEditorStore,
      /** What the Canvas shows of each row: its key and its count. */
      shown: () => {
        const out = [];
        const text = (id) => {
          const record = ws.root.domInputs.get(id);
          const own = record?.props.children;
          return [
            ...(typeof own === "string" || typeof own === "number"
              ? [String(own)]
              : []),
            ...(record?.children ?? []).flatMap(text),
          ];
        };
        const walk = (id) => {
          const record = ws.root.domInputs.get(id);
          if (!record) return;
          if (ws.root.typeOf(record) === "ListBoxItem")
            out.push(text(id).join(":"));
          else record.children.forEach(walk);
        };
        walk(ws.root.recordsOfSource(plan.id)[0]);
        return out;
      },
      put: (id, patch) =>
        ws.execute(
          h.commands.setDataEntries({
            puts: [{ ...g().getEntry(id), ...patch }],
            label: "edit",
          }),
        ),
    };
  }, REMOTE);
  await page.waitForTimeout(1200);

  // A
  const shown = async () =>
    counts(await page.evaluate(() => window.__F__.shown()));
  const COUNTED = ["2", "0", "0"];
  const counts = (rows) =>
    rows.map((row) => row.split(":").find((text) => /^\d+$/.test(text)) ?? "");
  const NONE = ["", "", ""];
  const whole = () =>
    page.evaluate(() =>
      window.__F__.store.getState().runtimeReads.get("count"),
    );
  await page.evaluate(() =>
    window.__F__.store.getState().readAllEndpoint("count"),
  );
  await page.waitForFunction(() => window.__F__.shown().length === 3);
  await page.evaluate(() => window.__F__.say());
  let got = await until(shown, COUNTED);
  check(
    "A1 every row read: each row's child count on the Canvas",
    String(got) === String(COUNTED),
    { got, read: await whole() },
  );
  await shot("a1-counted");
  const before = asked;
  await page.evaluate(() =>
    window.__F__.put("data:endpoint:count", { path: "/count/x" }),
  );
  got = await until(shown, NONE);
  check(
    "A2 the endpoint edited: the count is gone, nothing else touched",
    String(got) === String(NONE) && asked === before,
    { got },
  );
  await shot("a2-endpoint-edited");
  await page.evaluate(() =>
    window.__F__.put("data:endpoint:count", { path: "/count" }),
  );
  got = await until(shown, COUNTED);
  check(
    "A3 put back: the count is back, nothing asked",
    String(got) === String(COUNTED) && asked === before,
    { got },
  );
  await page.evaluate(() => {
    const { ws, put } = window.__F__;
    const { schema } = ws.runtime.graph.getEntry("data:collection:count");
    put("data:collection:count", {
      schema: [
        ...schema,
        {
          id: "count-more",
          key: "more",
          type: "number",
          rollup: {
            from: { collectionId: "count", field: "count-up" },
            fn: "count",
          },
        },
      ],
    });
  });
  await page.waitForTimeout(800);
  got = await shown();
  check(
    "A4 a computed column added: the count stays",
    String(got) === String(COUNTED),
    { got },
  );

  // B
  await page.evaluate(() =>
    window.__F__.editor
      .getState()
      .openChecks(location.pathname.split("/").at(-1)),
  );
  await page.waitForTimeout(1200);
  const panel = page.locator(".datatable-panel");
  const unknown = panel.getByRole("button", { name: T.unknown });
  if (await unknown.count()) await unknown.first().click();
  await page.waitForTimeout(400);
  /** Whether the wheel brings the last of a list that is taller than the panel into view. */
  const wheelsTo = async (last) => {
    const box = await panel.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 5000);
    await page.waitForTimeout(400);
    const at = await last.boundingBox();
    const from = at.y + at.height <= box.y + box.height + 1;
    await page.mouse.wheel(0, -5000);
    await page.waitForTimeout(400);
    return from && (await last.boundingBox()).y > at.y;
  };
  check(
    "B0 the wheel reaches the last line",
    await wheelsTo(panel.locator(".datatable-check-line").last()),
    { lines: await panel.locator(".datatable-check-line").count() },
  );
  for (const [name, text] of Object.entries(T.stop)) {
    const line = panel
      .locator(".datatable-check-line")
      .filter({
        has: page.locator(".datatable-check-object", {
          hasText: new RegExp(`^${name}( ·|$)`),
        }),
      })
      .first();
    const at = asked;
    let said = "";
    if (await line.count()) {
      await line.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await line.getByRole("button", { name: T.readAll }).click();
      const stop = line.locator(".datatable-check-read-stop");
      await stop.waitFor({ timeout: 40000 }).catch(() => {});
      said = (await stop.count()) ? await stop.innerText() : "";
      await line.scrollIntoViewIfNeeded();
    }
    check(`B ${name}`, said.includes(text), { said, asked: asked - at });
  }
  await shot("b-stops");

  await page.evaluate(async () => {
    const projectId = location.pathname.split("/").at(-1);
    await window.__F__.store.getState().applyDataChange(
      {
        origin: "user",
        ops: Array.from({ length: 24 }, (_, i) => ({
          op: "define_variable",
          definition: { name: `v${i}`, type: "string", persist: false },
        })),
      },
      { projectId },
    );
    window.__F__.editor.getState().openVariables(projectId);
  });
  await page.waitForTimeout(1000);
  check(
    "B9 the variable list scrolls too",
    await wheelsTo(panel.getByText("v23", { exact: true }).last()),
    {},
  );

  // C
  await page.evaluate(() =>
    window.__F__.editor.getState().openApiEditor("two", "params"),
  );
  await page.waitForTimeout(1200);
  await shot("c-api-editor");
  const editor = await panel.innerText();
  if (T.param)
    check(
      "C each hierarchy by its name, and the one the address answers",
      ["Assembly", "Location"].every((name) =>
        editor.includes(T.param(name)),
      ) && editor.includes(T.template),
      {
        lines: editor
          .split("\n")
          .filter((line) => /부모 파라미터|단계별/.test(line)),
      },
    );
  const answers = panel
    .getByRole("button", { name: T.template ?? /hierarchy/i })
    .first();
  await answers.scrollIntoViewIfNeeded();
  await answers.click();
  await page.waitForTimeout(400);
  const options = await page.getByRole("option").allTextContents();
  await shot("c-options");
  await page.getByRole("option", { name: "Location" }).click();
  await page.waitForTimeout(800);
  const format = await page.evaluate(
    () =>
      window.__F__.ws.runtime.graph.getEntry("data:endpoint:two")
        .querySerialization,
  );
  check(
    "C picking Location writes its field",
    format.childTemplateField === "place",
    { options, format },
  );

  // D
  await page.evaluate(() =>
    window.__F__.editor.getState().openTableEditor("own"),
  );
  await page.waitForTimeout(1200);
  await panel
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "parts.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "id,name,boss,size,due\nA,Alpha,,1,2026-01-01\nB,Beta,A,2,2026-01-02\nC,Gamma,A,3,2026-01-03\n",
      ),
    });
  await page.waitForTimeout(800);
  await shot("d-import");
  const boss = panel.locator(".datatable-import-col", { hasText: "boss" });
  const offer = boss.locator(".datatable-import-col-suggestion button");
  // (Every row's action stands in one column, the offer under its own.)
  const lefts = await panel
    .locator(
      ".datatable-import-col > .react-aria-Select, .datatable-import-col-suggestion",
    )
    .evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().left)),
    );
  check(
    "D0 the actions and the offer stand in one column",
    lefts.length === 6 && new Set(lefts).size === 1,
    { lefts },
  );
  await offer.click();
  await page.waitForTimeout(400);
  const offers = await page.getByRole("option").allTextContents();
  await shot("d-import-offers");
  await page.getByRole("option", { name: T.offer }).click();
  await page.waitForTimeout(300);
  await shot("d-import-picked");
  await panel
    .locator('.datatable-import-actions [data-variant="primary"]')
    .click();
  await page.waitForTimeout(1200);
  const own = await page.evaluate(() => {
    const entry = window.__F__.ws.runtime.graph.getEntry("data:collection:own");
    return {
      keyField: entry.keyField,
      boss: entry.schema.find((f) => f.key === "boss"),
      rows: entry.mockData.length,
    };
  });
  check(
    "D the offered hierarchy is declared with the key",
    own.keyField === "own-id" &&
      !!own.boss?.reference?.hierarchy &&
      own.rows === 3,
    { offers, own },
  );
  await shot("d-imported");
} catch (error) {
  check("run", false, { error: error.message });
  await shot("error");
}
check("page errors 0", errors.length === 0, errors);
await browser.close();
server.close();
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
