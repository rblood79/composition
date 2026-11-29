#!/usr/bin/env node
// ADR-326 후속 live — 단계 표 (`levelParent`) 를 연결한 Cascader 에서 그 표의 행이 바뀐 뒤 (2026-11-29,
// ADR-322 부터 있던 결함 — 단계 목록만 다시 해석해 여는 Button 의 값 글자 · drill 의 경로 줄 · 「뒤로」 가
// 옛 값으로 남았다). 실제 Builder 에서 분류 (cats) · 하위 분류 (subs) 두 표에 연결한 Cascader 셋
// (columns · tree · drill, 모두 「Open」 · 시작 값 C1-3) 을 놓고 Data 표를 바꾼다 — 기대값은 이 파일에 적었다.
//   1 처음: 값 글자 「Drink / Sub 1-3」 (세 방식)
//   2 값의 행 이름을 바꾸면 (set_cell) 값 글자 「Drink / Renamed」 · 그 Canvas record = 새로고침해 다시 연 문서의 것
//   3 값의 행을 지우면 (remove_rows) 값 글자 「C1-3」 (행 없는 key — 새 root 와 같음) · drill 의 「뒤로」 숨음 ·
//     Canvas record = 다시 연 문서의 것
//   4 하위 표에 key 가 겹치는 행을 넣으면 Description 자리 알림 (「… the key repeats」 · 한국어 「… key 가 겹친다」) 이 보이고, 그 행을 지우면
//     사라진다 · 두 번 모두 Canvas record = 다시 연 문서의 것
//   5 drill 필드를 detach 하고 그 Description 을 frame 으로 감싼 뒤 같은 4 — 알림이 frame 안 Description 에서
//     보였다 사라진다 · record = 다시 연 문서의 것
//   page error 0
//
//   BROWSER=webkit BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr326-refresh-live.mjs <out-dir>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const OUT = process.argv[2] ?? "/private/tmp/adr326-refresh-live";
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
const MODES = ["columns", "tree", "drill"];
const CATS = [
  { id: "C0", name: "Food" },
  { id: "C1", name: "Drink" },
];
const SUBS = CATS.flatMap((cat, i) =>
  Array.from({ length: 5 }, (_, j) => ({
    code: `C${i}-${j}`,
    name: `Sub ${i}-${j}`,
    categoryId: cat.id,
  })),
);
const VALUE_ROW = SUBS.findIndex((row) => row.code === "C1-3");

/** Each field's records as the Canvas holds them (props · derived · hidden), its value text, its 「Back」. */
const snapshot = () =>
  page.evaluate(() => {
    const r = window.__COMPOSITION_CATALOG__.workspace.root;
    const out = {};
    for (const field of [...r.canvasInputs.values()].filter(
      (x) => r.typeOf(x) === "Cascader",
    )) {
      const rows = [];
      let back = null;
      const visit = (id) => {
        const rec = r.canvasInputs.get(id);
        if (!rec) return;
        rows.push(
          `${r.typeOf(rec)}|${rec.hidden === true}|${JSON.stringify(rec.props.children ?? null)}|${JSON.stringify(rec.derivedProps ?? null)}`,
        );
        if (rec.props.slot === "back")
          back = rec.hidden === true ? "hidden" : "shown";
        for (const child of rec.children) visit(child);
      };
      visit(field.id);
      const button = field.children
        .map((id) => r.canvasInputs.get(id))
        .find((x) => x && r.typeOf(x) === "Button");
      const text = button?.children
        .map((id) => r.canvasInputs.get(id))
        .map((x) => x?.derivedProps?.children)
        .find((x) => typeof x === "string");
      const partOf = (node) => {
        for (const id of node.children) {
          const part = r.canvasInputs.get(id);
          if (!part) continue;
          if (r.typeOf(part) === "Description") return part;
          if (r.typeOf(part) === "frame") {
            const inner = partOf(part);
            if (inner) return inner;
          }
        }
        return undefined;
      };
      const description = partOf(field);
      const notice =
        description && description.hidden !== true
          ? (description.derivedProps?.children ??
            description.props.children ??
            null)
          : null;
      out[field.props.label] = { rows, text, back, notice };
    }
    return out;
  });
const change = (ops) =>
  page.evaluate(
    async ({ ops }) => {
      const { useDataStore } = await import("/src/builder/stores/data.ts");
      await useDataStore
        .getState()
        .applyDataChange(
          { origin: "user", ops },
          { projectId: location.pathname.split("/").at(-1) },
        );
    },
    { ops },
  );
const reopened = async () => {
  await settle(1500);
  await page.reload();
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    { timeout: 30000 },
  );
  await page.waitForFunction(
    () => {
      const r = window.__COMPOSITION_CATALOG__.workspace.root;
      return (
        [...r.canvasInputs.values()].filter(
          (x) => r.typeOf(x) === "CascaderItem",
        ).length >= 30
      );
    },
    null,
    { timeout: 60000 },
  );
  await settle(2000);
  return snapshot();
};
const same = (a, b) =>
  MODES.map((mode) => {
    const x = a[mode]?.rows ?? [];
    const y = b[mode]?.rows ?? [];
    const differ = x.filter((row, i) => row !== y[i]);
    return {
      mode,
      records: x.length,
      differ: differ.length + Math.abs(x.length - y.length),
      first: differ[0] ?? null,
    };
  });

