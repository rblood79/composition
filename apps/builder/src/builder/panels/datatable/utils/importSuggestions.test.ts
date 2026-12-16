import { describe, expect, it } from "vitest";
import { importSuggestions } from "./importSuggestions";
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
