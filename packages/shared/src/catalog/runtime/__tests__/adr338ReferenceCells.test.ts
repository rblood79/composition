import {
  clearFieldIdIndex,
  registerFieldIds,
  resolveFieldRef,
} from "@composition/rendering";
import { beforeEach, describe, expect, it } from "vitest";
import { computedRowSource } from "../../../collections/formula/compute";
import { fieldReferenceOf } from "../../../collections/fieldReference";
import {
  compileFieldTemplate,
  interpolateFieldTemplate,
} from "../../../collections/fieldTemplate";
import {
  storedToTemplate,
  templateToStored,
} from "../../../collections/fieldTemplateStorage";
import { referenceCellFields } from "../../../collections/referenceCells";
import { viewRunReferences } from "../../../collections/view/evaluate";
import { catalogBoundRows, catalogMissingTargets } from "../dataBinding";
import { catalogColumnFilterConditionId } from "../filterScope";
import {
  catalogFieldPathOf,
  catalogRowSlicesView,
  catalogTableFacetQueries,
} from "../tableStateQuery";

/**
 * ADR-338 Phase 1 · 2 (G1 · G2) — a reference field's target values beside it, on every row a list
 * reads. Expected values are written by hand from the small tables below.
 */
const TEAMS = {
  id: "teams",
  name: "Teams",
  useMockData: true,
  schema: [
    { id: "t-key", key: "code", type: "string" },
    { id: "t-name", key: "name", type: "string" },
    { id: "t-due", key: "due", type: "date" },
    {
      id: "t-boss",
      key: "boss",
      type: "reference",
      reference: { collectionId: "users", keyField: "u-id" },
    },
  ],
  mockData: [
    { code: "a", name: "Alpha", due: "2026-01-01T00:30:00+02:00", boss: "1" },
    { code: "b", name: "Beta", due: "2025-12-31T23:00:00Z", boss: "2" },
    // (ADR-347 — a key two rows hold is 「모호」: this row's own code keeps team `a` one row's.)
    { code: "c", name: "Alpha again" },
    { code: "", name: "No key" },
  ],
};
const SCHEMA = [
  { id: "u-id", key: "id", type: "string" },
  { id: "u-title", key: "title", type: "string" },
  {
    id: "u-team",
    key: "team",
    type: "reference",
    reference: { collectionId: "data:collection:teams", keyField: "t-key" },
  },
];
const ROWS: Record<string, unknown>[] = [
  { id: "1", title: "Ann", team: "a" },
  { id: "2", title: "Bo", team: "b" },
  { id: "3", title: "Cy", team: "" },
  { id: "4", title: "Di", team: "gone" },
];
const users = (more: Record<string, unknown> = {}) => ({
  id: "users",
  name: "Users",
  useMockData: true,
  schema: SCHEMA,
  mockData: ROWS,
  ...more,
});
const BINDING = { collectionId: "data:collection:users", fieldMap: {} };
const read = (
  sources: unknown[],
  slices?: unknown,
  binding: unknown = BINDING,
  kind: "items" | "records" = "items",
) =>
  catalogBoundRows(
    binding as never,
    sources as never,
    kind,
    100,
    0,
    slices as never,
  )!;
const values = (rows: ReturnType<typeof read>, key: string) =>
  rows.map((row) => row.values[key]);
const c = (
  id: string,
  op: string,
  value: unknown,
  path = ["u-team", "t-name"],
) => ({
  id,
  fields: [path.map((step) => `data:field:${step}`)],
  op,
  value,
});
const tree = (...items: unknown[]) => ({ id: "w", op: "and", items });
const view = (...items: unknown[]) => ({
  ...BINDING,
  query: { values: {}, queries: [{ where: tree(...items) }] },
});

beforeEach(() => clearFieldIdIndex());

