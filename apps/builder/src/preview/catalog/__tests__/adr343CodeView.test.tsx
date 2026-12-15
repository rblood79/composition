import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  CollectionEntry,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setDataEntries,
} from "../../../../../../packages/shared/src/catalog/commands";
import { generateCodeView } from "../../../../../../packages/shared/src/codeView/generate";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogCodeViewData } from "../../../builder/catalogRuntime/codeView";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-343 Phase 6 — Code 보기: 경로 값 · 바깥 항목 값 · 기간 · 상대 날짜 · 관련 행 집계 · 한계 파생 ·
 * Meter 가 읽는 한계. 기대 코드는 손으로 적은 글자다 (생성기 출력에서 유도하지 않는다).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const collection = (
  id: string,
  name: string,
  schema: unknown[],
  mockData: unknown[],
  extra: Record<string, unknown> = {},
): CollectionEntry =>
  ({
    kind: "collection",
    id: `data:collection:${id}`,
    name,
    schema,
    mockData,
    useMockData: true,
    ...extra,
  }) as never;

const ENGINES = collection(
  "engines",
  "Engines",
  [
    { id: "f-eid", key: "id", type: "string" },
    { id: "f-ename", key: "name", type: "string" },
  ],
  [{ id: "e1", name: "Alpha" }],
);
const PARTS = collection(
  "parts",
  "Parts",
  [
    { id: "f-pid", key: "id", type: "string" },
    { id: "f-pengine", key: "engine", type: "string" },
    { id: "f-pfrom", key: "from", type: "string" },
    { id: "f-pto", key: "to", type: "string" },
  ],
  [{ id: "p1", engine: "e1", from: "2000-01-01", to: "" }],
  { periods: [{ id: "life", start: "f-pfrom", end: "f-pto" }] },
);

async function open(collections: CollectionEntry[], types = ["ListBox"]) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(types);
  h.workspace.execute(setDataEntries({ puts: collections }));
  const code = () =>
    generateCodeView({
      reader: h.workspace.runtime.graph,
      pageId: "project:page:home" as never,
      ...catalogCodeViewData(h.workspace.runtime.graph),
    }).code;
  const bind = (
    id: NodeId,
    collectionId: string,
    extra: Record<string, unknown> = {},
  ) =>
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id }], {
        ...catalogBindingRef({
          source: "dataTable",
          collectionId,
          name: collectionId,
        })!,
        ...extra,
      } as never),
    );
  return { h, code, bind };
}

const where = (...items: unknown[]) => ({
  view: { where: { id: "w", op: "and", items } },
});
const cond = (
  id: string,
  field: string,
  op: string,
  value: unknown,
  extra = {},
) => ({
  id,
  fields: [[`data:field:${field}`]],
  op,
  value,
  ...extra,
});

describe("ADR-343 Phase 6 — 경로 값 · 바깥 항목 값", () => {
  it("`!params.id` 는 useParams 의 값이고, 비어 있으면 조건을 건너뛴다", async () => {
    const { h, code, bind } = await open([ENGINES, PARTS]);
    const [list] = h.ids as [NodeId];
    bind(list, "parts", where(cond("c1", "f-pengine", "equals", "!params.id")));
    await settle();
    const out = code();
    expect(out).toContain("import {useParams} from 'react-router';");
    expect(out).toContain("let params = useParams();");
    expect(out).toContain("(!params.id || item.engine === params.id)");
    expect(out).not.toContain("'!params.id'");
    h.view.unmount();
  });

  it("`!row.<필드 id>` 는 바깥 목록 항목을 받는 함수 보기이고, 목록은 그 항목으로 부른다", async () => {
    const { h, code, bind } = await open([ENGINES, PARTS], ["ListBox"]);
    const [outer] = h.ids as [NodeId];
    bind(outer, "engines");
    await settle();
    const graph = h.workspace.runtime.graph;
    const node = graph.getEntry(outer) as NodeEntry;
    const itemId = node.descendantOverrides
      .find((o) => o.kind === "fillSlot")!
      .childIds.find(
        (id) => (graph.getEntry(id) as NodeEntry).repeat === true,
      )!;
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: itemId },
        entries: [
          {
            kind: "node",
            id: "project:node:inner",
            definitionId: catalogPaletteDefinitionId(graph.library, "ListBox"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:parts",
              fieldMap: {},
              ...where(cond("c1", "f-pengine", "equals", "!row.f-eid")),
            },
          } as never,
        ],
        rootIds: ["project:node:inner"],
        newId: h.workspace.newId,
      }),
    );
    await settle();
    const out = code();
    expect(out).toContain(
      "let partsView = (row) => parts\n    .filter(item =>\n      (row.id == null || row.id === '' || item.engine === row.id));",
    );
    expect(out).toContain("items={partsView(item)}");
    expect(out).not.toContain("'!row.f-eid'");
    h.view.unmount();
  });
});

