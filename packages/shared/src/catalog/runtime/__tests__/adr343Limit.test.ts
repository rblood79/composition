import { beforeAll, describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import { derivedFieldProblem } from "../../../collections/derivedField";
import { loadFormulaEngine } from "../../../collections/formula/engine";
import { limitLevelOptions } from "../../../collections/limitLevel";
import { validateCatalogEntry } from "../../document/validation";

/**
 * ADR-343 Phase 5 (G5) — a value read against its limits, the parts (grade · remaining · ratio) as
 * cells, the worst grade of a parent's rows, and the definitions that are refused. Values are written
 * by hand from the small tables below.
 *
 * Models: m1 life 1000 · m2 life 0 (not above the floor) · m3 life empty. Parts (ceiling = the model's
 * life, warn at 80 %, action at 95 % of the span): p1 500 → normal · p2 800 → warn · p3 960 → action ·
 * p4 1000 → over · p5 on m2 → unknown · p6 on m3 → not measured · p7 on a model that is gone →
 * unknown · p8 no hours → not measured · p9 800 → warn · p10 1000 → over.
 */
const MODELS = {
  id: "models",
  name: "Models",
  useMockData: true,
  schema: [
    { id: "m-id", key: "id", type: "string" },
    { id: "m-life", key: "life", type: "number" },
  ],
  mockData: [
    { id: "m1", life: 1000 },
    { id: "m2", life: 0 },
    { id: "m3", life: null },
  ],
};
const LEVEL_OPTIONS = limitLevelOptions();
const PART_FIELDS = [
  {
    id: "p-hours",
    key: "hours",
    type: "number",
    limit: {
      max: ["p-model", "m-life"],
      warn: { at: 80, as: "percent" },
      action: { at: 95, as: "percent" },
    },
  },
  {
    id: "p-level",
    key: "level",
    type: "string",
    options: LEVEL_OPTIONS,
    limitPart: { of: "p-hours", part: "level" },
  },
  {
    id: "p-left",
    key: "left",
    type: "number",
    limitPart: { of: "p-hours", part: "remaining" },
  },
  {
    id: "p-ratio",
    key: "ratio",
    type: "number",
    limitPart: { of: "p-hours", part: "ratio" },
  },
];
const PARTS = (extra: Record<string, unknown> = {}) => ({
  id: "parts",
  name: "Parts",
  useMockData: true,
  schema: [
    { id: "p-id", key: "id", type: "string" },
    {
      id: "p-engine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "engines", keyField: "e-id" },
    },
    {
      id: "p-model",
      key: "model",
      type: "reference",
      reference: { collectionId: "models", keyField: "m-id" },
    },
    ...PART_FIELDS,
  ],
  mockData: [
    { id: "p1", engine: "e1", model: "m1", hours: 500 },
    { id: "p2", engine: "e1", model: "m1", hours: 800 },
    { id: "p3", engine: "e2", model: "m1", hours: 960 },
    { id: "p4", engine: "e2", model: "m1", hours: 1000 },
    { id: "p5", engine: "e3", model: "m2", hours: 5 },
    { id: "p6", engine: "e3", model: "m3", hours: 5 },
    { id: "p7", engine: "e4", model: "m9", hours: 5 },
    { id: "p8", engine: "e4", model: "m1", hours: null },
    { id: "p9", engine: "e5", model: "m1", hours: 800 },
    { id: "p10", engine: "e5", model: "m1", hours: 1000 },
  ],
  ...extra,
});
const ENGINE_FIELDS = [
  { id: "e-id", key: "id", type: "string" },
  { id: "e-name", key: "name", type: "string" },
];
const from = { collectionId: "parts", field: "p-engine" };
const ENGINES = (extra: Record<string, unknown> = {}) => ({
  id: "engines",
  name: "Engines",
  useMockData: true,
  schema: [
    ...ENGINE_FIELDS,
    {
      id: "e-worst",
      key: "worst",
      type: "string",
      options: LEVEL_OPTIONS,
      rollup: { from, fn: "max", field: "p-level" },
    },
    {
      id: "e-best",
      key: "best",
      type: "string",
      options: LEVEL_OPTIONS,
      rollup: { from, fn: "min", field: "p-level" },
    },
    {
      id: "e-kinds",
      key: "kinds",
      type: "number",
      rollup: { from, fn: "uniqueCount", field: "p-level" },
    },
    {
      id: "e-tightest",
      key: "tightest",
      type: "number",
      rollup: { from, fn: "max", field: "p-ratio" },
    },
    {
      id: "e-first",
      key: "firstId",
      type: "string",
      rollup: {
        from,
        fn: "first",
        field: "p-id",
        orderBy: { field: "p-ratio", direction: "descending" },
      },
    },
  ],
  mockData: ["e1", "e2", "e3", "e4", "e5"].map((id) => ({ id, name: id })),
  ...extra,
});
const read = (collection: string, sources: unknown[]) =>
  catalogBoundRows(
    { collectionId: `data:collection:${collection}`, fieldMap: {} } as never,
    sources as never,
  )!.map((row) => row.values);
const sources = [ENGINES(), PARTS(), MODELS];

describe("ADR-343 Phase 5 — a limit part's cells (the limit read from the model a row points at)", () => {
  const cells = read("parts", sources).map((values) => [
    values.id,
    values.level ?? null,
    values.left ?? null,
    values.ratio ?? null,
  ]);
  const of = (id: string) => cells.find((cell) => cell[0] === id)!;
  it("normal · warn · action · over at 0 · 80 % · 95 % · 100 % of the model's life", () => {
    expect(of("p1")).toEqual(["p1", "normal", 500, 0.5]);
    expect(of("p2")).toEqual(["p2", "warn", 200, 0.8]);
    expect(of("p3")).toEqual(["p3", "action", 40, 0.96]);
    expect(of("p4")).toEqual(["p4", "over", 0, 1]);
  });
  it("a ceiling 0 (not above the floor) and a model that is gone are 「unknown」 with no remaining · ratio", () => {
    expect(of("p5")).toEqual(["p5", "unknown", null, null]);
    expect(of("p7")).toEqual(["p7", "unknown", null, null]);
  });
  it("a model whose life is empty, or hours not measured, say nothing — not 「normal」", () => {
    expect(of("p6")).toEqual(["p6", null, null, null]);
    expect(of("p8")).toEqual(["p8", null, null, null]);
  });
  it("the source rows are untouched (the cells are copies)", () => {
    const parts = PARTS();
    const before = JSON.stringify(parts);
    read("parts", [ENGINES(), parts, MODELS]);
    expect(JSON.stringify(parts)).toBe(before);
  });
});

describe("ADR-343 Phase 5 — a parent's most urgent grade (a rollup over the children's grades)", () => {
  const engines = read("engines", sources);
  const of = (id: string) => engines.find((values) => values.id === id)!;
  it("max · min follow the grades' order, not their letters: [warn, over] is over (`over` < `warn` as text)", () => {
    expect(of("e5").worst).toBe("over");
    expect(of("e5").best).toBe("warn");
  });
  it("[normal, warn] → warn · [action, over] → over", () => {
    expect(of("e1").worst).toBe("warn");
    expect(of("e1").best).toBe("normal");
    expect(of("e2").worst).toBe("over");
    expect(of("e2").best).toBe("action");
  });
  it("[unknown, nothing] → unknown: a grade nobody could read is not hidden", () => {
    expect(of("e3").worst).toBe("unknown");
    expect(of("e4").worst).toBe("unknown");
  });
  it("the number of different grades · the highest ratio · the first row by ratio", () => {
    expect(of("e5").kinds).toBe(2);
    expect(of("e2").tightest).toBe(1);
    expect(of("e1").firstId).toBe("p2");
    expect(of("e2").firstId).toBe("p4");
  });
});

describe("ADR-343 Phase 5 — a limit written on the row's own fields", () => {
  it("a ceiling · a floor read from the row (`[field id]`), the direction down", () => {
    const tank = {
      id: "tanks",
      name: "Tanks",
      useMockData: true,
      schema: [
        { id: "t-id", key: "id", type: "string" },
        { id: "t-cap", key: "cap", type: "number" },
        { id: "t-floor", key: "floor", type: "number" },
        { id: "t-fill", key: "fill", type: "number" },
        {
          id: "t-left",
          key: "left",
          type: "number",
          limit: { max: ["t-cap"], min: ["t-floor"], direction: "down" },
        },
        {
          id: "t-lvl",
          key: "lvl",
          type: "string",
          options: LEVEL_OPTIONS,
          limitPart: { of: "t-left", part: "level" },
        },
        {
          id: "t-rem",
          key: "rem",
          type: "number",
          limitPart: { of: "t-left", part: "remaining" },
        },
      ],
      mockData: [
        { id: "a", cap: 200, floor: 20, left: 110 },
        { id: "b", cap: 200, floor: 20, left: 20 },
        { id: "c", cap: 200, floor: 20, left: 5 },
      ],
    };
    const rows = read("tanks", [tank]);
    expect(rows.map((values) => [values.lvl, values.rem])).toEqual([
      ["normal", 90],
      ["over", 0],
      ["over", -15],
    ]);
  });
});

describe("ADR-343 Phase 5 — the definitions that are refused", () => {
  beforeAll(async () => {
    await loadFormulaEngine();
  });
  it("a value that is itself computed is read from its computed cell (a pre-pass of the formulas)", () => {
    const doubled = {
      id: "doubled",
      name: "Doubled",
      useMockData: true,
      schema: [
        { id: "d-id", key: "id", type: "string" },
        { id: "d-fill", key: "fill", type: "number" },
        { id: "d-dbl", key: "dbl", type: "number", formula: "'d-fill' * 2" },
        {
          id: "d-dbl-limit",
          key: "dblLimited",
          type: "number",
          formula: "'d-dbl'",
          limit: { max: 100 },
        },
        {
          id: "d-lvl",
          key: "lvl",
          type: "string",
          options: LEVEL_OPTIONS,
          limitPart: { of: "d-dbl-limit", part: "level" },
        },
      ],
      mockData: [
        { id: "a", fill: 30 },
        { id: "b", fill: 50 },
      ],
    };
    expect(read("doubled", [doubled]).map((values) => values.lvl)).toEqual([
      "normal",
      "over",
    ]);
  });
  const collections = (parts = PARTS(), engines = ENGINES()) =>
    [engines, parts, MODELS] as never;
  it("a sound set of definitions passes", () => {
    expect(derivedFieldProblem(collections())).toBeUndefined();
  });
  it("a limit path to a field that is not there · a step that is not a reference", () => {
    const bad = (path: string[]) => {
      const parts = PARTS();
      parts.schema = parts.schema.map((field) =>
        field.id === "p-hours" ? { ...field, limit: { max: path } } : field,
      ) as never;
      return derivedFieldProblem(collections(parts))?.code;
    };
    expect(bad(["p-nope"])).toBe("LIMIT_PATH_INVALID");
    expect(bad(["p-model", "m-nope"])).toBe("LIMIT_PATH_INVALID");
    expect(bad(["p-hours", "m-life"])).toBe("LIMIT_PATH_INVALID");
    expect(bad(["p-model", "m-life"])).toBeUndefined();
  });
  it("a sum · a mean · a median of a grade · a ratio · a remaining is refused; the closed table passes", () => {
    const withFn = (fn: string, field: string) => {
      const engines = ENGINES();
      engines.schema = [
        ...engines.schema,
        { id: "e-x", key: "x", type: "number", rollup: { from, fn, field } },
      ] as never;
      return derivedFieldProblem(collections(PARTS(), engines))?.code;
    };
    for (const fn of ["sum", "mean", "median"])
      for (const field of ["p-level", "p-ratio", "p-left"])
        expect(withFn(fn, field)).toBe("ROLLUP_LIMIT_FN");
    // (a distinct count of ratios is not a count of something: refused; of grades it is fine)
    expect(withFn("uniqueCount", "p-ratio")).toBe("ROLLUP_LIMIT_FN");
    expect(withFn("uniqueCount", "p-level")).toBeUndefined();
    expect(withFn("min", "p-left")).toBeUndefined();
  });
  // The counter-example of §3.2: the parent's `peak` = the most of a part's ratio · the part's ceiling
  // reads the parent's `capAlias` · `capAlias` = `peak`: peak → ratio → ceiling → capAlias → peak.
  const loop = (capAlias: string) => {
    const engines = ENGINES();
    engines.schema = [
      ...engines.schema,
      { id: "e-cap", key: "capAlias", type: "number", formula: capAlias },
      {
        id: "e-peak",
        key: "peak",
        type: "number",
        rollup: { from, fn: "max", field: "p-ratio" },
      },
    ] as never;
    const parts = PARTS();
    parts.schema = parts.schema.map((field) =>
      field.id === "p-hours"
        ? { ...field, limit: { max: ["p-engine", "e-cap"] } }
        : field,
    ) as never;
    return derivedFieldProblem(collections(parts, engines));
  };
  it("a loop through a formula and a limit is `DERIVED_CYCLE`, the path in the reason", () => {
    const problem = loop("'e-peak'");
    expect(problem?.code).toBe("DERIVED_CYCLE");
    expect(problem?.at).toContain("engines.e-peak");
    expect(problem?.at).toContain("parts.p-ratio");
  });
  it("the same shape reading another rollup is an aggregate of an aggregate: refused", () => {
    const engines = ENGINES();
    engines.schema = [
      ...engines.schema,
      {
        id: "e-count",
        key: "partCount",
        type: "number",
        rollup: { from, fn: "count" },
      },
      { id: "e-cap", key: "capAlias", type: "number", formula: "'e-count'" },
      {
        id: "e-peak",
        key: "peak",
        type: "number",
        rollup: { from, fn: "max", field: "p-ratio" },
      },
    ] as never;
    const parts = PARTS();
    parts.schema = parts.schema.map((field) =>
      field.id === "p-hours"
        ? { ...field, limit: { max: ["p-engine", "e-cap"] } }
        : field,
    ) as never;
    expect(derivedFieldProblem(collections(parts, engines))?.code).toBe(
      "ROLLUP_OF_ROLLUP",
    );
  });
  it("a ceiling read from a stored field of the parent passes", () => {
    const engines = ENGINES();
    engines.schema = [
      ...engines.schema,
      { id: "e-rated", key: "rated", type: "number" },
      {
        id: "e-peak",
        key: "peak",
        type: "number",
        rollup: { from, fn: "max", field: "p-ratio" },
      },
    ] as never;
    const parts = PARTS();
    parts.schema = parts.schema.map((field) =>
      field.id === "p-hours"
        ? { ...field, limit: { max: ["p-engine", "e-rated"] } }
        : field,
    ) as never;
    expect(derivedFieldProblem(collections(parts, engines))).toBeUndefined();
  });
});

describe("ADR-343 Phase 5 — a limit in the document: its shape", () => {
  const entry = (schema: unknown[]) => ({
    kind: "collection",
    id: "data:collection:x",
    name: "X",
    schema,
    mockData: [],
    useMockData: true,
  });
  const code = (schema: unknown[]) => {
    try {
      validateCatalogEntry(entry(schema));
      return undefined;
    } catch (error) {
      return (error as { code?: string }).code;
    }
  };
  const value = (limit: unknown, extra: Record<string, unknown> = {}) => ({
    id: "v",
    key: "v",
    type: "number",
    limit,
    ...extra,
  });
  const part = (extra: Record<string, unknown> = {}) => ({
    id: "l",
    key: "l",
    type: "string",
    options: LEVEL_OPTIONS,
    limitPart: { of: "v", part: "level" },
    ...extra,
  });
  it("a sound value field and its level part", () => {
    expect(code([value({ max: 100 }), part()])).toBeUndefined();
    expect(
      code([
        value({ max: ["a", "b"], min: ["c"], warn: { at: 80, as: "percent" } }),
        part(),
      ]),
    ).toBeUndefined();
  });
  it("numbers written in the declaration: the ceiling is above the floor (a path is read per row)", () => {
    expect(code([value({ max: 10, min: 10 })])).toBe("LIMIT_NOT_ABOVE_FLOOR");
    expect(code([value({ max: 0 })])).toBe("LIMIT_NOT_ABOVE_FLOOR");
    expect(code([value({ max: ["a"], min: 50 })])).toBeUndefined();
  });
  it("a ceiling is required · a step as a share is 0 ~ 100 · the direction is up or down", () => {
    expect(code([value({})])).toBe("LIMIT_MAX_REQUIRED");
    expect(code([value({ max: 10, warn: { at: 150, as: "percent" } })])).toBe(
      "LIMIT_STEP_PERCENT",
    );
    expect(code([value({ max: 10, direction: "sideways" })])).toBe(
      "LIMIT_DIRECTION",
    );
    expect(code([value({ max: ["a", "b", "c"] })])).toBe("LIMIT_VALUE");
  });
  it("only a number field has limits", () => {
    expect(code([value({ max: 10 }, { type: "string" })])).toBe(
      "LIMIT_VALUE_NUMBER",
    );
  });
  it("a part names a field of the table that has a limit; the grade is the five choices in order", () => {
    expect(code([part()])).toBe("LIMIT_PART_TARGET");
    expect(code([{ id: "v", key: "v", type: "number" }, part()])).toBe(
      "LIMIT_PART_TARGET",
    );
    expect(code([value({ max: 1 }), part({ options: undefined })])).toBe(
      "LIMIT_LEVEL_OPTIONS",
    );
    expect(
      code([
        value({ max: 1 }),
        part({ options: [...LEVEL_OPTIONS].reverse() }),
      ]),
    ).toBe("LIMIT_LEVEL_OPTIONS");
  });
  it("a part's type follows its part: the grade a string, the others numbers", () => {
    expect(
      code([value({ max: 1 }), part({ type: "number", options: undefined })]),
    ).toBe("LIMIT_PART_TYPE");
    expect(
      code([
        value({ max: 1 }),
        {
          id: "r",
          key: "r",
          type: "number",
          limitPart: { of: "v", part: "ratio" },
        },
      ]),
    ).toBeUndefined();
  });
  it("one kind per derived field: a part is not also a formula · a rollup · a limit; no part is a key field", () => {
    expect(code([value({ max: 1 }), part({ formula: "'v'" })])).toBe(
      "DERIVED_ONE_KIND",
    );
    expect(code([value({ max: 1 }), part({ limit: { max: 1 } })])).toBe(
      "DERIVED_ONE_KIND",
    );
    expect(
      code([
        value({ max: 1 }),
        {
          id: "k",
          key: "k",
          type: "number",
          limitPart: { of: "v", part: "ratio" },
        },
      ]),
    ).toBeUndefined();
    const keyed = (id: string) => ({
      ...entry([
        { id: "v", key: "v", type: "number", limit: { max: 1 } },
        {
          id: "k",
          key: "k",
          type: "number",
          limitPart: { of: "v", part: "ratio" },
        },
      ]),
      keyField: id,
    });
    expect(() => validateCatalogEntry(keyed("k"))).toThrow();
    expect(() => validateCatalogEntry(keyed("v"))).not.toThrow();
  });
  it("a nested field has no limit · part", () => {
    expect(
      code([
        {
          id: "o",
          key: "o",
          type: "object",
          children: [{ id: "c", key: "c", type: "number", limit: { max: 1 } }],
        },
      ]),
    ).toBe("LIMIT_NESTED");
  });
});