try {
  await page.goto(`${BASE}/dashboard`);
  await page
    .getByRole("button", { name: /new project/i })
    .first()
    .click();
  await settle(300);
  await page.keyboard.type(`adr326 refresh live ${NAME}`);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/builder\//, { timeout: 30000 });
  await page.waitForFunction(
    () => window.__COMPOSITION_CATALOG__?.workspace,
    null,
    {
      timeout: 30000,
    },
  );
  await settle(1500);
  await change([
    {
      op: "create_collection",
      id: "cats",
      name: "cats",
      schema: [
        { id: "c-id", key: "id", type: "string" },
        { id: "c-name", key: "name", type: "string" },
      ],
    },
    { op: "insert_rows", collectionId: "cats", rows: CATS },
    {
      op: "create_collection",
      id: "subs",
      name: "subs",
      schema: [
        { id: "s-id", key: "code", type: "string" },
        { id: "s-name", key: "name", type: "string" },
        { id: "s-cat", key: "categoryId", type: "string" },
      ],
    },
    { op: "insert_rows", collectionId: "subs", rows: SUBS },
  ]);
  await page.evaluate(
    ({ MODES }) => {
      const h = window.__COMPOSITION_CATALOG__;
      const ws = h.workspace;
      const r = ws.root;
      const c = h.commands;
      const graph = ws.runtime.graph;
      const ctx = {
        graph,
        records: ws.root.domInputs,
        selection: () => [],
        itemOfRecord: (i) => ws.itemOfRecord(i),
        pageContent: () => ({ kind: "node", id: "project:node:home-body" }),
        newId: ws.newId,
      };
      const bind = (id, collection, fieldMap) =>
        ws.execute(
          h.binding.catalogBindingCommand(
            [{ kind: "node", id }],
            { collectionId: `data:collection:${collection}`, fieldMap },
            ws.newId,
          ),
        );
      const f = (id) => `data:field:${id}`;
      for (const mode of MODES) {
        const before = new Set(r.canvasInputs.keys());
        ws.execute(h.palette.catalogPaletteInsertPlan(ctx, "Cascader").command);
        const id = [...r.canvasInputs.values()].find(
          (x) => r.typeOf(x) === "Cascader" && !before.has(x.id),
        ).sourceId;
        bind(id, "cats", { value: f("c-id") });
        const level1 = graph
          .getEntry(id)
          .descendantOverrides.find(
            (o) =>
              o.kind === "fillSlot" &&
              o.address.templatePath.at(-1) ===
                "lib:template:component-cascader__list",
          )
          .childIds.find(
            (child) =>
              graph.getDefinition(graph.getEntry(child).definitionId)?.name ===
              "CascaderItem",
          );
        const level2 = ws.newId("node");
        ws.execute(
          c.insertCollectionItem({
            host: { kind: "node", id: level1 },
            entries: [
              {
                kind: "node",
                id: level2,
                definitionId: graph.getEntry(level1).definitionId,
                children: [],
                props: { id: { kind: "set", value: "level2" } },
                visual: {},
                sizing: {},
                descendantOverrides: [],
              },
            ],
            rootId: level2,
            key: "level2",
            newId: ws.newId,
          }),
        );
        bind(level2, "subs", { value: f("s-id"), levelParent: f("s-cat") });
        ws.execute(
          c.setFields({
            targets: [{ kind: "node", id }],
            props: {
              label: { kind: "set", value: mode },
              mode: { kind: "set", value: mode },
              defaultOpen: { kind: "set", value: true },
              defaultValue: { kind: "set", value: "C1-3" },
            },
          }),
        );
      }
      ws.selectItems([]);
    },
    { MODES },
  );
  await settle(2000);
  const first = await snapshot();
  record(
    "1 처음 값 글자 「Drink / Sub 1-3」",
    MODES.every((mode) => first[mode]?.text === "Drink / Sub 1-3"),
    Object.fromEntries(MODES.map((mode) => [mode, first[mode]?.text])),
  );

  await change([
    {
      op: "set_cell",
      collectionId: "subs",
      rowIndex: VALUE_ROW,
      fieldId: "s-name",
      value: "Renamed",
    },
  ]);
  await settle(1500);
  const renamed = await snapshot();
  const renamedAgain = await reopened();
  record(
    "2 값의 행 이름 변경 → 값 글자 「Drink / Renamed」 · record = 다시 연 문서",
    MODES.every((mode) => renamed[mode]?.text === "Drink / Renamed") &&
      same(renamed, renamedAgain).every(
        (s) => s.records > 10 && s.differ === 0,
      ),
    {
      text: Object.fromEntries(
        MODES.map((mode) => [mode, renamed[mode]?.text]),
      ),
      same: same(renamed, renamedAgain),
    },
  );

  await change([
    { op: "remove_rows", collectionId: "subs", rowIndexes: [VALUE_ROW] },
  ]);
  await settle(1500);
  const removed = await snapshot();
  await page.screenshot({ path: `${OUT}/${NAME}-removed.png` });
  const removedAgain = await reopened();
  record(
    "3 값의 행 삭제 → 값 글자 「C1-3」 · drill 「뒤로」 숨음 · record = 다시 연 문서",
    MODES.every((mode) => removed[mode]?.text === "C1-3") &&
      removed.drill?.back === "hidden" &&
      same(removed, removedAgain).every(
        (s) => s.records > 10 && s.differ === 0,
      ),
    {
      text: Object.fromEntries(
        MODES.map((mode) => [mode, removed[mode]?.text]),
      ),
      back: removed.drill?.back,
      backBefore: renamed.drill?.back,
      same: same(removed, removedAgain),
    },
  );

  await change([
    {
      op: "insert_rows",
      collectionId: "subs",
      rows: [{ code: "C1-1", name: "Again", categoryId: "C1" }],
    },
  ]);
  await settle(1500);
  const repeated = await snapshot();
  const repeatedAgain = await reopened();
  await change([
    { op: "remove_rows", collectionId: "subs", rowIndexes: [SUBS.length - 1] },
  ]);
  await settle(1500);
  const single = await snapshot();
  const singleAgain = await reopened();
  record(
    "4 key 겹침 → 알림 보임 · 지우면 사라짐 · record = 다시 연 문서",
    MODES.every(
      (mode) =>
        /the key repeats|key 가 겹친다/.test(
          String(repeated[mode]?.notice ?? ""),
        ) && single[mode]?.notice === null,
    ) &&
      [...same(repeated, repeatedAgain), ...same(single, singleAgain)].every(
        (s) => s.records > 10 && s.differ === 0,
      ),
    {
      repeated: Object.fromEntries(
        MODES.map((mode) => [mode, repeated[mode]?.notice]),
      ),
      single: Object.fromEntries(
        MODES.map((mode) => [mode, single[mode]?.notice]),
      ),
      same: [...same(repeated, repeatedAgain), ...same(single, singleAgain)],
    },
  );

  const framedIn = await page.evaluate(() => {
    const h = window.__COMPOSITION_CATALOG__;
    const ws = h.workspace;
    const r = ws.root;
    const field = () =>
      [...r.canvasInputs.values()].find(
        (x) => r.typeOf(x) === "Cascader" && x.props.label === "drill",
      );
    ws.execute(
      h.commands.detachInstances({ ids: [field().sourceId], newId: ws.newId }),
    );
    const description = field()
      .children.map((id) => r.canvasInputs.get(id))
      .find((x) => x && r.typeOf(x) === "Description");
    ws.execute(
      h.commands.groupNodes({
        ids: [description.sourceId],
        group: {
          kind: "node",
          id: ws.newId("node"),
          definitionId: "lib:definition:type-frame",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
        newId: ws.newId,
      }),
    );
    ws.selectItems([]);
    const frame = field()
      .children.map((id) => r.canvasInputs.get(id))
      .find((x) => x && r.typeOf(x) === "frame");
    return (
      frame?.children.map((id) => r.typeOf(r.canvasInputs.get(id))) ?? null
    );
  });
  await settle(1500);
  await change([
    {
      op: "insert_rows",
      collectionId: "subs",
      rows: [{ code: "C1-1", name: "Again", categoryId: "C1" }],
    },
  ]);
  await settle(1500);
  const framedRepeated = await snapshot();
  const framedRepeatedAgain = await reopened();
  await change([
    { op: "remove_rows", collectionId: "subs", rowIndexes: [SUBS.length - 1] },
  ]);
  await settle(1500);
  const framedSingle = await snapshot();
  const framedSingleAgain = await reopened();
  const framedSame = [
    ...same(framedRepeated, framedRepeatedAgain),
    ...same(framedSingle, framedSingleAgain),
  ];
  record(
    "5 frame 으로 감싼 Description — key 겹침 → 알림 보임 · 지우면 사라짐 · record = 다시 연 문서",
    JSON.stringify(framedIn) === JSON.stringify(["Description"]) &&
      /the key repeats|key 가 겹친다/.test(
        String(framedRepeated.drill?.notice ?? ""),
      ) &&
      framedSingle.drill?.notice === null &&
      framedSame.every((s) => s.records > 10 && s.differ === 0),
    {
      framedIn,
      repeated: framedRepeated.drill?.notice,
      single: framedSingle.drill?.notice,
      same: framedSame,
    },
  );
} catch (error) {
  record(
    "실행 오류",
    false,
    String(error?.stack ?? error)
      .split("\n")
      .slice(0, 4)
      .join(" | "),
  );
}
record("page error 0", errors.length === 0, errors.slice(0, 4));
writeFileSync(`${OUT}/${NAME}.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.pass).length;
process.stdout.write(
  `\n[${NAME}] ${failed ? `FAIL ${failed}` : `ALL PASS ${results.length}`}\n`,
);
await browser.close();
process.exit(failed ? 1 : 0);