describe("Decision 1 · 2 — what a field points at, which row it finds", () => {
  it("answers a stored reference and a Page field in one form; nothing for the rest", () => {
    expect(fieldReferenceOf(SCHEMA[2] as never)).toEqual({
      collectionId: "teams",
      keyField: "t-key",
    });
    expect(fieldReferenceOf({ type: "page" })).toEqual({
      collectionId: "pages",
      keyField: "f-pages-id",
    });
    expect(fieldReferenceOf({ type: "string" })).toBeUndefined();
    expect(fieldReferenceOf(undefined)).toBeUndefined();
  });

  it("a key two target rows hold finds none (ADR-347 사용자 결정 1 — was the first); an empty cell points at none (a target with an empty key is not it)", () => {
    expect(values(read([users(), TEAMS]), "team.name")).toEqual([
      "Alpha",
      "Beta",
      undefined,
      undefined,
    ]);
    const twins = {
      ...TEAMS,
      mockData: [...TEAMS.mockData, { code: "a", name: "Alpha twin" }],
    };
    expect(values(read([users(), twins]), "team.name")).toEqual([
      undefined,
      "Beta",
      undefined,
      undefined,
    ]);
  });
});

describe("Decision 3 — the cells", () => {
  it("one step: not the key it matches, not the target's own reference", () => {
    const row = read([users(), TEAMS])[0]!.values;
    expect(Object.keys(row).filter((key) => key.startsWith("team."))).toEqual([
      "team.name",
      "team.due",
    ]);
  });

  it("the source rows are untouched and each copy knows its row", () => {
    const before = JSON.stringify(ROWS);
    const rows = read([users(), TEAMS], undefined, BINDING, "records");
    expect(JSON.stringify(ROWS)).toBe(before);
    expect(computedRowSource(rows[0]!.values)).toBe(ROWS[0]);
  });

  it("the row's own flat value stays for a reference (an empty one too), a page's stands over it", () => {
    const own = [
      { id: "1", team: "a", "team.name": "Local" },
      { id: "2", team: "a", "team.name": "" },
      { id: "3", team: "a", "team.name": null },
      { id: "4", team: "a", "team.name": undefined },
      { id: "5", team: "a" },
    ];
    expect(
      values(
        read([users({ mockData: own }), TEAMS], undefined, BINDING, "records"),
        "team.name",
      ),
    ).toEqual(["Local", "", null, undefined, "Alpha"]);
    const pages = {
      id: "pages",
      name: "Pages",
      useMockData: true,
      schema: [
        { id: "f-pages-id", key: "id", type: "string" },
        { id: "f-pages-name", key: "name", type: "string" },
      ],
      mockData: [{ id: "p1", name: "Home" }],
    };
    const rows = read([
      users({
        schema: [
          ...SCHEMA.slice(0, 2),
          { id: "u-page", key: "page", type: "page" },
        ],
        mockData: [{ id: "1", page: "p1", "page.name": "Own" }],
      }),
      pages,
    ]);
    expect(values(rows, "page.name")).toEqual(["Home"]);
  });

  it("the same array while the rows and the target stay; another once a target row changes", () => {
    const table = users();
    const at = (teams: unknown) =>
      read([table, teams], undefined, BINDING, "records")[0]!.values;
    expect(at(TEAMS)).toBe(at(TEAMS));
    const renamed = {
      ...TEAMS,
      mockData: [{ code: "a", name: "Omega" }, TEAMS.mockData[1]!],
    };
    expect(at(renamed)["team.name"]).toBe("Omega");
    expect(at(TEAMS)["team.name"]).toBe("Alpha");
  });

  it("a server's pinned rows · a server group's rows · nested child rows get their cells", () => {
    const pinned = read([users(), TEAMS], {
      pins: { top: ["9"], bottom: [], rows: [{ id: "9", team: "b" }] },
    });
    expect(pinned[0]!.values["team.name"]).toBe("Beta");
    const grouped = read(
      [
        users({
          useMockData: false,
          runtimeData: [{ title: "Ann", "@count": 1 }],
        }),
        TEAMS,
      ],
      {
        groups: {
          keys: ["title"],
          expanded: "all",
          aggregates: [],
          served: () => ({ rows: [{ id: "8", team: "a" }] }),
        },
      },
      {
        ...BINDING,
        query: {
          values: {},
          queries: [],
          served: { complete: true, state: true },
        },
      },
    );
    expect(grouped[0]!.children?.[0]?.values["team.name"]).toBe("Alpha");
    const nested = read(
      [
        users({
          schema: [...SCHEMA, { id: "u-kids", key: "kids", type: "array" }],
          mockData: [
            {
              id: "1",
              team: "a",
              kids: [{ id: "2", team: "b", kids: [{ id: "3", team: "a" }] }],
            },
          ],
        }),
        TEAMS,
      ],
      undefined,
      { ...BINDING, fieldMap: { children: "data:field:u-kids" } },
    );
    const child = nested[0]!.children![0]!;
    expect(child.values["team.name"]).toBe("Beta");
    expect(child.children![0]!.values["team.name"]).toBe("Alpha");
  });

  it("a grouped view's rows are its result's — no cell is added", () => {
    const rows = read([users(), TEAMS], undefined, {
      ...BINDING,
      query: {
        values: {},
        queries: [
          {
            where: tree(),
            groupBy: [["data:field:u-team"]],
            aggregates: [{ fn: "count", as: "n" }],
          },
        ],
      },
    });
    expect(rows[0]!.values).toMatchObject({ team: "a", n: 1 });
    expect("team.name" in rows[0]!.values).toBe(false);
  });

  it("a target's computed cells come with it as its own lists show them (null until the engine is here)", () => {
    const rows = read([
      users(),
      {
        ...TEAMS,
        schema: [
          ...TEAMS.schema,
          { id: "t-sum", key: "sum", type: "number", formula: "1 + 1" },
        ],
      },
    ]);
    expect("team.sum" in rows[0]!.values).toBe(true);
  });
});

