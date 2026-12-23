import { describe, expect, it } from "vitest";
import {
  applyImportSuggestion,
  importPlanOfColumns,
  importSuggestionApplies,
  importSuggestionLabel,
  importSuggestions,
} from "./importSuggestions";
import { importPlanToOps, planImport } from "./importPlan";

const targets = [
  {
    id: "warehouses",
    name: "Warehouses",
    keyField: "key",
    schema: [{ id: "key", key: "id", type: "string" as const }],
    mockData: [{ id: "A" }, { id: "A" }, { id: "B" }],
    useMockData: true,
  },
];

describe("가져오기 의미 후보", () => {
  it("참조 키를 추론할 때 다른 열의 내부 id보다 열 이름 id를 사용한다", () => {
    const plan = planImport([{ WAREHOUSE_ID: "A" }], []);
    const [suggestion] = importSuggestions(plan, [
      {
        ...targets[0]!,
        keyField: undefined,
        schema: [
          { id: "id", key: "name", type: "string" },
          ...targets[0]!.schema,
        ],
      },
    ]);
    expect(suggestion).toMatchObject({
      matched: 1,
      patch: { reference: { keyField: "key" } },
    });
  });
  it("참조 일치율·중복·누락을 보여 주되 확인 전에는 쓰지 않는다", () => {
    const plan = planImport(
      [
        { WAREHOUSE_ID: "A" },
        { WAREHOUSE_ID: "B" },
        { WAREHOUSE_ID: "C" },
        { WAREHOUSE_ID: null },
      ],
      [],
    );
    const suggestions = importSuggestions(plan, targets);
    expect(suggestions[0]).toMatchObject({
      kind: "reference",
      matched: 2,
      missing: 1,
      empty: 1,
      duplicates: 1,
      sampled: false,
    });
    const ops = importPlanToOps(plan, {
      collectionId: "import",
      mode: "replace",
    });
    expect(ops[0]).toMatchObject({ field: { type: "string" } });
    expect(ops[0]).not.toHaveProperty("field.reference");
    const accepted = importPlanToOps(plan, {
      collectionId: "import",
      mode: "replace",
      suggestions: [suggestions[0]],
    });
    expect(accepted[0]).toMatchObject({
      field: {
        type: "reference",
        reference: { collectionId: "warehouses", keyField: "key" },
      },
    });
  });
  it("코드와 이름의 일관성이 있어야 선택지를 제안한다", () => {
    const plan = planImport(
      [
        { STATUS_CD: "A", STATUS_NM: "Available", CREATED_AT: "2026-12-16" },
        { STATUS_CD: "F", STATUS_NM: "Failed", CREATED_AT: "2026-12-15" },
      ],
      [],
    );
    expect(importSuggestions(plan, [])).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "options",
          patch: {
            options: [
              { value: "A", label: "Available" },
              { value: "F", label: "Failed" },
            ],
          },
        }),
        expect.objectContaining({
          kind: "audit",
          sourceKey: "CREATED_AT",
          patch: { role: "audit" },
        }),
      ]),
    );
    const conflicting = planImport(
      [
        { STATUS_CD: "A", STATUS_NM: "One" },
        { STATUS_CD: "A", STATUS_NM: "Two" },
      ],
      [],
    );
    expect(importSuggestions(conflicting, [])).toHaveLength(0);
  });
  it("대상 후보가 여럿이면 모두 반환하고 부분 데이터임을 구분한다", () => {
    const plan = planImport([{ WAREHOUSE_ID: "B" }], []);
    expect(
      importSuggestions(plan, [
        ...targets,
        {
          ...targets[0],
          id: "other",
          useMockData: false,
          runtimeData: [{ id: "B" }],
        },
      ]),
    ).toHaveLength(2);
    expect(
      importSuggestions(plan, [{ ...targets[0], useMockData: false }])[0],
    ).toMatchObject({ sampled: true, matched: 0, missing: 1 });
  });
  it("확인한 기존 열만 update_field 하고 무시한 열의 후보는 쓰지 않는다", () => {
    const plan = planImport(
      [{ CREATED_BY: "Kim" }],
      [{ id: "author", key: "CREATED_BY", type: "string" }],
    );
    const suggestions = importSuggestions(plan, []);
    expect(
      importPlanToOps(plan, {
        collectionId: "c",
        mode: "append",
        suggestions,
      })[0],
    ).toMatchObject({
      op: "update_field",
      fieldId: "author",
      patch: { role: "audit" },
    });
    plan.columns[0].action = "ignore";
    expect(
      importPlanToOps(plan, {
        collectionId: "c",
        mode: "append",
        suggestions,
      }).some((op) => op.op === "update_field"),
    ).toBe(false);
  });
});

