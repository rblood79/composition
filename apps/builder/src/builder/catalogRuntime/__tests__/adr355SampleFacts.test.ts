import "fake-indexeddb/auto";
import type { DataOp } from "@composition/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { limitLevelOptions } from "../../../../../../packages/shared/src/collections/limitLevel";
import { viewTargetMatch } from "../../../../../../packages/shared/src/collections/view/evaluate";
import { CatalogStorage } from "../storage";
import {
  applyOps,
  checked,
  collectionsOf,
  formulaField,
  openWorkspace,
  readRows,
  tables,
} from "./support/sampleWorldHarness";

/**
 * ADR-355 Phase 0 (G0) — what the sample world stands on, through the real workspace, data store
 * and applier (breakdown §2, F1 ~ F12 and V2 · V4). The expected values are written by hand.
 */
type Field = Extract<DataOp, { op: "create_collection" }>["schema"][number];
const create = (
  id: string,
  schema: Field[],
  rows: Record<string, unknown>[],
  extra: object = {},
): DataOp => ({
  op: "create_collection",
  id,
  name: id,
  schema,
  rows,
  keyField: schema[0]!.id,
  ...extra,
});
const key = (id: string): Field => ({ id, key: "id", type: "string" });
const refer = (
  id: string,
  name: string,
  collectionId: string,
  keyField: string,
  constraints?: object,
): Field => ({
  id,
  key: name,
  type: "reference",
  reference: {
    collectionId,
    keyField,
    ...(constraints ? { constraints } : {}),
  },
});
const count = (
  id: string,
  name: string,
  from: [string, string],
  extra = {},
): Field => ({
  id,
  key: name,
  type: "number",
  rollup: {
    from: { collectionId: from[0], field: from[1] },
    fn: "count",
    ...extra,
  },
});
const levelOf = (id: string, of: string): Field => ({
  id,
  key: "level",
  type: "string",
  options: limitLevelOptions(),
  limitPart: { of, part: "level" },
});

/** Kinds (life 100 h) · engines · parts · mounts — the referencing table first. */
const maintenance = (mounts: Record<string, unknown>[] = MOUNTS): DataOp[] => [
  create(
    "mounts",
    [
      key("m-id"),
      refer("m-part", "part", "parts", "p-id", { noOverlap: "span" }),
      refer("m-engine", "engine", "engines", "e-id", {}),
      { id: "m-start", key: "start", type: "date" },
      { id: "m-end", key: "end", type: "date" },
    ],
    mounts,
    { periods: [{ id: "span", start: "m-start", end: "m-end" }] },
  ),
  create(
    "parts",
    [
      key("p-id"),
      refer("p-kind", "kind", "kinds", "k-id", {}),
      {
        id: "p-hours",
        key: "hours",
        type: "number",
        limit: {
          max: ["p-kind", "k-life"],
          warn: { at: 80, as: "percent" },
          action: { at: 95, as: "percent" },
        },
      },
      levelOf("p-level", "p-hours"),
      {
        id: "p-left",
        key: "left",
        type: "number",
        limitPart: { of: "p-hours", part: "remaining" },
      },
    ],
    [
      { id: "p1", kind: "disk", hours: 50 },
      { id: "p2", kind: "disk", hours: 85 },
      { id: "p3", kind: "disk", hours: 97 },
    ],
  ),
  create(
    "engines",
    [
      key("e-id"),
      count("e-now", "now", ["mounts", "m-engine"], { period: "span" }),
      count("e-all", "all", ["mounts", "m-engine"]),
    ],
    [{ id: "e1" }, { id: "e2" }],
  ),
  create(
    "kinds",
    [key("k-id"), { id: "k-life", key: "life", type: "number" }],
    [{ id: "disk", life: 100 }],
  ),
];
const MOUNTS = [
  {
    id: "m1",
    part: "p1",
    engine: "e1",
    start: "2024-01-01",
    end: "2024-06-01",
  },
  { id: "m2", part: "p1", engine: "e2", start: "2024-06-01" },
  { id: "m3", part: "p2", engine: "e1", start: "2024-01-01" },
];