describe("Decision 4 — a target that is not there · not here yet", () => {
  it("keeps the row with empty cells and counts it; a target still loading · absent counts none", () => {
    const rows = read([users(), TEAMS]);
    expect(rows.length).toBe(4);
    expect(rows.missingTargets).toBe(1);
    expect(rows.missingPages).toBeUndefined();
    for (const teams of [
      { ...TEAMS, useMockData: false, status: "loading" },
      { ...TEAMS, useMockData: false, status: "idle", mockData: undefined },
      { ...TEAMS, useMockData: false, status: "error" },
    ]) {
      const waiting = read([users(), teams]);
      expect(waiting.length).toBe(4);
      expect(waiting.missingTargets).toBeUndefined();
      expect("team.name" in waiting[0]!.values).toBe(false);
    }
    expect(read([users()]).missingTargets).toBeUndefined();
    expect(
      catalogMissingTargets(users() as never, [TEAMS as never]),
    ).toMatchObject({
      pages: 0,
      targets: 1,
    });
    // (It arrives: the cells and the count are there.)
    const arrived = read([
      users(),
      {
        ...TEAMS,
        useMockData: false,
        status: "success",
        mockData: undefined,
        runtimeData: TEAMS.mockData,
      },
    ]);
    expect(values(arrived, "team.name")[0]).toBe("Alpha");
    expect(arrived.missingTargets).toBe(1);
  });
});

