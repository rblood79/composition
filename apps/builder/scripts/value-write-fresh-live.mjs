#!/usr/bin/env node
// 값 쓰기 뒤의 Canvas record = 새로고침해 다시 연 문서의 record (2026-11-29 — `originKeyWriteSweep.test.ts`
// 가 찾은 기존 결함의 live 확인). 실제 Builder 에서 SelectBoxGroup · ActionBar · ListBox · ProgressBar · ComboBox · Table 을 놓고
// 값을 쓴 뒤, 그 Canvas record 를 새로고침한 문서의 것과 비교한다 — 기대값은 이 파일에 적었다.
//   1 SelectBoxGroup `isDisabled` — 항목 Checkbox 의 파생 `isDisabled` 가 쓴 직후 · 새로고침 뒤 모두 true
//     (전에는 새로 연 문서만 false — Canvas 가 활성 check box 를 그렸다)
//   2 ActionBar `isEmphasized` — 버튼 Badge 의 파생 `staticColor` 가 두 번 모두 white
//   3 ListBox `selectionMode: none` — 항목 check box 라벨의 파생 색이 두 번 같다
//   3b ProgressBar `staticColor` auto → white — 라벨 · 값 글자의 파생 scheme 이 두 번 모두 white
//   3c ComboBox `isDisabled` — 여는 Button 의 파생 `isDisabled` 가 두 번 모두 true
//   4 Table — 마지막 Column `align` · Table `density` · `allowsCellSelection` · 마지막 Cell opacity 를 쓴 뒤
//     Column 의 `_columnPlace` 가 서로 다르고 (0 · 1 · 2 …), 데이터 Cell 마다 `_columnKey` (선택 열의 칸 제외), Table 에
//     `_tableColumns`
//   4b Table 구조 편집 — 마지막 Column 고정 (`defaultPinned: start`), Column · 칸에 Text 넣기, 칸 안 frame 에
//     선택 Checkbox 를 넣었다가 undo: Column 의 `_pinned` 와 숨은 칸 수가 쓴 직후 · 새로고침 뒤 같다
//   5 쓴 뒤의 Canvas record 전체 = 새로고침해 다시 연 문서의 record
//   page error 0
//
//   BROWSER=webkit BUILDER_URL=http://localhost:5173 node apps/builder/scripts/value-write-fresh-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/value-write-fresh-live";
mkdirSync(OUT, { recursive: true });
const REPO = process.cwd();
const BASE = process.env.BUILDER_URL ?? "http://localhost:5173";
const WEBKIT = process.env.BROWSER === "webkit";
const NAME = WEBKIT ? "webkit" : "chrome";
const results = [];
const record = (id, pass, detail) => {
  results.push({ id, pass, detail });
  process.stdout.write(
    `${pass ? "PASS" : "FAIL"} [${NAME}] ${id} — ${JSON.stringify(detail).slice(0, 900)}\n`,
  );
};
const state = JSON.parse(
  readFileSync(
    process.env.AUTH_STATE ?? `${REPO}/apps/builder/scripts/.auth-session.json`,
    "utf8",
  ),
);
state.origins = (state.origins ?? []).map((o) => ({ ...o, origin: BASE }));
const browser = WEBKIT
  ? await webkit.launch()
  : await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  storageState: state,
  viewport: { width: 1600, height: 1000 },
});
const errors = [];
const page = await context.newPage();
page.on("pageerror", (e) => errors.push(`builder: ${e.message}`));
const settle = (ms = 250) => page.waitForTimeout(ms);
const ORIGINS = [
  "selectboxgroup",
  "actionbar",
  "listbox",
  "progressbar",
  "combobox",
  "table",
];

