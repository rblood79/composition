import { describe, expect, it } from "vitest";
import { catalogBoundRows, catalogMissingTargets } from "../dataBinding";
import { isDerivedField } from "../../../collections/derivedField";
import { catalogAggregateValue } from "../aggregateCell";

/**
 * ADR-343 Phase 4 (G4) — a related-rows aggregate reads the rows that point at a row, folded. The
 * expected values are written by hand from the two small tables below: Engines e1 · e2 · e3 and
 * Parts p1 (e1 · 2 · ok) · p2 (e1 · 3 · bad) · p3 (e2 · 5 · ok) — e3 has none.
 */
const ENGINE_FIELDS = [
  { id: "e-id", key: "id", type: "string" },
  { id: "e-name", key: "name", type: "string" },
];
const rollup = (fn: string, extra: Record<string, unknown> = {}) => ({
  from: { collectionId: "parts", field: "p-engine" },
  fn,
  ...extra,
});
const ROLLUPS = [
  { id: "r-count", key: "partCount", type: "number", rollup: rollup("count") },
  {
    id: "r-sum",
    key: "qtySum",
    type: "number",
    rollup: rollup("sum", { field: "p-qty" }),
  },
  {
    id: "r-mean",
    key: "qtyMean",
    type: "number",
    rollup: rollup("mean", { field: "p-qty" }),
  },
  {
    id: "r-median",
    key: "qtyMedian",
    type: "number",
    rollup: rollup("median", { field: "p-qty" }),
  },
  {
    id: "r-min",
    key: "qtyMin",
    type: "number",
    rollup: rollup("min", { field: "p-qty" }),
  },
  {
    id: "r-max",
    key: "qtyMax",
    type: "number",
    rollup: rollup("max", { field: "p-qty" }),
  },
  {
    id: "r-uniq",
    key: "statuses",
    type: "number",
    rollup: rollup("uniqueCount", { field: "p-status" }),
  },
  {
    id: "r-first",
    key: "biggest",
    type: "string",
    rollup: rollup("first", {
      field: "p-id",
      orderBy: { field: "p-qty", direction: "descending" },
    }),
  },
  {
    id: "r-last",
    key: "smallest",
    type: "string",
    rollup: rollup("last", {
      field: "p-id",
      orderBy: { field: "p-qty", direction: "descending" },
    }),
  },
  {
    id: "r-ok",
    key: "okCount",
    type: "number",
    rollup: rollup("count", {
      where: {
        id: "w",
        op: "and",
        items: [
          {
            id: "c",
            fields: [["data:field:p-status"]],
            op: "equals",
            value: "ok",
          },
        ],
      },
    }),
  },
  {
    id: "r-live",
    key: "liveCount",
    type: "number",
    rollup: rollup("count", { period: "life" }),
  },
];
const PARTS = (rows: Record<string, unknown>[], extra = {}) => ({
  id: "parts",
  name: "Parts",
  useMockData: true,
  periods: [{ id: "life", start: "p-from", end: "p-to" }],
  schema: [
    { id: "p-id", key: "id", type: "string" },
    {
      id: "p-engine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "engines", keyField: "e-id" },
    },
    { id: "p-qty", key: "qty", type: "number" },
    { id: "p-status", key: "status", type: "string" },
    { id: "p-from", key: "from", type: "string" },
    { id: "p-to", key: "to", type: "string" },
  ],
  mockData: rows,
  ...extra,
});
const ROWS = [
  { id: "p1", engine: "e1", qty: 2, status: "ok", from: "2000-01-01", to: "" },
  {
    id: "p2",
    engine: "e1",
    qty: 3,
    status: "bad",
    from: "2000-01-01",
    to: "2001-01-01",
  },
  { id: "p3", engine: "e2", qty: 5, status: "ok", from: "2099-01-01", to: "" },
];
const engines = (extra = {}) => ({
  id: "engines",
  name: "Engines",
  useMockData: true,
  schema: [...ENGINE_FIELDS, ...ROLLUPS],
  mockData: [
    { id: "e1", name: "Alpha" },
    { id: "e2", name: "Beta" },
    { id: "e3", name: "Gamma" },
  ],
  ...extra,
});
const read = (sources: unknown[]) =>
  catalogBoundRows(
    { collectionId: "data:collection:engines", fieldMap: {} } as never,
    sources as never,
  )!.map((row) => row.values);
