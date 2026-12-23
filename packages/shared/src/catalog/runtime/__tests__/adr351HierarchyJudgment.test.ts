/**
 * ADR-351 G1 — a hierarchy's rows get one answer: the tree a screen shows (`catalogBoundRows`) and
 * the relation lines the column editor and the data check show (`catalogRelationDiagnostics`). The
 * expected answers are written by hand (breakdown §5); every case is read in both row orders.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import type { CatalogBoundRow } from "../../resolution/resolver";
import { catalogBoundRows } from "../dataBinding";
import { catalogRelationDiagnostics } from "../relationCheck";
import type { CatalogRowQuery } from "../viewQuery";

type Row = Record<string, unknown>;
interface Case {
  rows: Row[];
  /** API rows: received in part, or whole. */
  received?: "part" | "whole";
  formula?: string;
  view?: CatalogRowQuery;
}
const table = ({ rows, received, formula }: Case) =>
  ({
    id: "parts",
    name: "Parts",
    keyField: "f-code",
    schema: [
      { id: "f-code", key: "code", type: "string" },
      { id: "f-raw", key: "raw", type: "string" },
      {
        id: "f-parent",
        key: "parent",
        type: "string",
        ...(formula ? { formula } : {}),
        reference: {
          collectionId: "parts",
          keyField: "f-code",
          hierarchy: { name: "Assembly", kind: "containment" },
        },
      },
      { id: "f-qty", key: "qty", type: "number" },
      { id: "f-show", key: "show", type: "string" },
    ],
    ...(received
      ? {
          useMockData: false,
          mockData: [],
          runtimeData: rows,
          status: "success",
          ...(received === "whole"
            ? { referenceRows: { rows, partial: false } }
            : {}),
        }
      : { useMockData: true, mockData: rows }),
  }) as never;

/** What a screen shows: `key(children…)`, its loops, the bottom rows' sum. */
function screen(input: Case) {
  const out = catalogBoundRows(
    {
      collectionId: "parts",
      fieldMap: { parentId: "data:field:f-parent" },
      ...(input.view ? { query: input.view } : {}),
    } as never,
    [table(input)],
    "items",
    100,
    0,
    {
      tree: { expanded: "all" },
      totals: [{ key: "qty", fn: "sum", tree: "leaves" }],
    },
  )!;
  const text = (row: CatalogBoundRow): string =>
    `${String(row.values.code)}${row.children?.length ? `(${row.children.map(text).sort().join(" ")})` : ""}`;
  return {
    tree: out.map(text).sort(),
    cycles: out.treeCycles ?? [],
    leaves: out.totals?.qty,
  };
}
/** The relation lines: `code status key|path`. */
const lines = (input: Case) =>
  catalogRelationDiagnostics(table(input), [table(input)], "UTC")
    .filter((line) => line.status !== "valid")
    .map((line) =>
      `${line.code} ${line.status} ${line.path?.join(">") ?? line.row}`.trim(),
    )
    .sort();

const both = (input: Case) =>
  [input, { ...input, rows: [...input.rows].reverse() }] as const;

