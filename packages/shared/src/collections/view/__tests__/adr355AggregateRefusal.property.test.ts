import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { ViewQuery } from "../../../catalog/document/types";
import { catalogBoundRows } from "../../../catalog/runtime/dataBinding";
import { fieldAggregateRefusal, unitStateOf } from "../../fieldMeaning";
import { runViewQueries, viewRunSchema, type ViewRunField } from "../evaluate";

/**
 * ADR-355 R20 (breakdown §14) — a view's aggregates pass the same judgement as an element's and a
 * rollup's (`fieldAggregateRefusal`): a refused one is blank, never a number the field does not bear.
 *
 *  V1 refused by the field (「no aggregate」 · an identifier) or by its rows' units (mixed · unknown) → null
 *  V2 otherwise — a field that declares nothing first of all — the value is as it was
 *  V3 a count · first · last · unique … is never refused
 *
 * Over: every aggregate · the field's declaration · the units in a group · grouped or not · a view on
 * a view · answered here or by a server.
 */
const FNS = [
  "sum",
  "mean",
  "median",
  "min",
  "max",
  "extent",
  "count",
  "first",
  "last",
  "unique",
  "uniqueCount",
] as const;
const DECLARED = {
  none: {},
  sum: { aggregate: "sum" },
  blocked: { aggregate: "none" },
  identifier: { role: "identifier" },
  fixed: { unit: { text: "h" } },
  paired: { unit: { fieldId: "f-unit" } },
} as const;
const schemaOf = (declared: keyof typeof DECLARED) =>
  viewRunSchema([
    { id: "f-org", key: "org", type: "string" },
    { id: "f-unit", key: "unit", type: "string" },
    { id: "f-n", key: "n", type: "number", ...DECLARED[declared] } as never,
  ]);
const where = { id: "where", op: "and" as const, items: [] };
const run = (
  rows: readonly unknown[],
  schema: readonly ViewRunField[],
  queries: ViewQuery[],
) =>
  runViewQueries(rows, { queries, schema, resolve: (value) => ({ value }) })
    .rows as Record<string, unknown>[];
const rowsArb = fc.array(
  fc.record({
    org: fc.constantFrom("A", "B"),
    unit: fc.constantFrom("EA", "kg", ""),
    n: fc.oneof(fc.integer({ min: 0, max: 50 }), fc.constant(null)),
  }),
  { minLength: 1, maxLength: 12 },
);

describe("ADR-355 — a view's aggregates by the field's constraints", () => {
  it("V1 ~ V3 over the aggregate, the declaration, the units and the grouping", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...FNS),
        fc.constantFrom(
          ...(Object.keys(DECLARED) as (keyof typeof DECLARED)[]),
        ),
        fc.boolean(),
        rowsArb,
        (fn, declared, grouped, rows) => {
          const query = {
            where,
            ...(grouped ? { groupBy: [["f-org"]] } : {}),
            aggregates: [{ fn, field: ["f-n"], as: "out" }],
          } as unknown as ViewQuery;
          const schema = schemaOf(declared);
          const plain = run(rows, schemaOf("none"), [query]);
          const now = run(rows, schema, [query]);
          expect(now).toHaveLength(plain.length);
          const field = schema.find((one) => one.id === "f-n")!;
          now.forEach((row, index) => {
            const own = rows.filter((one) => !grouped || one.org === row.org);
            const refused = fieldAggregateRefusal(
              field,
              fn,
              unitStateOf(field, schema, own),
            );
            expect(row.out).toEqual(refused ? null : plain[index]!.out);
            if (declared === "blocked" || declared === "identifier")
              expect(refused === undefined).toBe(
                !["sum", "mean", "median", "min", "max", "extent"].includes(fn),
              );
          });
        },
      ),
      { numRuns: 2_000 },
    );
  });

  // The example of the design: two months of one unit.
  const MONTHS = [
    { org: "A", month: "2026-11", rate: 0.8, hours: 30 },
    { org: "A", month: "2026-12", rate: 0.9, hours: 40 },
  ];
  const COLLECTION = {
    id: "months",
    name: "months",
    useMockData: true,
    mockData: MONTHS,
    schema: [
      { id: "f-org", key: "org", type: "string" },
      { id: "f-month", key: "month", type: "string" },
      { id: "f-rate", key: "rate", type: "number", aggregate: "none" },
      { id: "f-hours", key: "hours", type: "number", aggregate: "sum" },
    ],
  };
  const byOrg = {
    where,
    groupBy: [["f-org"]],
    aggregates: [
      { fn: "sum", field: ["f-rate"], as: "rate" },
      { fn: "sum", field: ["f-hours"], as: "hours" },
    ],
  } as unknown as ViewQuery;
  const bound = (collection: unknown, query: Record<string, unknown>) =>
    catalogBoundRows(
      {
        collectionId: "months",
        fieldMap: {},
        query: { queries: [byOrg], values: {}, ...query },
      } as never,
      [collection as never],
    )!.map(({ values }) => ({ rate: values.rate, hours: values.hours }));

  it("a shared view adds up the hours and leaves the rate blank — 1.7 is nobody's rate", () => {
    expect(bound(COLLECTION, {})).toEqual([{ rate: null, hours: 70 }]);
  });

  it("also where a server grouped them", () => {
    expect(
      bound(
        { ...COLLECTION, mockData: [{ org: "A", rate: 1.7, hours: 70 }] },
        { served: { mode: "aggregate", complete: true } },
      ),
    ).toEqual([{ rate: null, hours: 70 }]);
  });

  it("a view on that view reads the blank as no value", () => {
    const schema = viewRunSchema(COLLECTION.schema as never);
    const total = {
      where,
      aggregates: [
        { fn: "sum", field: ["hours"], as: "hours" },
        { fn: "first", field: ["rate"], as: "rate" },
      ],
    } as unknown as ViewQuery;
    expect(run(MONTHS, schema, [byOrg, total])).toEqual([
      { hours: 70, rate: null },
    ]);
  });
});
