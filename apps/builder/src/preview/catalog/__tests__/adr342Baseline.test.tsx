import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogTableTotalsCommand } from "../../../builder/catalogRuntime/tableTotals";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-315 Phase 5 증분 5d — a Table whose binding names its rows' child rows (breakdown §5.4
 * 「계층 데이터」 — the binding's parent ID field or children field, a Tree's roles): its rows are a
 * tree (RAC nested Rows · `treeColumn` — the first data Column), every row collapsed at first; every
 * level is searched (a match keeps its path) · sorted (among its siblings) · totalled; the page ·
 * window count top rows.
 *
 * Fixture (Name · Type · Status, parent): p1 Bora B 2 · p2 Chan A 1 (p1) · p3 Ara B 3 (p1) ·
 * p4 Dana A 5 · p5 Eun A — (p4) · p6 Gim B 4 (p2).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-type", key: "type", type: "string" },
  { id: "f-status", key: "status", type: "number" },
];
/** U2 — 부모 필드가 계산 필드 (`pid` 를 그대로 읽는 식). */
const COMPUTED = {
  id: "calc",
  name: "Calc",
  schema: [
    ...SCHEMA,
    { id: "f-pid", key: "pid", type: "string" },
    { id: "f-parent", key: "parent", type: "string", formula: "'f-pid'" },
  ],
  mockData: [
    { id: "p1", name: "Bora", type: "B", status: 2, pid: null },
    { id: "p2", name: "Chan", type: "A", status: 1, pid: "p1" },
    { id: "p3", name: "Ara", type: "B", status: 3, pid: "p1" },
  ],
  useMockData: true,
};
/** 데이터 나 (breakdown §3) — 부모 칸이 비어 있다: E ─ M1 ─ P1 · P2, E ─ M2. */
const PARTS = {
  id: "parts",
  name: "Parts",
  schema: [...SCHEMA, { id: "f-parent", key: "parent", type: "string" }],
  // (Status = the weight: Name · Type · Status are the Table's three Columns.)
  mockData: [
    { id: "E", name: "E", type: "", parent: null, status: null },
    { id: "M1", name: "M1", type: "", parent: "E", status: null },
    { id: "P1", name: "P1", type: "", parent: "M1", status: 40 },
    { id: "P2", name: "P2", type: "", parent: "M1", status: 20 },
    { id: "M2", name: "M2", type: "", parent: "E", status: 40 },
  ],
  useMockData: true,
};
const FLAT = {
  id: "people",
  name: "People",
  schema: [...SCHEMA, { id: "f-parent", key: "parent", type: "string" }],
  mockData: [
    { id: "p1", name: "Bora", type: "B", status: 2, parent: null },
    { id: "p2", name: "Chan", type: "A", status: 1, parent: "p1" },
    { id: "p3", name: "Ara", type: "B", status: 3, parent: "p1" },
    { id: "p4", name: "Dana", type: "A", status: 5, parent: null },
    { id: "p5", name: "Eun", type: "A", status: null, parent: "p4" },
    { id: "p6", name: "Gim", type: "B", status: 4, parent: "p2" },
  ],
  useMockData: true,
};
/** The same tree as nested arrays (a children field). */
const NESTED = {
  id: "nested",
  name: "Nested",
  schema: [...SCHEMA, { id: "f-kids", key: "kids", type: "array" }],
  mockData: [
    {
      id: "p1",
      name: "Bora",
      type: "B",
      status: 2,
      kids: [
        {
          id: "p2",
          name: "Chan",
          type: "A",
          status: 1,
          kids: [{ id: "p6", name: "Gim", type: "B", status: 4 }],
        },
        { id: "p3", name: "Ara", type: "B", status: 3 },
      ],
    },
    {
      id: "p4",
      name: "Dana",
      type: "A",
      status: 5,
      kids: [{ id: "p5", name: "Eun", type: "A", status: null }],
    },
  ],
  useMockData: true,
};

