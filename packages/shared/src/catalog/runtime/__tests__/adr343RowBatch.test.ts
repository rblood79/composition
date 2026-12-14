import { describe, expect, it } from "vitest";
import type {
  ViewCondition,
  ViewConditionGroup,
  ViewQuery,
} from "../../document/types";
import {
  catalogRowBatchOf,
  catalogRowBatchQuery,
  type CatalogRowQuery,
} from "../viewQuery";
import {
  rowBatchValueIsPlain,
  splitRowBatch,
} from "../../../collections/view/rowBatch";

/**
 * ADR-343 Phase 2 후속 — which views of repeated rows one request can ask together, and how the
 * answer is split back. Expected values are written by hand.
 */
const ROW: ViewCondition = {
  id: "c1",
  fields: [["data:field:f-engine"]],
  op: "equals",
  value: "!row.f-eid",
};
const KIND: ViewCondition = {
  id: "c2",
  fields: [["data:field:f-kind"]],
  op: "equals",
  value: "a",
};
const group = (
  op: "and" | "or",
  items: ViewConditionGroup["items"],
): ViewQuery => ({ where: { id: "w", op, items } });
const queryOf = (stage: ViewQuery, value: unknown = "e1"): CatalogRowQuery => ({
  queries: [stage],
  values: { "!row.f-eid": value },
  names: [],
});

describe("ADR-343 row batch — which views ask together", () => {
  it("`<field> equals !row.<field>` under and: one batch, its value and field", () => {
    const batch = catalogRowBatchOf(queryOf(group("and", [ROW, KIND])));
    expect(batch).toMatchObject({
      ref: "!row.f-eid",
      conditionId: "c1",
      field: "data:field:f-engine",
      value: "e1",
    });
  });

  it("the same view of another item has the same shape; another condition is another shape", () => {
    const a = catalogRowBatchOf(queryOf(group("and", [ROW, KIND]), "e1"));
    const b = catalogRowBatchOf(queryOf(group("and", [ROW, KIND]), "e2"));
    const c = catalogRowBatchOf(queryOf(group("and", [ROW]), "e1"));
    expect(a!.shape).toBe(b!.shape);
    expect(a!.shape).not.toBe(c!.shape);
  });

  it.each([
    ["under an `or`", queryOf(group("or", [ROW, KIND]))],
    [
      "a nested `or`",
      queryOf(group("and", [{ id: "g", op: "or", items: [ROW, KIND] }])),
    ],
    ["not an equals", queryOf(group("and", [{ ...ROW, op: "notEquals" }]))],
    [
      "switched by `enabled`",
      queryOf(group("and", [{ ...ROW, enabled: "!var.x" }])),
    ],
    [
      "over several fields",
      queryOf(
        group("and", [
          { ...ROW, fields: [["data:field:a"], ["data:field:b"]] },
        ]),
      ),
    ],
    [
      "grouped",
      queryOf({ ...group("and", [ROW]), groupBy: [["data:field:f-kind"]] }),
    ],
    ["an empty value", queryOf(group("and", [ROW]), "")],
    ["no value read", { ...queryOf(group("and", [ROW])), values: {} }],
  ])("no batch: %s", (_name, query) => {
    expect(catalogRowBatchOf(query)).toBeUndefined();
  });

  it("the batch's request reads one `oneOf` over the values — nothing else changes", () => {
    const query = queryOf(group("and", [ROW, KIND]));
    const batch = catalogRowBatchOf(query)!;
    const merged = catalogRowBatchQuery(query, batch, ["e1", "e2", "e3"]);
    expect(merged.values["!row.f-eid"]).toEqual(["e1", "e2", "e3"]);
    expect(merged.queries[0]!.where.items).toEqual([
      { ...ROW, op: "oneOf" },
      KIND,
    ]);
    // (The view as authored is untouched.)
    expect(query.queries[0]!.where.items[0]).toEqual(ROW);
  });

  it("a plain value: id-like text or a number", () => {
    expect(rowBatchValueIsPlain("e-1_2.3:4")).toBe(true);
    expect(rowBatchValueIsPlain(7)).toBe(true);
    expect(rowBatchValueIsPlain("한글")).toBe(false);
    expect(rowBatchValueIsPlain("a b")).toBe(false);
    expect(rowBatchValueIsPlain(Number.NaN)).toBe(false);
  });
});

describe("ADR-343 row batch — the answer split back", () => {
  const rows = [
    { id: "p1", engine: "E1", kind: "a" },
    { id: "p2", engine: "e1", kind: "b" },
    { id: "p3", engine: "e2", kind: "a" },
    { id: "p4", engine: "e3", kind: "a" },
    { id: "p5", engine: null, kind: "a" },
  ];
  const schema = [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-engine", key: "engine", type: "string" },
    { id: "f-kind", key: "kind", type: "string" },
  ];
  const member = (value: string, items: ViewConditionGroup["items"]) => ({
    value,
    input: {
      queries: [group("and", items)],
      schema,
      resolve: (v: unknown) => ({
        value: v === "!row.f-eid" ? value : v,
      }),
    },
  });

  it("each item gets the rows of its value, in the answer's order (case apart as `equals` keeps)", () => {
    const [e1, e2, e9] = splitRowBatch(rows, "engine", [
      member("e1", [ROW]),
      member("e2", [ROW]),
      member("e9", [ROW]),
    ]);
    expect((e1 as { id: string }[]).map((r) => r.id)).toEqual(["p1", "p2"]);
    expect((e2 as { id: string }[]).map((r) => r.id)).toEqual(["p3"]);
    expect(e9).toEqual([]);
  });

  it("an array cell belongs to the list of each of its elements (`equals` passes on any element)", () => {
    const shared = [
      { id: "q1", engine: ["e1", "e2"], kind: "a" },
      { id: "q2", engine: ["e2"], kind: "a" },
    ];
    const [e1, e2] = splitRowBatch(shared, "engine", [
      member("e1", [ROW]),
      member("e2", [ROW]),
    ]);
    expect((e1 as { id: string }[]).map((r) => r.id)).toEqual(["q1"]);
    expect((e2 as { id: string }[]).map((r) => r.id)).toEqual(["q1", "q2"]);
  });

  it("the view's other conditions are judged on each item's rows", () => {
    const [e1] = splitRowBatch(rows, "engine", [member("e1", [ROW, KIND])]);
    expect((e1 as { id: string }[]).map((r) => r.id)).toEqual(["p1"]);
  });
});