const cells = (sources: unknown[], key: string) =>
  read(sources).map((values) => values[key]);

describe("ADR-343 Phase 4 — the nine folds over the related rows", () => {
  const sources = [engines(), PARTS(ROWS)];
  it.each([
    ["partCount", [2, 1, 0]],
    ["qtySum", [5, 5, 0]],
    ["qtyMean", [2.5, 5, null]],
    ["qtyMedian", [2.5, 5, null]],
    ["qtyMin", [2, 5, null]],
    ["qtyMax", [3, 5, null]],
    ["statuses", [2, 1, 0]],
    ["biggest", ["p2", "p3", null]],
    ["smallest", ["p1", "p3", null]],
  ])("%s", (key, expected) => {
    expect(cells(sources, key)).toEqual(expected);
  });
  it("`where` keeps the rows that match (status = ok)", () => {
    expect(cells(sources, "okCount")).toEqual([1, 1, 0]);
  });
  it("`period` keeps the rows valid now: p1 (2000–) is, p2 (ended 2001) and p3 (from 2099) are not", () => {
    expect(cells(sources, "liveCount")).toEqual([1, 0, 0]);
  });
  it("the source rows are untouched (the cells are copies — never stored)", () => {
    const before = JSON.stringify(sources[0]);
    read(sources);
    expect(JSON.stringify(sources[0])).toBe(before);
  });
  it("a child collection that is not whole leaves the cell empty — not a count of what came", () => {
    const partial = [
      engines(),
      PARTS(ROWS, { status: "loading", useMockData: false, mockData: [] }),
    ];
    expect(cells(partial, "partCount")).toEqual([null, null, null]);
  });
});

describe("ADR-343 Round 3 — related rows stay within the parent's bucket", () => {
  const parentWith = (fn: string, extra = {}) =>
    engines({
      schema: [
        ...ENGINE_FIELDS,
        {
          id: "r",
          key: "fold",
          type: fn === "count" ? "number" : "string",
          rollup: rollup(fn, extra),
        },
      ],
    });

  it("preserves the outer OR and combines the whole group with the period", () => {
    const where = {
      id: "w",
      op: "or",
      items: ["ok", "bad"].map((value) => ({
        id: value,
        fields: [["data:field:p-status"]],
        op: "equals",
        value,
      })),
    };
    const parts = PARTS(ROWS);
    expect(cells([parentWith("count", { where }), parts], "fold")).toEqual([
      2, 1, 0,
    ]);
    expect(
      cells([parentWith("count", { where, period: "life" }), parts], "fold"),
    ).toEqual([1, 0, 0]);
  });

  it.each(["min", "max"])(
    "%s excludes values outside the choices and reports the omissions",
    (fn) => {
      const parent = parentWith(fn, { field: "p-status" });
      const parts = PARTS([...ROWS, { id: "p4", engine: "e3", status: "bad" }]);
      const choices = (values: string[]) => ({
        ...parts,
        schema: parts.schema.map((field) =>
          field.id === "p-status"
            ? {
                ...field,
                options: values.map((value) => ({ value, label: value })),
              }
            : field,
        ),
      });
      const onlyOk = choices(["ok"]);
      expect(cells([parent, onlyOk], "fold")).toEqual(["ok", "ok", null]);
      expect(
        catalogMissingTargets(parent as never, [parent, onlyOk] as never),
      ).toMatchObject({ excludedOptions: 2 });
      // A schema edit can change the choice set without changing either rows array.
      expect(cells([parent, choices(["ok", "bad"])], "fold")).toEqual([
        fn === "min" ? "ok" : "bad",
        "ok",
        "bad",
      ]);
    },
  );

  it("a successful empty response after loading counts zero, a partial response is blank", () => {
    const parent = parentWith("count");
    const parts = PARTS([], { useMockData: false, status: "loading" });
    const ready = { ...parts, status: "success", runtimeData: [] };
    expect(cells([parent, parts], "fold")).toEqual([null, null, null]);
    expect(cells([parent, ready], "fold")).toEqual([0, 0, 0]);
    expect(
      cells(
        [parent, { ...ready, referenceRows: { rows: [], partial: true } }],
        "fold",
      ),
    ).toEqual([null, null, null]);
  });
});