async function openTable(collection: "people" | "nested" | "calc" | "parts") {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Table"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      ...withHierarchies({ collections: [FLAT, NESTED, COMPUTED, PARTS] }, [
        { parentId: "f-parent" },
      ]),
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  const id = h.ids[0] as NodeId;
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: collection,
        name: collection,
        fieldMap:
          collection === "people" ||
          collection === "calc" ||
          collection === "parts"
            ? { parentId: "f-parent" }
            : { children: "f-kids" },
      })!,
    ),
  );
  h.flush();
  await settle();
  const root = () => h.session.root!;
  const table = () =>
    [...root().domInputs.values()].find((record) => record.ruleId === "Table")!;
  const column = (key: string) => {
    const header = [...h.workspace.root.domInputs.values()].find(
      (record) => record.ruleId === "TableHeader",
    )!;
    return header.children
      .map((child) => h.workspace.root.domInputs.get(child)!)
      .find((record) => record.props.key === key)!;
  };
  /** The body's rows: each one's level, its expanded state and its Name cell. */
  const rows = () =>
    [...h.view.container.querySelectorAll('tbody [role="row"]')].map((row) => [
      row.getAttribute("aria-level"),
      row.getAttribute("aria-expanded"),
      (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
    ]);
  const set = async (patch: Record<string, unknown>) => {
    act(() => h.session.tables.setTableState(table().id, patch));
    await settle();
  };
  return { h, id, table, column, rows, set, errors };
}

/**
 * ADR-342 Decision 3 — 묶기의 대상은 계층을 편 모든 단계의 행이다. Phase 0 실측 (HEAD `b40c07829e`):
 * 부모 key 필드 표는 묶기 상태를 읽지 않아 맨 위 행 (Bora · Dana) 이 그대로였고, 자식 배열 필드 표는
 * 맨 위 행만 세어 `B (1)` · `A (1)` 이었다 (`it.fails` 로 고정 → Phase 1 에서 아래 `it` 로 바뀜).
 * Type B = Bora · Ara · Gim, Type A = Chan · Dana · Eun.
 */
describe("ADR-342 Phase 1 — 계층 표를 묶으면 모든 단계의 행을 묶는다 (U1)", () => {
  const groupRows = (t: Awaited<ReturnType<typeof openTable>>) =>
    [...t.h.view.container.querySelectorAll('tbody [role="row"]')].map((row) =>
      (row.textContent ?? "").trim().replace(/\s+/g, " "),
    );
  for (const collection of ["people", "nested"] as const)
    it(`${collection}: 모든 단계의 행 6 개를 묶는다`, async () => {
      const t = await openTable(collection);
      await t.set({ grouping: ["type"] });
      expect(groupRows(t)).toEqual(["B (3)", "A (3)"]);
      t.h.view.unmount();
    }, 120_000);
});

/**
 * U2 (2026-12-13 실측): 계층 색인은 계산 셀을 읽는다 — 부모 필드가 계산 필드여도 맨 위 행 하나
 * (Bora) 와 그 아래 둘 (Chan · Ara) 로 트리가 선다. 부모 필드 피커가 계산 필드를 내는지는 Phase 5.
 */
describe("ADR-342 Phase 0 — 계산 필드가 부모 역할 (U2)", () => {
  it("지금: 색인이 계산 셀을 읽어 트리가 선다", async () => {
    await loadFormulaEngine();
    const t = await openTable("calc");
    expect(t.rows()).toEqual([["1", "false", "Bora"]]);
    await t.set({ expandedKeys: ["p1"] });
    expect(t.rows()).toEqual([
      ["1", "true", "Bora"],
      ["2", null, "Chan"],
      ["2", null, "Ara"],
    ]);
    t.h.view.unmount();
  }, 120_000);
});

/**
 * ADR-342 Decision 2 — 「빈 부모 칸에 하위 집계」: 스위치를 켜면 빈 부모 칸에 가지의 집계가 「≈」 표식과
 * 함께 보이고 (저장 값은 비어 있다), 끄면 빈 칸 그대로다. 기본 「합계 대상」 = 맨 아래 → E = 100.
 */