describe("ADR-343 Phase 6 — 기간 · 상대 날짜", () => {
  it("validAt 은 기간의 두 필드와 기준 (없으면 지금) 을 읽는 validAt 호출이다", async () => {
    const { h, code, bind } = await open([ENGINES, PARTS]);
    const [list] = h.ids as [NodeId];
    bind(
      list,
      "parts",
      where({
        id: "v1",
        fields: [],
        op: "validAt",
        period: "life",
        value: "",
      }),
    );
    await settle();
    const out = code();
    expect(out).toContain("import {validAt} from '@composition/code';");
    expect(out).toContain(
      ".filter(item =>\n      validAt(item.from, item.to));",
    );
    h.view.unmount();
  });

  it("종료일 포함 · 기준 날짜 · 겹침 창이 호출의 인자로 나온다", async () => {
    const parts = collection(
      "parts",
      "Parts",
      PARTS.schema as never,
      PARTS.mockData as never,
      {
        periods: [
          { id: "life", start: "f-pfrom", end: "f-pto", endIncluded: true },
        ],
      },
    );
    const { h, code, bind } = await open([ENGINES, parts]);
    const [list] = h.ids as [NodeId];
    bind(
      list,
      "parts",
      where(
        {
          id: "v1",
          fields: [],
          op: "validAt",
          period: "life",
          value: "2024-05-01",
        },
        {
          id: "v2",
          fields: [],
          op: "overlaps",
          period: "life",
          value: ["2024-01-01", "2024-06-01"],
        },
      ),
    );
    await settle();
    const out = code();
    expect(out).toContain(
      "validAt(item.from, item.to, {endIncluded: true, at: '2024-05-01'}) &&",
    );
    expect(out).toContain(
      "overlaps(item.from, item.to, ['2024-01-01', '2024-06-01'], {endIncluded: true})",
    );
    h.view.unmount();
  });

  it("withinNext · withinLast 는 단위가 있는 호출이다 (정의 없는 daysUntil 이 아니다)", async () => {
    const { h, code, bind } = await open([ENGINES, PARTS]);
    const [list] = h.ids as [NodeId];
    bind(
      list,
      "parts",
      where(
        cond("c1", "f-pfrom", "withinNext", 30, { unit: "week" }),
        cond("c2", "f-pfrom", "withinLast", 2, { unit: "month" }),
      ),
    );
    await settle();
    const out = code();
    expect(out).toContain("withinNext(item.from, 30, 'week') &&");
    expect(out).toContain("withinLast(item.from, 2, 'month')");
    expect(out).toContain(
      "import {withinLast, withinNext} from '@composition/code';",
    );
    expect(out).not.toContain("daysUntil");
    expect(out).not.toContain("daysSince");
    h.view.unmount();
  });
});

const MOUNTS = collection(
  "mounts",
  "Mounts",
  [
    { id: "f-mid", key: "id", type: "string" },
    {
      id: "f-mengine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "engines", keyField: "f-eid" },
    },
    { id: "f-mqty", key: "qty", type: "number" },
    { id: "f-mstatus", key: "status", type: "string" },
  ],
  [{ id: "m1", engine: "e1", qty: 2, status: "ok" }],
);
const rollup = (extra: Record<string, unknown>) => ({
  from: { collectionId: "mounts", field: "f-mengine" },
  ...extra,
});