describe("ADR-351 G1 — one judgment, whatever the rows' order", () => {
  it.each([
    [
      "a row its own parent",
      [{ code: "A", parent: "A", qty: 1 }],
      { tree: ["A"], cycles: [["A", "A"]], leaves: null },
      ["cycle violation A>A"],
    ],
    [
      "a loop of two, opened at its smallest key",
      [
        { code: "B", parent: "A", qty: 1 },
        { code: "A", parent: "B", qty: 1 },
      ],
      { tree: ["A(B)"], cycles: [["A", "B", "A"]], leaves: null },
      ["cycle violation A>B>A"],
    ],
    [
      "a loop of three with a tail, and another loop",
      [
        { code: "A", parent: "B", qty: 1 },
        { code: "B", parent: "C", qty: 1 },
        { code: "C", parent: "A", qty: 1 },
        { code: "T", parent: "A", qty: 1 },
        { code: "X", parent: "Y", qty: 1 },
        { code: "Y", parent: "X", qty: 1 },
      ],
      {
        tree: ["A(C(B) T)", "X(Y)"],
        cycles: [
          ["A", "B", "C", "A"],
          ["X", "Y", "X"],
        ],
        leaves: null,
      },
      ["cycle violation A>B>C>A", "cycle violation X>Y>X"],
    ],
    [
      "a row with no key is no one's parent — a made-up key names nothing (F7)",
      [
        { code: "", parent: "row-1", qty: 1 },
        { code: "Z", parent: null, qty: 3 },
      ],
      { tree: ["", "Z"], cycles: [], leaves: 4 },
      ["missing violation"],
    ],
  ])("%s", (_name, rows, shown, said) => {
    for (const input of both({ rows })) {
      expect(screen(input)).toEqual(shown);
      expect(lines(input)).toEqual(said);
    }
  });

  it("a second row of one key the view hides still makes that key no one's", () => {
    const rows = [
      { code: "A", parent: "B", qty: 1, show: "y" },
      { code: "A", parent: null, qty: 1, show: "n" },
      { code: "B", parent: "A", qty: 1, show: "y" },
    ];
    const view = {
      queries: [
        {
          where: {
            id: "w",
            op: "and",
            items: [
              { id: "c", fields: [["f-show"]], op: "equals", value: "y" },
            ],
          },
        },
      ],
      values: {},
    } as never as CatalogRowQuery;
    for (const input of both({ rows, view })) {
      expect(screen(input).cycles).toEqual([]);
      // (B's parent A is two rows: B stands at the top; A's parent B is one.)
      expect(screen(input).tree).toEqual(["B(A)"]);
      expect(lines(input)).toEqual(["ambiguous violation B"]);
      // (A list that nests its rows itself — Cascader · SideNav — answers the same.)
      const nested = catalogBoundRows(
        {
          collectionId: "parts",
          fieldMap: { parentId: "data:field:f-parent" },
          query: view,
        } as never,
        [table(input)],
      )!;
      expect(
        nested.map((row) => [
          row.values.code,
          row.children?.map((child) => child.values.code),
        ]),
      ).toEqual([["B", ["A"]]]);
    }
  });

  it("part of the rows: a loop and a doubled key are certain, an absent parent is not (m12)", () => {
    const rows = [
      { code: 5, parent: null },
      { code: "5", parent: null },
      { code: "C", parent: 5 },
      { code: "D", parent: "gone" },
      { code: "L", parent: "L" },
    ];
    for (const input of both({ rows, received: "part" }))
      expect(lines(input)).toEqual([
        "ambiguous violation C",
        "complete unknown",
        "cycle violation L>L",
        "missing unknown D",
      ]);
    for (const input of both({ rows, received: "whole" }))
      expect(lines(input)).toEqual([
        "ambiguous violation C",
        "cycle violation L>L",
        "missing violation D",
      ]);
    // (Nothing received: not a clean table.)
    expect(lines({ rows: [], received: "part" })).toEqual(["complete unknown"]);
  });

  describe("a computed parent is judged by its computed cells (F24)", () => {
    beforeAll(() => loadFormulaEngine());
    it("a loop and an absent parent made by the formula", () => {
      const rows = [
        { code: "A", raw: "B", qty: 1 },
        { code: "B", raw: "A", qty: 1 },
        { code: "C", raw: "M", qty: 1 },
      ];
      for (const input of both({ rows, formula: "'f-raw'" })) {
        expect(screen(input).cycles).toEqual([["A", "B", "A"]]);
        expect(lines(input)).toEqual([
          "cycle violation A>B>A",
          "missing violation C",
        ]);
      }
    });
    it("a parent that cannot be computed is not a known top row", () => {
      expect(
        lines({ rows: [{ code: "A", qty: "x" }], formula: "'f-qty' / 0" }),
      ).toEqual(["missing unknown A"]);
    });
  });
});