beforeAll(async () => {
  await loadFormulaEngine();
});

describe("ADR-355 G0 — several tables that point at each other", () => {
  it("F1 · F2: one step makes them all, the check passes, the derived cells read; one undo removes them all", async () => {
    const workspace = await openWorkspace("adr355-f1");
    const before = workspace.runtime.graph.revision;
    await applyOps(maintenance());
    expect(workspace.runtime.graph.revision).toBe(before + 1);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    // (Three references with rules — the check judged three, not none.)
    expect(checked().valid).toBeGreaterThanOrEqual(3);
    expect(readRows("engines")).toMatchObject([
      { id: "e1", now: 1, all: 2 },
      { id: "e2", now: 1, all: 1 },
    ]);
    expect(readRows("parts")).toMatchObject([
      { level: "normal", left: 50 },
      { level: "warn", left: 15 },
      { level: "action", left: 3 },
    ]);
    workspace.undo();
    await workspace.runtime.settled();
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("F3: one wrong aggregate reference refuses the whole change", async () => {
    const workspace = await openWorkspace("adr355-f3");
    const ops = maintenance() as Extract<DataOp, { op: "create_collection" }>[];
    ops[2]!.schema[1]!.rollup!.from.field = "m-part";
    await expect(applyOps(ops)).rejects.toMatchObject({
      code: "ROLLUP_REFERENCE_INVALID",
    });
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("F4: a reference whose table is not there is made, and the check says 「unknown」", async () => {
    await openWorkspace("adr355-f4");
    await applyOps([maintenance()[0]!]);
    const result = checked();
    expect(result.violation).toBe(0);
    expect(result.items.map((item) => item.code)).toContain("missing");
    expect(result.unknown).toBeGreaterThan(0);
  });

  it("F7 · F8: a reference to a row that is not there is judged only when it has rules", async () => {
    for (const [constraints, violation] of [
      [undefined, 0],
      [{}, 1],
    ] as const) {
      await openWorkspace("adr355-f7");
      await applyOps([
        create(
          "a",
          [key("a-id"), refer("a-b", "b", "b", "b-id", constraints)],
          [{ id: "a1", b: "gone" }],
        ),
        create("b", [key("b-id")], [{ id: "b1" }]),
      ]);
      expect(checked().violation).toBe(violation);
      if (violation) expect(checked().items[0]!.code).toBe("missing");
    }
  });

  it("F9: a level field without the five choices is refused", async () => {
    const workspace = await openWorkspace("adr355-f9");
    const ops = maintenance() as Extract<DataOp, { op: "create_collection" }>[];
    delete ops[1]!.schema[3]!.options;
    await expect(applyOps(ops)).rejects.toMatchObject({
      code: "LIMIT_LEVEL_OPTIONS",
    });
    expect(collectionsOf(workspace)).toHaveLength(0);
  });

  it("F10 · F11: a part mounted twice at once is one 「overlap」 at that part", async () => {
    await openWorkspace("adr355-f10");
    await applyOps(
      maintenance([
        ...MOUNTS,
        { id: "m4", part: "p2", engine: "e2", start: "2024-03-01" },
      ]),
    );
    expect(checked()).toMatchObject({ violation: 1, unknown: 0 });
    expect(checked().items[0]).toMatchObject({ code: "overlap", value: "p2" });
  });

  it("F12: two tables point at each other, and an aggregate is read against a limit", async () => {
    await openWorkspace("adr355-f12");
    await applyOps([
      create(
        "orgs",
        [
          key("o-id"),
          refer("o-head", "head", "people", "h-id", {}),
          { id: "o-cap", key: "capacity", type: "number" },
          {
            ...count("o-now", "now", ["people", "h-org"]),
            limit: { max: ["o-cap"] },
          },
          levelOf("o-level", "o-now"),
        ],
        [
          { id: "o1", head: "h1", capacity: 1 },
          { id: "o2", head: "h3", capacity: 3 },
        ],
      ),
      create(
        "people",
        [key("h-id"), refer("h-org", "org", "orgs", "o-id", {})],
        [
          { id: "h1", org: "o1" },
          { id: "h2", org: "o1" },
          { id: "h3", org: "o2" },
        ],
      ),
    ]);
    expect(checked()).toMatchObject({ violation: 0, unknown: 0 });
    expect(readRows("orgs")).toMatchObject([
      { now: 2, level: "over" },
      { now: 1, level: "normal" },
    ]);
  });

  it("A11: a second row with the same key makes every reference to it unreadable", () => {
    const match = viewTargetMatch(
      {
        schema: [{ id: "k", key: "id", type: "string" }],
        rows: [{ id: "a" }, { id: "b" }, { id: "b" }],
      },
      "k",
    )!;
    expect([match("a").kind, match("b").kind]).toEqual(["row", "ambiguous"]);
  });
});

describe("ADR-355 G0 — the world's mark and the appended field", () => {
  const MARK = { name: "Item code", version: "1", source: "sample-world?x=1" };
  const marked = create("marked", [{ ...key("k-id"), semantic: MARK }], []);
  const markOf = (workspace: Parameters<typeof collectionsOf>[0]) =>
    collectionsOf(workspace)[0]?.schema[0]?.semantic;

  it("V2 · V4: the shared definition stays through undo and redo in one session", async () => {
    const workspace = await openWorkspace("adr355-mark");
    await applyOps([marked]);
    expect(markOf(workspace)).toEqual(MARK);
    workspace.undo();
    await workspace.runtime.settled();
    expect(collectionsOf(workspace)).toHaveLength(0);
    workspace.redo();
    await workspace.runtime.settled();
    expect(markOf(workspace)).toEqual(MARK);
  });

  it("V2 · V4: and through save and reopen (a reopened session has no history)", async () => {
    const storage = new CatalogStorage(indexedDB, `adr355-${Math.random()}`);
    const workspace = await openWorkspace("adr355-reopen", { storage });
    const library = await buildCodeCatalogLibrary();
    await storage.create(workspace.runtime.graph.exportDocument(), library);
    await applyOps([marked]);
    await workspace.runtime.save();
    const reopened = new CatalogGraph(
      await storage.load(workspace.runtime.graph.projectId, library),
      library,
    );
    expect(
      (
        reopened.getEntry("data:collection:marked" as never) as unknown as {
          schema: Field[];
        }
      ).schema[0]!.semantic,
    ).toEqual(MARK);
  });

  it("add_field on a table that is there and create_collection are one step, undone and redone together", async () => {
    const workspace = await openWorkspace("adr355-append");
    await applyOps([
      create("items", [key("i-id")], [{ id: "i1" }, { id: "i2" }]),
    ]);
    const rows = JSON.stringify(tables()[0]!.mockData);
    await applyOps([
      create(
        "lines",
        [key("l-id"), refer("l-item", "item", "items", "i-id", {})],
        [{ id: "l1", item: "i1" }],
      ),
      {
        op: "add_field",
        collectionId: "items",
        field: count("i-lines", "lines", ["lines", "l-item"]),
      },
    ]);
    expect(readRows("items")).toMatchObject([{ lines: 1 }, { lines: 0 }]);
    const items = () => tables().find((table) => table.id === "items")!;
    expect(JSON.stringify(items().mockData)).toBe(rows);
    workspace.undo();
    await workspace.runtime.settled();
    expect(tables().map((table) => table.id)).toEqual(["items"]);
    expect(items().schema).toHaveLength(1);
    workspace.redo();
    await workspace.runtime.settled();
    expect(readRows("items")).toMatchObject([{ lines: 1 }, { lines: 0 }]);
  });

  it("an image field holds a small inline SVG (no outside address)", async () => {
    await openWorkspace("adr355-svg");
    const svg =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
    await applyOps([
      create(
        "media",
        [
          key("s-id"),
          { id: "s-pic", key: "pic", type: "string", format: "image" },
        ],
        [{ id: "s1", pic: svg }],
      ),
    ]);
    expect(tables()[0]!.mockData[0]!.pic).toBe(svg);
  });
});

describe("ADR-355 G0 — aggregates and formulas over each other", () => {
  const partners = (extra: Field[]): DataOp[] => [
    create(
      "partners",
      [
        key("n-id"),
        {
          ...count("n-in", "invoiced", ["invoices", "v-partner"]),
          rollup: {
            from: { collectionId: "invoices", field: "v-partner" },
            fn: "sum",
            field: "v-amount",
          },
        },
        {
          ...count("n-paid", "settled", ["payments", "y-partner"]),
          rollup: {
            from: { collectionId: "payments", field: "y-partner" },
            fn: "sum",
            field: "y-amount",
          },
          limit: { max: ["n-in"] },
        },
        ...extra,
      ],
      [{ id: "n1" }, { id: "n2" }],
    ),
    create(
      "invoices",
      [
        key("v-id"),
        refer("v-partner", "partner", "partners", "n-id", {}),
        { id: "v-amount", key: "amount", type: "number" },
      ],
      [{ id: "v1", partner: "n1", amount: 100 }],
    ),
    create(
      "payments",
      [
        key("y-id"),
        refer("y-partner", "partner", "partners", "n-id", {}),
        { id: "y-amount", key: "amount", type: "number" },
      ],
      [{ id: "y1", partner: "n1", amount: 15 }],
    ),
  ];

  it("a formula reads two aggregates of its row — 0 where there are no rows, while a limit there is empty", async () => {
    await openWorkspace("adr355-two-sums");
    await applyOps(
      partners([
        formulaField("n-left", "left", "'n-in' - 'n-paid'"),
        {
          id: "n-limit",
          key: "limitLeft",
          type: "number",
          limitPart: { of: "n-paid", part: "remaining" },
        },
      ]),
    );
    expect(readRows("partners")).toMatchObject([
      { invoiced: 100, settled: 15, left: 85, limitLeft: 85 },
      { invoiced: 0, settled: 0, left: 0, limitLeft: null },
    ]);
  });

  it("an aggregate's condition reads a formula field (「lines with a gap」)", async () => {
    await openWorkspace("adr355-gap");
    await applyOps([
      create(
        "rounds",
        [
          key("r-id"),
          count("r-known", "knownGaps", ["lines", "l-round"], {
            where: {
              id: "w",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [["data:field:l-known"]],
                  op: "notEquals",
                  value: 0,
                },
                {
                  id: "d",
                  fields: [["data:field:l-counted"]],
                  op: "exists",
                },
              ],
            },
          }),
          count("r-gaps", "gaps", ["lines", "l-round"], {
            where: {
              id: "w",
              op: "and",
              items: [
                {
                  id: "c",
                  fields: [["data:field:l-gap"]],
                  op: "notEquals",
                  value: 0,
                },
              ],
            },
          }),
        ],
        [{ id: "r1" }],
      ),
      create(
        "lines",
        [
          key("l-id"),
          refer("l-round", "round", "rounds", "r-id", {}),
          { id: "l-booked", key: "booked", type: "number" },
          { id: "l-counted", key: "counted", type: "number" },
          formulaField("l-gap", "gap", "'l-counted' - 'l-booked'"),
          formulaField(
            "l-known",
            "known",
            "if('l-counted' = null(), null(), 'l-counted' - 'l-booked')",
          ),
        ],
        [
          { id: "l1", round: "r1", booked: 5, counted: 5 },
          { id: "l2", round: "r1", booked: 5, counted: 3 },
          { id: "l3", round: "r1", booked: 5, counted: null },
        ],
      ),
    ]);
    // (An empty cell counts as 0 in a subtraction: a line not counted yet would be a gap of −5.
    //  The formula says what an empty count is, and the aggregate asks that the count is there.)
    expect(readRows("lines")).toMatchObject([
      { gap: 0, known: 0 },
      { gap: -2, known: -2 },
      { gap: -5, known: null },
    ]);
    expect(readRows("rounds")).toMatchObject([{ gaps: 2, knownGaps: 1 }]);
  });
});