describe("ADR-343 Phase 6 — 관련 행 집계 필드", () => {
  it("집계 필드는 자식 행을 모으는 식이고, 부모 행은 그 열을 계산해 얻는다", async () => {
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-n",
          key: "mountCount",
          type: "number",
          rollup: rollup({ fn: "count" }),
        },
        {
          id: "f-q",
          key: "qtySum",
          type: "number",
          rollup: rollup({ fn: "sum", field: "f-mqty" }),
        },
        {
          id: "f-ok",
          key: "okCount",
          type: "number",
          rollup: rollup({
            fn: "count",
            where: {
              id: "w",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [["data:field:f-mstatus"]],
                  op: "equals",
                  value: "ok",
                },
              ],
            },
          }),
        },
        {
          id: "f-first",
          key: "firstMount",
          type: "string",
          rollup: rollup({
            fn: "first",
            field: "f-mid",
            orderBy: { field: "f-mid", direction: "descending" },
          }),
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, MOUNTS]);
    const [list] = h.ids as [NodeId];
    bind(list, "engines");
    await settle();
    const out = code();
    expect(out).toContain("let enginesDerived = {");
    expect(out).toContain(
      "  mountCount: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).length : null",
    );
    expect(out).toContain(
      "  qtySum: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).reduce((sum, child) => sum + Number(child.qty ?? 0), 0) : null",
    );
    expect(out).toContain(
      "  okCount: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id && child.status === 'ok').length : null",
    );
    expect(out).toContain(
      "  firstMount: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).toSorted((a, b) => compare(b.id, a.id))[0]?.id ?? null : null",
    );
    expect(out).toContain(
      "let engines = enginesData.map((item, _, all) => derived(item, enginesDerived, all));",
    );
    expect(out).toContain(
      "import {compare, derived, keyHeldOnce} from '@composition/code';",
    );
    expect(out).toContain("import mounts from './data/mounts';");
    h.view.unmount();
  });

  it("필드 제약이 거절하는 집계는 null 이고, 행 단위 수량은 모은 행의 단위가 하나일 때만 접는다 (ADR-341 결정 1)", async () => {
    const mounts = collection(
      "mounts",
      "Mounts",
      [
        ...(MOUNTS.schema as never[]).map((field: { id: string }) =>
          field.id === "f-mqty"
            ? { ...field, unit: { fieldId: "f-munit" } }
            : field,
        ),
        { id: "f-munit", key: "unit", type: "string" },
        { id: "f-mcode", key: "code", type: "number", aggregate: "none" },
      ],
      [{ id: "m1", engine: "e1", qty: 2, unit: "kg", code: 7 }],
    );
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-q",
          key: "qtySum",
          type: "number",
          rollup: rollup({ fn: "sum", field: "f-mqty" }),
        },
        {
          id: "f-c",
          key: "codeSum",
          type: "number",
          rollup: rollup({ fn: "sum", field: "f-mcode" }),
        },
        {
          id: "f-cc",
          key: "codeKinds",
          type: "number",
          rollup: rollup({ fn: "uniqueCount", field: "f-mcode" }),
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, mounts]);
    const [list] = h.ids as [NodeId];
    bind(list, "engines");
    await settle();
    const out = code();
    expect(out).toContain(
      "  qtySum: (item, all) => keyHeldOnce(all, 'id', item.id) ? (rows => (units => units.size === 1 && !units.has('') ? rows.reduce((sum, child) => sum + Number(child.qty ?? 0), 0) : null)(new Set(rows.filter(child => (child.qty ?? '') !== '').map(child => child.unit ?? ''))))(mounts.filter(child => child.engine === item.id)) : null",
    );
    expect(out).toContain("  codeSum: item => null,");
    expect(out).toContain(
      "  codeKinds: (item, all) => keyHeldOnce(all, 'id', item.id) ? new Set(mounts.filter(child => child.engine === item.id).map(child => child.code)).size : null",
    );
    h.view.unmount();
  });

  it("다른 부모의 행은 OR 두 번째 조건을 만족해도 세지 않는다", async () => {
    const where = {
      id: "w",
      op: "or",
      items: ["ok", "bad"].map((value) => ({
        id: value,
        fields: [["data:field:f-mstatus"]],
        op: "equals",
        value,
      })),
    };
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-n",
          key: "n",
          type: "number",
          rollup: rollup({ fn: "count", where }),
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, MOUNTS]);
    bind(h.ids[0] as NodeId, "engines");
    await settle();
    expect(code()).toContain(
      "n: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id && (child.status === 'ok' || child.status === 'bad')).length : null",
    );
    h.view.unmount();
  });

  it("기간이 있는 집계는 현재 유효한 행만 모은다", async () => {
    const mounts = collection(
      "mounts",
      "Mounts",
      [
        ...(MOUNTS.schema as never[]),
        { id: "f-mfrom", key: "from", type: "string" },
        { id: "f-mto", key: "to", type: "string" },
      ],
      MOUNTS.mockData as never,
      { periods: [{ id: "life", start: "f-mfrom", end: "f-mto" }] },
    );
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-live",
          key: "liveCount",
          type: "number",
          rollup: rollup({ fn: "count", period: "life" }),
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, mounts]);
    const [list] = h.ids as [NodeId];
    bind(list, "engines");
    await settle();
    expect(code()).toContain(
      "  liveCount: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id && validAt(child.from, child.to)).length : null",
    );
    h.view.unmount();
  });
});