describe("세 입구가 함께 쓰는 제안 판정", () => {
  const dt = (key: string, params?: Record<string, string | number>) =>
    key + JSON.stringify(params ?? {});
  it("참조는 값 표현이 없는 숫자 · 글자 열에만 적용한다", () => {
    const plan = importPlanOfColumns(
      [{ key: "WAREHOUSE_ID", type: "string" }],
      [{ WAREHOUSE_ID: "A" }],
      "text",
    );
    const [item] = importSuggestions(plan, targets);
    expect(importSuggestionApplies(item!, { type: "string" })).toBe(true);
    expect(importSuggestionApplies(item!, { type: "boolean" })).toBe(false);
    expect(
      importSuggestionApplies(item!, {
        type: "string",
        encoding: { kind: "bigInt" },
      }),
    ).toBe(false);
    const field = { key: "WAREHOUSE_ID", type: "string" as const };
    expect(applyImportSuggestion(field, item)).toMatchObject({
      type: "reference",
      reference: { collectionId: "warehouses" },
    });
    expect(applyImportSuggestion(field, undefined)).toBe(field);
  });
  it("문구: 행이 있으면 일치율, 없으면 표본 없음", () => {
    const withRows = importSuggestions(
      importPlanOfColumns(
        [{ key: "WAREHOUSE_ID", type: "string" }],
        [{ WAREHOUSE_ID: "A" }, { WAREHOUSE_ID: "C" }],
        "text",
      ),
      targets,
    )[0]!;
    expect(importSuggestionLabel(withRows, dt)).toContain('"percent":50');
    const noRows = importSuggestions(
      importPlanOfColumns(
        [{ key: "WAREHOUSE_ID", type: "string" }],
        [],
        "json",
      ),
      targets,
    )[0]!;
    expect(importSuggestionLabel(noRows, dt)).toBe(
      "Warehouses · schemaNoSamples{}",
    );
  });
  it("선택지는 열의 타입으로 만든다 — 숫자 열의 코드는 숫자, 글자 열은 글자, 읽을 수 없으면 제안하지 않는다", () => {
    const plan = importPlanOfColumns(
      [{ key: "STATUS_CD", type: "number" }],
      [
        { STATUS_CD: "10", STATUS_NM: "Open" },
        { STATUS_CD: "20", STATUS_NM: "Closed" },
      ],
      "text",
    );
    const item = importSuggestions(plan, []).find((s) => s.kind === "options")!;
    expect(
      applyImportSuggestion({ type: "number" as const }, item),
    ).toMatchObject({
      options: [
        { value: 10, label: "Open" },
        { value: 20, label: "Closed" },
      ],
    });
    expect(
      applyImportSuggestion({ type: "string" as const }, item),
    ).toMatchObject({ options: [{ value: "10" }, { value: "20" }] });
    expect(importSuggestionApplies(item, { type: "boolean" })).toBe(false);
    // (`010` is not the number 10 — a code that would change is not offered as a number choice.)
    const padded = importSuggestions(
      importPlanOfColumns(
        [{ key: "STATUS_CD", type: "string" }],
        [{ STATUS_CD: "010", STATUS_NM: "Open" }],
        "text",
      ),
      [],
    ).find((s) => s.kind === "options")!;
    expect(importSuggestionApplies(padded, { type: "number" })).toBe(false);
    expect(importSuggestionApplies(padded, { type: "string" })).toBe(true);
  });
  it("기존 표로 가져오기: 새 열의 선택지도 열 타입으로 쓴다", () => {
    const plan = planImport(
      [
        { STATUS_CD: "10", STATUS_NM: "Open" },
        { STATUS_CD: "20", STATUS_NM: "Closed" },
      ],
      [],
      "text",
    );
    const col = plan.columns.find((c) => c.sourceKey === "STATUS_CD")!;
    const ops = importPlanToOps(plan, {
      collectionId: "import",
      mode: "replace",
      suggestions: importSuggestions(plan, []).filter(
        (s) => s.kind === "options",
      ),
    });
    const add = ops.find(
      (op) => op.op === "add_field" && op.field.key === "STATUS_CD",
    ) as { field: { type: string; options: { value: unknown }[] } };
    expect(typeof add.field.options[0]!.value).toBe(
      col.type === "number" ? "number" : "string",
    );
  });
});

describe("ADR-351 Decision 10 — a column that names rows of its own table", () => {
  const own = { keyColumn: "code", keyFieldId: "f-code", collectionId: "t" };
  const of = (rows: Record<string, unknown>[], keys?: unknown[]) =>
    importSuggestions(planImport(rows, []), [], { ...own, keys }).filter(
      (item) => item.kind === "hierarchy",
    );
  it("is offered with its match rate, and written only when taken", () => {
    const rows = [
      { code: "A", up: null, no: 1 },
      { code: "B", up: "A", no: 2 },
      { code: "C", up: "B", no: 3 },
    ];
    const found = of(rows);
    expect(found).toMatchObject([
      { sourceKey: "up", matched: 2, missing: 0, empty: 1 },
    ]);
    const plan = planImport(rows, []);
    expect(
      JSON.stringify(
        importPlanToOps(plan, { collectionId: "t", mode: "append" }),
      ),
    ).not.toContain("hierarchy");
    expect(
      importPlanToOps(plan, {
        collectionId: "t",
        mode: "append",
        suggestions: found,
      }).find((op) => op.op === "add_field" && op.field.key === "up"),
    ).toMatchObject({
      field: {
        type: "reference",
        reference: {
          collectionId: "t",
          keyField: "f-code",
          hierarchy: { name: "up", kind: "other" },
        },
      },
    });
  });
  it("is not offered for a copy of the key, a column with no top, or a poor match", () => {
    expect(
      of([
        { code: "1", copy: "1", next: "2", mixed: "1" },
        { code: "2", copy: "2", next: "1", mixed: "x" },
        { code: "3", copy: "3", next: "1", mixed: null },
      ]),
    ).toEqual([]);
  });
  it("counts the rows the table holds already", () => {
    expect(
      of(
        [
          { code: "B", up: "A" },
          { code: "C", up: null },
        ],
        ["A"],
      ),
    ).toHaveLength(1);
  });
});