describe("the cells as fields — a Table's menus · sort · search", () => {
  const targets = viewRunReferences([TEAMS as never]);
  const fields = [...SCHEMA, ...referenceCellFields(SCHEMA, targets)];

  it("names a cell's field by its path, with the target's type — and no id of its own", () => {
    const field = fields.find((item) => item.key === "team.due")!;
    expect(field).toMatchObject({ type: "date", path: ["u-team", "t-due"] });
    expect("id" in field).toBe(false);
    expect(catalogFieldPathOf(fields, "team.due")).toEqual([
      "data:field:u-team",
      "data:field:t-due",
    ]);
    // (A field of that name in the schema is the field — no cell stands over it.)
    expect(
      referenceCellFields(
        [...SCHEMA, { id: "x", key: "team.name", type: "string" }],
        targets,
      ).map((item) => item.key),
    ).toEqual(["team.due"]);
  });

  it("sorts a date cell as a date — as the view's path does", () => {
    const sorted = read([users(), TEAMS], {
      sorts: [{ key: "team.due", direction: "ascending" }],
    });
    // (A = 2025-12-31T22:30Z · B = 23:00Z — as text it is the other way round.)
    expect(values(sorted, "id").slice(0, 2)).toEqual(["1", "2"]);
    const byPath = read([users(), TEAMS], undefined, {
      ...BINDING,
      query: {
        values: {},
        queries: [
          {
            where: tree(),
            sort: [
              {
                field: ["data:field:u-team", "data:field:t-due"],
                direction: "ascending",
              },
            ],
          },
        ],
      },
    });
    expect(values(byPath, "id").slice(0, 2)).toEqual(["1", "2"]);
  });

  it("an id that reads like two joined ids keeps its own field", () => {
    const schema = [
      { id: "u-id", key: "id", type: "string" },
      { id: "a__b", key: "title", type: "string" },
      {
        id: "a",
        key: "team",
        type: "reference",
        reference: { collectionId: "teams", keyField: "t-key" },
      },
    ];
    const teams = {
      ...TEAMS,
      schema: [TEAMS.schema[0]!, { id: "b", key: "name", type: "string" }],
    };
    const sources = [
      users({
        schema,
        mockData: [
          { id: "1", title: "Ann", team: "a" },
          { id: "2", title: "Beta", team: "b" },
        ],
      }),
      teams,
    ];
    const rows = read(sources, {
      where: tree(
        c(catalogColumnFilterConditionId("team.name"), "equals", "Beta", [
          "a",
          "b",
        ]),
      ),
    });
    expect(values(rows, "id")).toEqual(["2"]);
    expect(
      interpolateFieldTemplate(
        compileFieldTemplate("{#a__b}")!,
        rows[0]!.values,
      ),
    ).toBe("Beta");
    expect(
      interpolateFieldTemplate(
        compileFieldTemplate("{#a__b}")!,
        read(sources)[0]!.values,
      ),
    ).toBe("Ann");
  });

  it("a target's field id that is also another collection's changes no stored token", () => {
    const own = users({
      schema: [...SCHEMA, { id: "shared", key: "note", type: "string" }],
      mockData: [{ id: "1", team: "a", note: "mine" }],
    });
    const teams = {
      ...TEAMS,
      schema: [TEAMS.schema[0]!, { id: "shared", key: "name", type: "string" }],
    };
    registerFieldIds(own.schema);
    const row = read([own, teams])[0]!.values;
    expect(
      interpolateFieldTemplate(compileFieldTemplate("{#shared}")!, row),
    ).toBe("mine");
  });
});

describe("G2 (i) — a Column's menu reads the shown cell, a view · a filter bar the target", () => {
  const api = users({
    useMockData: false,
    status: "success",
    mockData: undefined,
    runtimeData: [
      { id: "1", team: "a", "team.name": "Local" },
      { id: "2", team: "a" },
      { id: "3", team: "b" },
      { id: "4", team: "a", "team.name": "" },
      { id: "5", team: "a", "team.name": null },
    ],
  });
  const sources = [api, TEAMS];
  const key = "team.name";
  const column = catalogColumnFilterConditionId(key);
  const ids = (slices: unknown, binding: unknown = BINDING) =>
    values(read(sources, slices, binding), "id");

  it("filters · searches · sorts by what the cell shows", () => {
    expect(ids({ where: tree(c(column, "equals", "Local")) })).toEqual(["1"]);
    expect(ids({ where: tree(c(column, "equals", "Alpha")) })).toEqual(["2"]);
    expect(
      ids({ search: { keys: [key], text: "local", match: "contains" } }),
    ).toEqual(["1"]);
    expect(
      ids({ search: { keys: [key], text: "alpha", match: "contains" } }),
    ).toEqual(["2"]);
    expect(
      ids({ sorts: [{ key, direction: "ascending" }] }).slice(0, 3),
    ).toEqual(["2", "3", "1"]);
  });

  it("a filter bar's condition and an authored view's on the same path keep the target row's value", () => {
    expect(ids({ where: tree(c("chip-1", "equals", "Alpha")) })).toEqual([
      "1",
      "2",
      "4",
      "5",
    ]);
    expect(ids({ where: tree(c("chip-1", "equals", "Local")) })).toEqual([]);
    expect(ids(undefined, view(c("author", "equals", "Alpha")))).toEqual([
      "1",
      "2",
      "4",
      "5",
    ]);
    // (Both at once — each by its own reading, in an `or` group too.)
    expect(
      ids({
        where: tree(
          c("chip-1", "equals", "Alpha"),
          c(column, "equals", "Local"),
        ),
      }),
    ).toEqual(["1"]);
    expect(
      ids({
        where: {
          id: "w",
          op: "and",
          items: [
            c(column, "equals", "Local"),
            { id: "g", op: "or", items: [c("chip-1", "equals", "Alpha")] },
          ],
        },
      }),
    ).toEqual(["1"]);
  });

  it("its candidate values are the cells' — with a filter bar's condition kept by the target", () => {
    const fields = [
      ...SCHEMA,
      ...referenceCellFields(SCHEMA, viewRunReferences([TEAMS as never])),
    ];
    const facet = (skip: string, where: unknown) =>
      Object.fromEntries(
        read(
          sources,
          undefined,
          {
            ...BINDING,
            query: {
              values: {},
              loaded: { complete: true },
              queries: catalogTableFacetQueries(
                undefined,
                catalogRowSlicesView({ where } as never, fields),
                catalogFieldPathOf(fields, key)!,
                skip,
              ),
            },
          },
          "records",
        ).map((row) => [String(row.values[key]), row.values.count]),
      );
    const where = tree(
      c(column, "equals", "Local"),
      c("chip-1", "equals", "Alpha"),
    );
    expect(facet(column, where)).toEqual({ Local: 1, Alpha: 1, null: 2 });
    // (The chip's own candidates: the target's names, under the Column's filter on the cells.)
    expect(facet("chip-1", where)).toEqual({ Alpha: 1 });
  });

  it("groups by the cells, and follows the target and the memo", () => {
    const grouped = (teams: unknown) =>
      read([api, teams], {
        groups: {
          keys: [key],
          expanded: [],
          aggregates: [],
          closedChild: false,
        },
      }).map((row) => [row.values[key], row.group?.count]);
    const expected = [
      ["Local", 1],
      ["Alpha", 1],
      ["Beta", 1],
      ["", 1],
      [null, 1],
    ];
    expect(grouped(TEAMS)).toEqual(expected);
    expect(grouped(TEAMS)).toEqual(expected);
    const renamed = {
      ...TEAMS,
      mockData: [{ code: "a", name: "Omega" }, TEAMS.mockData[1]!],
    };
    expect(grouped(renamed)[1]).toEqual(["Omega", 1]);
    const filtered = (teams: unknown, value: string) =>
      values(
        read([api, teams], { where: tree(c(column, "equals", value)) }),
        "id",
      );
    expect(filtered(TEAMS, "Alpha")).toEqual(["2"]);
    expect(filtered(renamed, "Alpha")).toEqual([]);
    expect(filtered(renamed, "Omega")).toEqual(["2"]);
  });
});