describe("ADR-343 Phase 6 — 집계의 순서와 계산 단계", () => {
  const LEVELS = [
    { value: "normal", tone: "positive" },
    { value: "warn", tone: "notice" },
    { value: "action", tone: "negative" },
    { value: "unknown", tone: "notice" },
    { value: "over", tone: "negative" },
  ];
  const withLevel = collection(
    "mounts",
    "Mounts",
    [
      ...(MOUNTS.schema as never[]),
      { id: "f-mlevel", key: "level", type: "string", options: LEVELS },
    ],
    [{ id: "m1", engine: "e1", qty: 2, status: "ok", level: "warn" }],
  );

  it("선택지 필드의 최소 · 최대는 선택지 순서로 정한다 ([warn, over] → over)", async () => {
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-worst",
          key: "worst",
          type: "string",
          options: LEVELS,
          rollup: rollup({ fn: "max", field: "f-mlevel" }),
        },
        {
          id: "f-best",
          key: "best",
          type: "string",
          options: LEVELS,
          rollup: rollup({ fn: "min", field: "f-mlevel" }),
        },
        {
          id: "f-qmin",
          key: "qtyMin",
          type: "number",
          rollup: rollup({ fn: "min", field: "f-mqty" }),
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, withLevel]);
    const [list] = h.ids as [NodeId];
    bind(list, "engines");
    await settle();
    const out = code();
    const order = "['normal', 'warn', 'action', 'unknown', 'over']";
    expect(out).toContain(
      `  worst: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).map(child => child.level).filter(value => ${order}.includes(value)).toSorted(byOrder(${order})).at(-1) ?? null : null`,
    );
    expect(out).toContain(
      `  best: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).map(child => child.level).filter(value => ${order}.includes(value)).toSorted(byOrder(${order}))[0] ?? null : null`,
    );
    // (A plain field keeps the plain comparison.)
    expect(out).toContain(
      "  qtyMin: (item, all) => keyHeldOnce(all, 'id', item.id) ? mounts.filter(child => child.engine === item.id).map(child => child.qty).toSorted(compare)[0] ?? null : null",
    );
    expect(out).toContain(
      "import {byOrder, compare, derived, keyHeldOnce} from '@composition/code';",
    );
    h.view.unmount();
  });

  it("집계 · 한계 열이 수식 열보다 먼저다 — 수식이 집계 값을 읽는다", async () => {
    const engines = collection(
      "engines",
      "Engines",
      [
        ...(ENGINES.schema as never[]),
        {
          id: "f-peak",
          key: "peak",
          type: "number",
          rollup: rollup({ fn: "count" }),
        },
        {
          id: "f-cap",
          key: "capAlias",
          type: "number",
          formula: "'f-peak' * 2",
        },
      ],
      ENGINES.mockData as never,
    );
    const { h, code, bind } = await open([engines, MOUNTS]);
    const [list] = h.ids as [NodeId];
    bind(list, "engines");
    await settle();
    expect(code()).toContain(
      "let engines = enginesData.map((item, _, all) => derived(item, enginesDerived, all)).map(item => computed(item, enginesFields));",
    );
    h.view.unmount();
  });

  it("수식 값 필드의 한계는 그 수식을 먼저 계산해 읽는다 (집계 → 한계 → 수식 순서)", async () => {
    const gauges = collection(
      "gauges",
      "Gauges",
      [
        { id: "f-gid", key: "id", type: "string" },
        { id: "f-raw", key: "raw", type: "number" },
        {
          id: "f-used",
          key: "used",
          type: "number",
          formula: "'f-raw' * 2",
          limit: { max: 120 },
        },
        {
          id: "f-level",
          key: "usedLevel",
          type: "string",
          options: LEVELS,
          limitPart: { of: "f-used", part: "level" },
        },
      ],
      [{ id: "g1", raw: 30 }],
    );
    const { h, code, bind } = await open([gauges]);
    const [list] = h.ids as [NodeId];
    bind(list, "gauges");
    await settle();
    const out = code();
    expect(out).toContain(
      "  usedLevel: item => limitOf(computed(item, gaugesFields).used, {max: 120}).level,",
    );
    expect(out).toContain(
      "let gauges = gaugesData.map(item => derived(item, gaugesDerived)).map(item => computed(item, gaugesFields));",
    );
    h.view.unmount();
  });
});