describe("ADR-343 Phase 4 — rows an API fills keep the value the server gave", () => {
  const apiEngines = (rows: Record<string, unknown>[]) =>
    engines({ useMockData: false, runtimeData: rows, mockData: [] });
  it("an API row's own rollup value stands; a row without one is read", () => {
    const sources = [
      apiEngines([
        { id: "e1", name: "Alpha", partCount: 99 },
        { id: "e2", name: "Beta" },
      ]),
      PARTS(ROWS),
    ];
    expect(cells(sources, "partCount")).toEqual([99, 1]);
  });
  it("converted sample rows recompute even if they carry a value", () => {
    const sources = [
      engines({
        mockData: [{ id: "e1", name: "Alpha", partCount: 99 }],
      }),
      PARTS(ROWS),
    ];
    expect(cells(sources, "partCount")).toEqual([2]);
  });
});

describe("ADR-343 Phase 4 — a derived field is one judgment", () => {
  it("a formula and a rollup are derived; a plain field is not", () => {
    expect(isDerivedField({ formula: "'a'" })).toBe(true);
    expect(isDerivedField({ rollup: { fn: "count" } })).toBe(true);
    expect(isDerivedField({})).toBe(false);
    expect(isDerivedField(undefined)).toBe(false);
  });
});

describe("ADR-343 Phase 4 — a rollup is no reference cell of its target", () => {
  it("a Parts row pointing at an engine shows the engine's stored fields, not its rollups", async () => {
    const { referenceCellFields } =
      await import("../../../collections/referenceCells");
    const { viewRunReferences } =
      await import("../../../collections/view/evaluate");
    const sources = [engines(), PARTS(ROWS)];
    const parts = sources[1] as ReturnType<typeof PARTS>;
    const keys = referenceCellFields(
      parts.schema as never,
      viewRunReferences(sources as never),
    ).map((cell) => cell.key);
    expect(keys).toEqual(["engine.name"]);
  });
});

describe("ADR-343 Phase 4 — a value through a reference is not summed (결정 7)", () => {
  const cell = (fn: "sum" | "mean" | "median" | "min" | "max" | "count") =>
    catalogAggregateValue(
      {
        key: "engine.name",
        fn,
        field: {
          key: "engine.size",
          type: "number",
          path: ["f-engine", "f-size"],
        },
        fields: [],
      } as never,
      () => [10, 10, 5],
      3,
      () => [],
    );
  it("a totals · group cell over a reference cell is blank for sum · mean · median", () => {
    expect(cell("sum")).toBe("");
    expect(cell("mean")).toBe("");
    expect(cell("median")).toBe("");
  });
  it("count · min · max do not repeat a target — they stay", () => {
    expect(cell("count")).toBe(3);
    expect(cell("min")).toBe(5);
    expect(cell("max")).toBe(10);
  });
});