describe("Decision 7 — the stored token", () => {
  const text = (template: string, row: Record<string, unknown>) =>
    interpolateFieldTemplate(compileFieldTemplate(template)!, row);
  const fields = [
    { id: "u-team", key: "team" },
    { id: "u-team.#t-name", key: "team.name" },
    { id: "u-title", key: "title" },
  ];

  it("reads the cell by the two ids, follows both renames, and the older forms read as before", () => {
    const row = read([users(), TEAMS])[0]!.values;
    expect(text("{#u-team.#t-name}", row)).toBe("Alpha");
    expect(text("{#u-team.#t-due|date}", row)).toBe("2026-01-01");
    expect(text("{team.name}", row)).toBe("Alpha");
    expect(text("{#u-team.name}", row)).toBe("Alpha");
    expect(text("{#u-team.#t-gone}", row)).toBe("");
    const renamed = read([
      users({
        schema: SCHEMA.map((field) =>
          field.id === "u-team" ? { ...field, key: "squad" } : field,
        ),
        mockData: [{ id: "1", squad: "a" }],
      }),
      {
        ...TEAMS,
        schema: TEAMS.schema.map((field) =>
          field.id === "t-name" ? { ...field, key: "label" } : field,
        ),
        mockData: [{ code: "a", label: "Alpha" }],
      },
    ])[0]!.values;
    expect(text("{#u-team.#t-name}", renamed)).toBe("Alpha");
    // (A Chart's stored reference reads the same cell.)
    expect(resolveFieldRef("#u-team.#t-name")).toBe("squad.label");
  });

  it("what the author types is stored by ids and shown by names again", () => {
    const stored = templateToStored("{title}: {team.name|date} {team}", fields);
    expect(stored).toBe("{#u-title}: {#u-team.#t-name|date} {#u-team}");
    expect(storedToTemplate(stored, fields)).toBe(
      "{title}: {team.name|date} {team}",
    );
    // (A target gone: the token stays as stored — the author sees it.)
    expect(storedToTemplate("{#u-team.#x}", fields)).toBe("{#u-team.#x}");
  });
});