describe("ADR-343 Phase 6 — 한계", () => {
  const USED = {
    id: "f-used",
    key: "used",
    type: "number",
    limit: { max: 120, warn: { at: 70 }, action: { at: 90 } },
  };
  const LEVEL = {
    id: "f-level",
    key: "usedLevel",
    type: "string",
    limitPart: { of: "f-used", part: "level" },
    options: [
      { value: "normal", tone: "positive" },
      { value: "warn", tone: "notice" },
      { value: "action", tone: "negative" },
      { value: "unknown", tone: "notice" },
      { value: "over", tone: "negative" },
    ],
  };
  const RATIO = {
    id: "f-ratio",
    key: "usedRatio",
    type: "number",
    limitPart: { of: "f-used", part: "ratio" },
  };
  const gauges = collection(
    "gauges",
    "Gauges",
    [{ id: "f-gid", key: "id", type: "string" }, USED, LEVEL, RATIO],
    [{ id: "g1", used: 75 }],
  );

  it("등급 · 사용률 필드는 한계를 읽는 열이다", async () => {
    const { h, code, bind } = await open([gauges]);
    const [list] = h.ids as [NodeId];
    bind(list, "gauges");
    await settle();
    const out = code();
    expect(out).toContain("let gaugesDerived = {");
    expect(out).toContain(
      "  usedLevel: item => limitOf(item.used, {max: 120, warn: {at: 70}, action: {at: 90}}).level,",
    );
    expect(out).toContain(
      "  usedRatio: item => limitOf(item.used, {max: 120, warn: {at: 70}, action: {at: 90}}).ratio,",
    );
    expect(out).toContain(
      "import {derived, limitOf} from '@composition/code';",
    );
    h.view.unmount();
  });

  it("값이 한계 있는 필드인 Meter 는 최소 · 최대 · 색을 그 한계에서 받는다", async () => {
    const { h, code, bind } = await open([gauges]);
    const [list] = h.ids as [NodeId];
    bind(list, "gauges");
    await settle();
    const graph = h.workspace.runtime.graph;
    const node = graph.getEntry(list) as NodeEntry;
    const itemId = node.descendantOverrides
      .find((o) => o.kind === "fillSlot")!
      .childIds.find(
        (id) => (graph.getEntry(id) as NodeEntry).repeat === true,
      )!;
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: itemId },
        entries: [
          {
            kind: "node",
            id: "project:node:meter",
            definitionId: catalogPaletteDefinitionId(graph.library, "Meter"),
            children: [],
            props: { value: { kind: "set", value: "{#f-used}" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as never,
        ],
        rootIds: ["project:node:meter"],
        newId: h.workspace.newId,
      }),
    );
    await settle();
    const out = code();
    expect(out).toContain(
      "{...meterLimit(item.used, {max: 120, warn: {at: 70}, action: {at: 90}})}",
    );
    expect(out).toContain(
      "import {derived, limitOf, meterLimit} from '@composition/code';",
    );
    h.view.unmount();
  });

  it("구간 비율 단계와 남은 양 방향은 인자로 나온다", async () => {
    const tanks = collection(
      "tanks",
      "Tanks",
      [
        { id: "f-tid", key: "id", type: "string" },
        {
          id: "f-left",
          key: "left",
          type: "number",
          limit: {
            max: 100,
            min: 10,
            warn: { at: 80, as: "percent" },
            direction: "down",
          },
        },
        {
          id: "f-lremaining",
          key: "leftRemaining",
          type: "number",
          limitPart: { of: "f-left", part: "remaining" },
        },
      ],
      [{ id: "t1", left: 50 }],
    );
    const { h, code, bind } = await open([tanks]);
    const [list] = h.ids as [NodeId];
    bind(list, "tanks");
    await settle();
    expect(code()).toContain(
      "  leftRemaining: item => limitOf(item.left, {max: 100, min: 10, warn: {at: 80, as: 'percent'}, direction: 'down'}).remaining,",
    );
    h.view.unmount();
  });

  it("다른 필드를 읽는 한계 값은 행의 읽기 식이다 (한 단계 참조 포함)", async () => {
    const models = collection(
      "models",
      "Models",
      [
        { id: "f-modid", key: "id", type: "string" },
        { id: "f-life", key: "life", type: "number" },
      ],
      [{ id: "m1", life: 500 }],
    );
    const units = collection(
      "units",
      "Units",
      [
        { id: "f-uid", key: "id", type: "string" },
        {
          id: "f-model",
          key: "model",
          type: "reference",
          reference: { collectionId: "models", keyField: "f-modid" },
        },
        {
          id: "f-hours",
          key: "hours",
          type: "number",
          limit: { max: ["f-model", "f-life"], min: 0 },
        },
        {
          id: "f-hlevel",
          key: "hoursLevel",
          type: "string",
          limitPart: { of: "f-hours", part: "level" },
          options: LEVEL.options,
        },
      ],
      [{ id: "u1", model: "m1", hours: 10 }],
    );
    const { h, code, bind } = await open([models, units]);
    const [list] = h.ids as [NodeId];
    bind(list, "units");
    await settle();
    expect(code()).toContain(
      "  hoursLevel: item => limitOf(item.hours, {max: targetRow(models, 'id', item.model)?.life, min: 0}).level,",
    );
    h.view.unmount();
  });
});

