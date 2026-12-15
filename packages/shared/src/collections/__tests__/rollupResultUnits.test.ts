import { cellProvenanceOf } from "../cellProvenance";
import { describe, expect, it } from "vitest";
import { withRollupCells } from "../rollupCells";
import { fieldDisplayOf, fieldUnitSource, rowUnitOf } from "../fieldMeaning";
import { viewRunSchema } from "../view/evaluate";
import { computedCopyOf, computedRowSource } from "../formula/compute";

const schema = viewRunSchema([
  { id: "id", key: "id", type: "string" },
  {
    id: "sum",
    key: "sum",
    type: "number",
    rollup: {
      from: { collectionId: "child", field: "parent" },
      field: "qty",
      fn: "sum",
    },
  },
]);
const childSchema = (fixed = false) =>
  viewRunSchema([
    {
      id: "parent",
      key: "parent",
      type: "reference",
      reference: { collectionId: "parent", keyField: "id" },
    },
    {
      id: "qty",
      key: "qty",
      type: "number",
      unit: fixed ? { text: "kg" } : { fieldId: "unit" },
    },
    { id: "unit", key: "unit", type: "string" },
  ]);
const rows = [{ id: "a" }, { id: "b" }];
const children = [
  { parent: "a", qty: 2, unit: "kg" },
  { parent: "a", qty: 3, unit: "kg" },
  { parent: "b", qty: 4, unit: "L" },
];
const read = (fixed = false) =>
  withRollupCells(rows, schema, () => ({
    schema: childSchema(fixed),
    rows: children,
  }));
const units = (result: readonly unknown[]) =>
  result.map((row) => rowUnitOf(fieldUnitSource(schema[1], schema), row));

describe("related aggregate result units", () => {
  it("preserves each parent's gathered unit for display and comparisons", () => {
    const result = read();
    expect(units(result)).toEqual(["kg", "L"]);
    expect(cellProvenanceOf(result[0], "sum")).toMatchObject({
      source: "local",
      operation: "sum",
      included: 2,
      excluded: 0,
      completeness: "complete",
      collectionId: "child",
      field: "qty",
    });
    expect(
      fieldDisplayOf(schema[1], 5, {
        row: result[0] as Record<string, unknown>,
      }),
    ).toEqual({ kind: "number", text: "5 kg" });
  });
  it("preserves a fixed input unit", () =>
    expect(units(read(true))).toEqual(["kg", "kg"]));
  it("survives derived copies without changing saved rows or JSON", () => {
    const result = read();
    const copy = computedCopyOf(result[0] as object, {
      ...(result[0] as object),
      formula: 10,
    });
    expect(units([copy])).toEqual(["kg"]);
    expect(computedRowSource(copy)).toBe(rows[0]);
    expect(JSON.stringify(result[0])).toBe('{"id":"a","sum":5}');
    expect(Object.keys(result[0] as object)).toEqual(["id", "sum"]);
  });
  it("does not infer a server supplied value's unit from local children", () => {
    const result = withRollupCells(
      [{ id: "a", sum: 99 }],
      schema,
      () => ({ schema: childSchema(), rows: children }),
      { serverFirst: true },
    );
    expect(units(result)).toEqual([undefined]);
    expect(cellProvenanceOf(result[0], "sum")).toEqual({
      source: "server",
      operation: "sum",
      completeness: "unknown",
    });
  });
});

describe("집계 기준일", () => {
  it("부모 행의 기준일을 읽고 빈 기준일을 현재로 바꾸지 않는다", () => {
    const fields = viewRunSchema([
      { id: "id", key: "id", type: "string" },
      { id: "date", key: "date", type: "date" },
      {
        id: "n",
        key: "n",
        type: "number",
        rollup: {
          from: { collectionId: "child", field: "parent" },
          fn: "count",
          period: "term",
          asOf: { field: "date" },
        },
      },
    ]);
    const child = {
      schema: viewRunSchema([
        {
          id: "parent",
          key: "parent",
          type: "reference",
          reference: { collectionId: "parent", keyField: "id" },
        },
        { id: "start", key: "start", type: "date" },
        { id: "end", key: "end", type: "date" },
      ]),
      periods: [{ id: "term", start: "start", end: "end" }],
      rows: [{ parent: "a", start: "2026-01-01", end: "2026-07-01" }],
    };
    const readAt = (date: string) =>
      (
        withRollupCells([{ id: "a", date }], fields, () => child, {
          now: Date.parse("2026-12-14"),
          timeZone: "UTC",
        })[0] as { n: number }
      ).n;
    expect(readAt("2026-03-01")).toBe(1);
    expect(readAt("2026-12-14")).toBe(0);
    expect(readAt("")).toBeNull();
  });
});