describe("ADR-342 Phase 1 — 부모 행의 하위 집계 표시", () => {
  const weights = (t: Awaited<ReturnType<typeof openTable>>) =>
    [...t.h.view.container.querySelectorAll('tbody [role="row"]')].map(
      (row) => [
        (row.querySelector('[role="rowheader"]')?.textContent ?? "").trim(),
        (
          row.querySelectorAll('[role="gridcell"]')[1]?.textContent ?? ""
        ).trim(),
      ],
    );
  it("스위치 끔 → 빈 칸 · 켬 → ≈ 참고 값 · 값이 있는 칸은 그대로", async () => {
    const t = await openTable("parts");
    t.h.workspace.execute(
      setFields({
        targets: [
          t.h.workspace.positionOfRecord(t.column("status").id)!.target,
        ],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    t.h.flush();
    await t.set({ expandedKeys: ["E", "M1"] });
    expect(weights(t)).toEqual([
      ["E", ""],
      ["M1", ""],
      ["P1", "40"],
      ["P2", "20"],
      ["M2", "40"],
    ]);
    t.h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: t.id }],
        props: { showParentAggregates: { kind: "set", value: true } },
      }),
    );
    t.h.flush();
    await settle();
    expect(weights(t)).toEqual([
      ["E", "≈ 100"],
      ["M1", "≈ 60"],
      ["P1", "40"],
      ["P2", "20"],
      ["M2", "40"],
    ]);
    // (합계 대상을 바꾸면 합계 행 · 참고 값이 같이 바뀐다.)
    t.h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id: t.id }],
        props: { treeTotals: { kind: "set", value: "top" } },
      }),
    );
    t.h.flush();
    await settle();
    expect(weights(t)).toEqual([
      ["E", "≈ 40"],
      ["M1", "≈ 60"],
      ["P1", "40"],
      ["P2", "20"],
      ["M2", "40"],
    ]);
    // (HC7 — a reference is display only: a cell range's copy reads the stored, empty cell.)
    expect(
      t.h.session.tables.tableCellText(t.table().id, ["E", "P1"], ["status"]),
    ).toBe("\n40");
    t.h.view.unmount();
  }, 120_000);
});

/**
 * ADR-342 판독 (2026-12-13) — 표 상태가 있는 계층 표 (묶기 · 정렬) 도 「합계 대상」 을 읽는다. 첫 조각에
 * 계층 표시가 없어 합계 행 · 묶음 집계가 모든 단계를 더하던 경로 (Preview 의 표 상태 = 묶기 · 정렬).
 * 부모 key 필드 표 (FLAT): B = Bora 2 · Ara 3 · Gim 4, A = Chan 1 · Dana 5 · Eun —. 맨 아래 단계만 =
 * B 7 (Ara · Gim) · A 0 (Chan 은 Gim 의 부모) … 합계 = Ara 3 + Gim 4 + Eun (빈 값) = 7.
 */
describe("ADR-342 Phase 1 — 표 상태가 있는 계층 표의 합계 범위", () => {
  const sumTable = async (collection: "people" | "nested") => {
    const t = await openTable(collection);
    t.h.workspace.execute(
      setFields({
        targets: [
          t.h.workspace.positionOfRecord(t.column("status").id)!.target,
        ],
        props: { aggregate: { kind: "set", value: "sum" } },
      }),
    );
    t.h.workspace.execute(
      catalogTableTotalsCommand(
        t.h.workspace.runtime.graph,
        t.id,
        true,
        t.h.workspace.newId,
      ),
    );
    t.h.flush();
    await settle();
    return t;
  };
  const footer = (t: Awaited<ReturnType<typeof openTable>>) =>
    [
      ...(t.h.view.container
        .querySelector('tfoot [role="row"]')
        ?.querySelectorAll('[role="rowheader"], [role="gridcell"]') ?? []),
    ]
      .map((cell) => (cell.textContent ?? "").trim())
      .at(-1);
  const groupSums = (t: Awaited<ReturnType<typeof openTable>>) =>
    [...t.h.view.container.querySelectorAll('tbody [role="row"]')].map((row) =>
      (row.textContent ?? "").trim().replace(/\s+/g, " "),
    );
  for (const collection of ["people", "nested"] as const)
    it(`${collection}: 묶으면 묶음 합계 · 합계 행이 맨 아래 단계만 (표 상태 있음)`, async () => {
      const t = await sumTable(collection);
      await t.set({ grouping: ["type"] });
      expect(footer(t)).toBe("7");
      // (B = Ara 3 + Gim 4 = 7 · A = Eun 의 빈 값 = 0)
      const rows = groupSums(t);
      expect(rows[0]).toContain("B (3)");
      expect(rows[0]).toContain("7");
      expect(rows[1]).toContain("A (3)");
      t.h.view.unmount();
    }, 120_000);
  it("정렬만 해도 (표 상태) 합계 행이 맨 아래 단계만", async () => {
    const t = await sumTable("people");
    await t.set({ sort: [{ column: "name", direction: "ascending" }] });
    expect(footer(t)).toBe("7");
    t.h.view.unmount();
  }, 120_000);
});
