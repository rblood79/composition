import { describe, expect, it } from "vitest";
import { relationDiagnostics } from "../relationConstraints";

const parent = {
  id: "places",
  useMockData: true,
  keyField: "id",
  schema: [{ id: "id", key: "id", type: "string" }],
  mockData: [{ id: "A" }, { id: "B" }],
};
const child = (rows: Record<string, unknown>[], partial = false) => ({
  id: "leases",
  useMockData: true,
  keyField: "id",
  schema: [
    { id: "id", key: "id", type: "string" },
    {
      id: "place",
      key: "place",
      type: "reference",
      reference: {
        collectionId: "places",
        keyField: "id",
        constraints: { required: true, min: 1, max: 1, noOverlap: "term" },
      },
    },
    { id: "start", key: "start", type: "date" },
    { id: "end", key: "end", type: "date" },
  ],
  periods: [{ id: "term", start: "start", end: "end" }],
  mockData: rows,
  ...(partial ? { referenceRows: { rows, partial: true } } : {}),
});

describe("관계 제약의 완전성과 실제 위반", () => {
  it("겹친 기간과 최대 개수 위반, 관계가 없는 부모의 최소 개수를 진단한다", () => {
    const rows = [
      { id: "1", place: "A", start: "2026-01-01", end: "2026-03-01" },
      { id: "2", place: "A", start: "2026-02-01", end: "2026-04-01" },
    ];
    const results = relationDiagnostics(child(rows), [parent], "UTC");
    expect(
      results.filter((r) => r.status === "violation").map((r) => r.code),
    ).toEqual(expect.arrayContaining(["maximum", "minimum", "overlap"]));
  });
  it("부분 응답에서는 최소 개수와 겹침 없음의 정상 확정을 보류한다", () => {
    const results = relationDiagnostics(
      child([{ id: "1", place: "A" }], true),
      [parent],
      "UTC",
    );
    expect(results.some((r) => r.status === "unknown")).toBe(true);
    expect(
      results.some((r) => r.code === "minimum" && r.status === "violation"),
    ).toBe(false);
  });
  it("필수 참조 누락과 대상 없는 참조를 구분한다", () => {
    const results = relationDiagnostics(
      child([{ id: "1" }, { id: "2", place: "C" }]),
      [parent],
      "UTC",
    );
    expect(results.map((r) => r.code)).toEqual(
      expect.arrayContaining(["required", "missing"]),
    );
  });
  it("반개구간의 맞닿은 기간은 겹치지 않는다", () => {
    const c = child([
      { id: "1", place: "A", start: "2026-01-01", end: "2026-02-01" },
      { id: "2", place: "A", start: "2026-02-01", end: "2026-03-01" },
    ]);
    expect(
      relationDiagnostics(c, [parent], "UTC").some((r) => r.code === "overlap"),
    ).toBe(false);
  });
});

it("부분 조회여도 관측한 최대 개수 위반은 확정한다", () => {
  const results = relationDiagnostics(
    child(
      [
        { id: "1", place: "A" },
        { id: "2", place: "A" },
      ],
      true,
    ),
    [parent],
    "UTC",
  );
  expect(
    results.some((r) => r.code === "maximum" && r.status === "violation"),
  ).toBe(true);
});
it("대상 key가 중복이면 임의의 행을 선택하지 않는다", () => {
  const results = relationDiagnostics(
    child([{ id: "1", place: "A" }]),
    [{ ...parent, mockData: [{ id: "A" }, { id: "A" }] }],
    "UTC",
  );
  expect(
    results.some((r) => r.code === "ambiguous" && r.status === "violation"),
  ).toBe(true);
});

it("API 성공만으로 전체 조회를 증명하지 않는다", () => {
  const source = {
    ...child([]),
    useMockData: false,
    status: "success",
    runtimeData: [],
  };
  const results = relationDiagnostics(source, [parent], "UTC");
  expect(
    results.some((r) => r.code === "minimum" && r.status === "violation"),
  ).toBe(false);
  expect(results.some((r) => r.status === "unknown")).toBe(true);
});

it("서버 유일성 선언과 충돌하는 중복은 참조 행이 없어도 진단한다", () => {
  const source = child([]);
  const constrained = {
    ...source,
    schema: source.schema.map((f) =>
      f.reference
        ? {
            ...f,
            reference: { ...f.reference, constraints: { serverUnique: true } },
          }
        : f,
    ),
  };
  expect(
    relationDiagnostics(
      constrained,
      [
        {
          ...parent,
          useMockData: false,
          runtimeData: [{ id: "A" }, { id: "A" }],
        },
      ],
      "UTC",
    ),
  ).toContainEqual(
    expect.objectContaining({
      row: "A",
      code: "ambiguous",
      status: "violation",
    }),
  );
});