/** Every Canvas record (type · props · derived · hidden) and the values the checks read. */
const snapshot = () =>
  page.evaluate(() => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root;
    const all = [...r.canvasInputs.values()];
    const under = (type) => {
      const out = [];
      for (const top of all.filter((x) => r.typeOf(x) === type)) {
        const visit = (id) => {
          const rec = r.canvasInputs.get(id);
          if (!rec) return;
          out.push(rec);
          rec.children.forEach(visit);
        };
        visit(top.id);
      }
      return out;
    };
    const ofType = (list, type) => list.filter((x) => r.typeOf(x) === type);
    const table = under("Table");
    return {
      records: Object.fromEntries(
        all.map((x) => [
          x.id,
          JSON.stringify([
            r.typeOf(x),
            x.props,
            x.derivedProps ?? null,
            x.hidden === true,
            x.children,
          ]),
        ]),
      ),
      boxes: ofType(under("SelectBoxGroup"), "Checkbox").map(
        (x) => x.derivedProps?.isDisabled ?? null,
      ),
      badges: ofType(under("ActionBar"), "Badge").map(
        (x) => x.derivedProps?.staticColor ?? null,
      ),
      labels: ofType(under("ListBox"), "Label").map(
        (x) => x.derivedProps?.color ?? null,
      ),
      schemes: under("ProgressBar")
        .map((x) => x.derivedProps?.staticColor)
        .filter((x) => x !== undefined),
      triggers: ofType(under("ComboBox"), "Button")
        .filter((x) => x.derivedProps?.fieldButton !== undefined)
        .map((x) => x.derivedProps?.isDisabled ?? null),
      places: ofType(table, "Column").map((x) => x.props._columnPlace ?? null),
      keys: ofType(table, "Cell").map((x) => x.props._columnKey ?? null),
      columns: typeof ofType(table, "Table")[0]?.props._tableColumns,
      pins: ofType(table, "Column").map((x) => x.props._pinned ?? null),
      hiddenCells: ofType(table, "Cell").filter((x) => x.hidden === true)
        .length,
    };
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await settle(300);
  await page.keyboard.type(`value write fresh live ${NAME}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await settle(1500);
  await page.evaluate(
    ({ ORIGINS }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = ws.root;
      const c = h.commands;
      const placed = {};
      for (const origin of ORIGINS) {
        const id = ws.newId("node");
        ws.execute(
          c.insertNodes({
            parent: { kind: "node", id: "project:node:home-body" },
            entries: [
              {
                kind: "node",
                id,
                definitionId: `lib:definition:origin-component-${origin}`,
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
        placed[origin] = id;
      }
      const prop = (id, key, value) => {
        try {
          ws.execute(
            c.setFields({
              targets: [{ kind: "node", id }],
              props: { [key]: { kind: "set", value } },
            }),
          );
        } catch (error) {
          throw new Error(`${key}: ${error?.code ?? ""} ${error?.message}`);
        }
      };
      const last = (type) =>
        ws.positionOfRecord(
          [...r.canvasInputs.values()]
            .filter((x) => r.typeOf(x) === type)
            .at(-1).id,
        ).target;
      prop(placed.selectboxgroup, "isDisabled", true);
      prop(placed.actionbar, "isEmphasized", true);
      prop(placed.listbox, "selectionMode", "none");
      prop(placed.progressbar, "staticColor", "auto");
      prop(placed.progressbar, "staticColor", "white");
      prop(placed.combobox, "isDisabled", true);
      ws.execute(
        c.setFields({
          targets: [last("Column")],
          props: { align: { kind: "set", value: "center" } },
        }),
      );
      prop(placed.table, "density", "compact");
      prop(placed.table, "allowsCellSelection", true);
      ws.execute(
        c.setFields({
          targets: [last("Cell")],
          visual: { opacity: { kind: "set", value: 0.5 } },
        }),
      );
      // (Table 안의 구조 편집 — Column 을 고정하고, Column · 칸에 노드를 넣고, 칸 안 frame 에 선택
      //  Checkbox 를 넣었다가 되돌린다: 열 투영 · 선택 부품이 새로 연 문서와 같다.)
      const node = (id, definitionId, props = {}) => ({
        kind: "node",
        id,
        definitionId,
        children: [],
        props,
        visual: {},
        sizing: {},
        descendantOverrides: [],
      });
      const put = (parent, entry) =>
        ws.execute(
          c.insertNodes({
            parent,
            entries: [entry],
            rootIds: [entry.id],
            newId: ws.newId,
          }),
        );
      const text = (value) =>
        node(ws.newId("node"), "lib:definition:text", {
          children: { kind: "set", value },
        });
      ws.execute(
        c.setFields({
          targets: [last("Column")],
          props: { defaultPinned: { kind: "set", value: "start" } },
        }),
      );
      put(last("Column"), text("in column"));
      put(last("Cell"), text("in cell"));
      const holder = ws.newId("node");
      put(last("Cell"), node(holder, "lib:definition:type-frame"));
      put(
        { kind: "node", id: holder },
        node(ws.newId("node"), "lib:definition:origin-component-checkbox", {
          slot: { kind: "set", value: "selection" },
        }),
      );
      ws.undo();
    },
    { ORIGINS },
  );
  await settle(800);
  const written = await snapshot();
  await page.screenshot({ path: `${OUT}/${NAME}-written.png` });
  await settle(1500);
  await page.reload();
  await page.waitForFunction(
    () => {
      const r = window.__COMPOSITION_CATALOG__?.workspace?.root;
      return (
        !!r && [...r.canvasInputs.values()].some((x) => r.typeOf(x) === "Table")
      );
    },
    null,
    { timeout: 60000 },
  );
  await settle(2000);
  const fresh = await snapshot();
  await page.screenshot({ path: `${OUT}/${NAME}-reopened.png` });

  const all = (list, value) =>
    list.length > 0 && list.every((x) => x === value);
  record(
    "1 SelectBoxGroup isDisabled — 항목 Checkbox 의 파생 isDisabled 가 쓴 직후 · 새로고침 뒤 모두 true",
    all(written.boxes, true) && all(fresh.boxes, true),
    { written: written.boxes, fresh: fresh.boxes },
  );
  record(
    "2 ActionBar isEmphasized — Badge 의 파생 staticColor 가 두 번 모두 white",
    all(written.badges, "white") && all(fresh.badges, "white"),
    { written: written.badges, fresh: fresh.badges },
  );
  record(
    "3 ListBox selectionMode none — check box 라벨의 파생 색이 두 번 같다",
    written.labels.length > 0 &&
      JSON.stringify(written.labels) === JSON.stringify(fresh.labels),
    { written: written.labels, fresh: fresh.labels },
  );
  record(
    "3b ProgressBar staticColor auto → white — 라벨 · 값 글자의 파생 scheme 이 두 번 모두 white",
    all(written.schemes, "white") && all(fresh.schemes, "white"),
    { written: written.schemes, fresh: fresh.schemes },
  );
  record(
    "3c ComboBox isDisabled — 여는 Button 의 파생 isDisabled 가 두 번 모두 true",
    all(written.triggers, true) && all(fresh.triggers, true),
    { written: written.triggers, fresh: fresh.triggers },
  );
  const table = (shot) =>
    shot.places.length > 1 &&
    new Set(shot.places).size === shot.places.length &&
    // (The Builder's first Column is the selection column — its cell names none.)
    shot.keys.filter((key) => typeof key === "string").length >= 3 &&
    shot.keys.filter((key) => typeof key !== "string").length <= 1 &&
    shot.columns === "string";
  record(
    "4 Table — Column 자리가 서로 다르고 데이터 Cell 마다 열 키 · Table 에 열 목록 (쓴 직후 · 새로고침 뒤)",
    table(written) && table(fresh),
    {
      written: [written.places, written.keys, written.columns],
      fresh: [fresh.places, fresh.keys, fresh.columns],
    },
  );
  record(
    "4b Table 구조 편집 — Column 고정 표식이 쓴 직후 · 새로고침 뒤 같고 (start 포함), 선택 Checkbox 를 되돌린 뒤 숨은 칸 수도 같다",
    written.pins.includes("start") &&
      JSON.stringify(written.pins) === JSON.stringify(fresh.pins) &&
      written.hiddenCells === fresh.hiddenCells,
    {
      written: [written.pins, written.hiddenCells],
      fresh: [fresh.pins, fresh.hiddenCells],
    },
  );
  const ids = [
    ...new Set([
      ...Object.keys(written.records),
      ...Object.keys(fresh.records),
    ]),
  ];
  const differ = ids.filter((id) => written.records[id] !== fresh.records[id]);
  record(
    "5 쓴 뒤의 Canvas record 전체 = 새로고침해 다시 연 문서의 record",
    ids.length > 100 && differ.length === 0,
    {
      records: ids.length,
      differ: differ.length,
      first: differ[0]
        ? [
            differ[0].split("::").at(-1),
            written.records[differ[0]]?.slice(0, 200),
            fresh.records[differ[0]]?.slice(0, 200),
          ]
        : null,
    },
  );
} catch (error) {
  record("harness", false, String(error?.stack ?? error).slice(0, 800));
}
record("page error 0", errors.length === 0, errors.slice(0, 5));
writeFileSync(
  `${OUT}/${NAME}-results.json`,
  JSON.stringify({ browser: NAME, results }, null, 2),
);
await browser.close();
const failed = results.filter((r) => !r.pass);
process.stdout.write(
  failed.length
    ? `[${NAME}] FAIL ${failed.length} / ${results.length}\n`
    : `[${NAME}] ALL PASS ${results.length}\n`,
);
process.exit(failed.length ? 1 : 0);