describe("ADR-343 Phase 4 — a rollup is derived like a formula: no source value is read into it", () => {
  it("intake does not coerce a rollup column's incoming text (a plain number column is)", async () => {
    const { normalizeRows } =
      await import("../../../collections/intake/normalizeRows");
    const fields = [
      { id: "a", key: "plain", type: "number" },
      { id: "b", key: "total", type: "number", rollup: rollup("count") },
    ];
    const { rows } = normalizeRows(
      [{ plain: "7", total: "99" }],
      fields as never,
      "text",
    );
    expect(rows[0]).toEqual({ plain: 7, total: "99" });
  });
  it("a notation declared on a derived column is not written back (outgoing)", async () => {
    const { outgoingRecord } =
      await import("../../../collections/intake/outgoing");
    expect(
      outgoingRecord({ flag: true, total: true }, [
        {
          id: "a",
          key: "flag",
          type: "boolean",
          encoding: { kind: "flag", true: "Y", false: "N" },
        },
        {
          id: "b",
          key: "total",
          type: "boolean",
          encoding: { kind: "flag", true: "Y", false: "N" },
          rollup: rollup("count"),
        },
      ] as never),
    ).toEqual({ flag: "Y", total: true });
  });
});

describe("ADR-341 결정 1 — a rollup keeps the field's aggregate constraints", () => {
  // Engines e1 · e2 · e3; Parts point at them with a quantity paired with its row's unit.
  const sumOf = (fn = "sum") =>
    engines({
      schema: [
        ...ENGINE_FIELDS,
        {
          id: "r-count",
          key: "partCount",
          type: "number",
          rollup: rollup("count"),
        },
        {
          id: "r",
          key: "fold",
          type: "number",
          rollup: rollup(fn, { field: "p-qty" }),
        },
      ],
    });
  const parts = (
    units: [string, string, string],
    qty: Record<string, unknown> = {},
  ) => {
    const base = PARTS(ROWS.map((row, at) => ({ ...row, unit: units[at] })));
    return {
      ...base,
      schema: [
        ...base.schema.map((field) =>
          field.id === "p-qty"
            ? { ...field, unit: { fieldId: "p-unit" }, ...qty }
            : field,
        ),
        { id: "p-unit", key: "unit", type: "string" },
      ],
    };
  };

  it("one unit in the bucket folds as before", () => {
    expect(cells([sumOf(), parts(["kg", "kg", "kg"])], "fold")).toEqual([
      5,
      5,
      null,
    ]);
  });
  it("mixed units in a parent's bucket leave that cell empty — not 5", () => {
    expect(cells([sumOf(), parts(["kg", "L", "kg"])], "fold")).toEqual([
      null,
      5,
      null,
    ]);
  });
  it("an empty unit beside a known one leaves the cell empty", () => {
    expect(cells([sumOf(), parts(["kg", "", "kg"])], "fold")).toEqual([
      null,
      5,
      null,
    ]);
  });
  it.each(["sum", "mean", "median", "min", "max"])(
    "a field that blocks aggregates refuses %s; the count stays",
    (fn) => {
      const sources = [
        sumOf(fn),
        parts(["kg", "kg", "kg"], { aggregate: "none" }),
      ];
      expect(cells(sources, "fold")).toEqual([null, null, null]);
      expect(cells(sources, "partCount")).toEqual([2, 1, 0]);
    },
  );
  it("an identifier field refuses a sum", () => {
    expect(
      cells(
        [sumOf(), parts(["kg", "kg", "kg"], { role: "identifier" })],
        "fold",
      ),
    ).toEqual([null, null, null]);
  });
  it("a choice field's least · most stay allowed even when it blocks aggregates", () => {
    const parent = engines({
      schema: [
        ...ENGINE_FIELDS,
        {
          id: "r",
          key: "fold",
          type: "string",
          rollup: rollup("max", { field: "p-status" }),
        },
      ],
    });
    const base = PARTS(ROWS);
    const choices = {
      ...base,
      schema: base.schema.map((field) =>
        field.id === "p-status"
          ? {
              ...field,
              aggregate: "none",
              options: ["ok", "bad"].map((value) => ({ value, label: value })),
            }
          : field,
      ),
    };
    expect(cells([parent, choices], "fold")).toEqual(["bad", "ok", null]);
  });
  it("the panels count the cells a constraint left empty", () => {
    const parent = sumOf();
    const mixed = parts(["kg", "L", "kg"]);
    expect(
      catalogMissingTargets(parent as never, [parent, mixed] as never),
    ).toMatchObject({ refusedRollups: 2 });
  });
});