describe("ADR-347 Decision 6 — the units a limit compares", () => {
  const LEVEL_PART = {
    id: "t-level",
    key: "qtyLevel",
    type: "string",
    options: [
      { value: "normal", tone: "positive" },
      { value: "warn", tone: "notice" },
      { value: "action", tone: "negative" },
      { value: "unknown", tone: "notice" },
      { value: "over", tone: "negative" },
    ],
  };
  const tanks = (value: object) =>
    collection(
      "tanks",
      "Tanks",
      [
        { id: "t-id", key: "id", type: "string" },
        { id: "t-unit", key: "unit", type: "string" },
        // (kg against L is refused by the document check — the paired unit is read per row.)
        { id: "t-cap", key: "cap", type: "number", unit: { text: "kg" } },
        {
          id: "t-qty",
          key: "qty",
          type: "number",
          ...value,
          limit: { max: ["t-cap"] },
        },
        { ...LEVEL_PART, limitPart: { of: "t-qty", part: "level" } },
      ],
      [{ id: "k1", unit: "kg", cap: 100, qty: 90 }],
    );

  it("a fixed or paired value unit goes with each compared step's unit; no declared unit, no units", async () => {
    for (const [value, written] of [
      [
        { unit: { text: "kg" } },
        "  qtyLevel: item => limitOf(item.qty, {max: item.cap, units: {value: 'kg', max: 'kg'}}).level,",
      ],
      [
        { unit: { fieldId: "t-unit" } },
        "  qtyLevel: item => limitOf(item.qty, {max: item.cap, units: {value: item.unit, max: 'kg'}}).level,",
      ],
      [{}, "  qtyLevel: item => limitOf(item.qty, {max: item.cap}).level,"],
    ] as const) {
      const { h, code, bind } = await open([tanks(value)]);
      const [list] = h.ids as [NodeId];
      bind(list, "tanks");
      await settle();
      expect(code()).toContain(written);
      h.view.unmount();
    }
  });
});
