import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
} from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-351 G0 · G2 — the requests a hierarchy sends (text · count · order). The file
 * `fixtures/adr351-requests.json` was written by the code before ADR-351; the same hierarchies sent
 * the same requests after it (HC2 — the exceptions are ADR-351 Decision 12's closed list).
 */
afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

type Row = Record<string, unknown>;
/** One hierarchy of the fixture's collection: its parent field and its 「has children」 field. */
interface Hierarchy {
  parent: string;
  flag?: string;
}

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-loc", key: "loc", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
  { id: "f-lkids", key: "lkids", type: "boolean" },
];
const ASSEMBLY: Hierarchy = { parent: "f-parent", flag: "f-kids" };
const LOCATION: Hierarchy = { parent: "f-loc", flag: "f-lkids" };
// (assembly: E → M1 · M2, M1 → P1, X alone. location: X → M1, E alone.)
const ROWS: Row[] = [
  { id: "E", name: "Eng", parent: null, loc: null, kids: true, lkids: false },
  { id: "X", name: "Xtra", parent: null, loc: null, kids: false, lkids: true },
  { id: "M1", name: "Mid1", parent: "E", loc: "X", kids: true, lkids: false },
  { id: "M2", name: "Mid2", parent: "E", loc: null, kids: false, lkids: false },
  {
    id: "P1",
    name: "Part1",
    parent: "M1",
    loc: null,
    kids: false,
    lkids: false,
  },
];
const NUMBER_SCHEMA = [
  { id: "f-id", key: "id", type: "number" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-parent", key: "parent", type: "number" },
  { id: "f-kids", key: "kids", type: "boolean" },
];
const NUMBER_ROWS: Row[] = [
  { id: 5, name: "Eng", parent: null, kids: true },
  { id: 6, name: "Mid", parent: 5, kids: false },
];

interface Seen {
  method: string;
  url: string;
  body?: unknown;
}

function stubServer(rows: readonly Row[]) {
  const seen: Seen[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({
      method: init?.method ?? "GET",
      url: url.pathname + decodeURIComponent(url.search),
      ...(body ? { body } : {}),
    });
    if (body)
      return Response.json({
        ...answerBody(rows, body),
        treeCount: rows.length,
      });
    const params = url.searchParams;
    const named = params.get("parentOf") ?? params.get("parent");
    const pool = rows.filter((row) => {
      const value = row.parent;
      return named
        ? String(value) === named
        : value === null || value === undefined || value === "";
    });
    const rest = new URLSearchParams(
      [...params].filter(
        ([key]) => !["level", "parentOf", "parent"].includes(key),
      ),
    );
    return Response.json({
      items: answerSuffix(pool, rest).items,
      total: pool.length,
      treeCount: rows.length,
    });
  });
  return seen;
}

interface Scenario {
  schema?: typeof SCHEMA;
  rows?: Row[];
  format?: Record<string, unknown>;
  method?: string;
  queryParams?: { key: string; value: string }[];
  mapping?: Record<string, unknown>;
  hierarchies?: Hierarchy[];
  /** Table props beyond the binding (`treeFields` comes from `hierarchies` when there are two). */
  noFlag?: boolean;
  /** The collection declared no key before the hierarchy did (ADR-351 Decision 12-2). */
  noKey?: boolean;
  alsoPlainList?: boolean;
  /** Table state patches, in order. */
  steps?: Record<string, unknown>[];
}

/** The fixture's hierarchies: the first is the binding's, a Table lists them all when there are two. */
function rolesOf(hierarchies: readonly Hierarchy[]) {
  return {
    fieldMap: { value: "f-id", parentId: hierarchies[0]!.parent },
    treeFields:
      hierarchies.length > 1
        ? hierarchies.map((item) => ({ parentId: item.parent }))
        : undefined,
  };
}

async function requests(scenario: Scenario) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const seen = stubServer(scenario.rows ?? ROWS);
  const hierarchies = scenario.hierarchies ?? [ASSEMBLY];
  const declared = rolesOf(hierarchies);
  const h = await openAdr280Preview(
    scenario.alsoPlainList ? ["Table", "ListBox"] : ["Table"],
  );
  act(() => {
    h.session.receive(
      withHierarchies(
        {
          type: "CATALOG_DATA",
          version: 1,
          variables: [],
          collections: [
            {
              id: "parts",
              name: "Parts",
              schema: scenario.schema ?? SCHEMA,
              ...(scenario.noKey ? {} : { keyField: "f-id" }),
              mockData: [],
              useMockData: false,
            },
          ],
          apiEndpoints: [
            {
              id: "list",
              name: "listParts",
              baseUrl: "https://api.example.test",
              method: scenario.method ?? "POST",
              path: "/parts",
              targetCollection: "Parts",
              ...(scenario.queryParams
                ? { queryParams: scenario.queryParams }
                : {}),
              querySerialization: {
                pageSize: 50,
                ...(scenario.format ?? { kind: "body", childRows: true }),
              },
              responseMapping: {
                dataPath: "items",
                totalPath: "total",
                cursorPath: "cursor",
                keysUnique: true,
                ...scenario.mapping,
              },
            },
          ],
        },
        hierarchies.map((item) => ({
          parentId: item.parent,
          hasChildren: scenario.noFlag ? undefined : item.flag,
        })),
      ) as never,
    );
  });
  const id = h.ids[0] as NodeId;
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: declared.fieldMap,
      } as never)!,
    ),
  );
  if (declared.treeFields)
    h.workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: {
          treeFields: { kind: "set", value: declared.treeFields as never },
        },
      }),
    );
  if (scenario.alsoPlainList)
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: h.ids[1] as NodeId }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "parts",
          name: "Parts",
        } as never)!,
      ),
    );
  h.flush();
  await settle();
  const table = () =>
    [...h.session.root!.domInputs.values()].find(
      (record) => record.ruleId === "Table",
    )!;
  for (const patch of scenario.steps ?? []) {
    act(() => h.session.tables.setTableState(table().id, patch));
    await settle();
  }
  const failure = h.session.viewFailures.get("parts");
  h.view.unmount();
  return { requests: seen, ...(failure ? { failure } : {}) };
}

const open = (...keys: string[]) => ({ expandedKeys: keys });

const SCENARIOS: Record<string, Scenario> = {
  "body childRows": { steps: [open("E"), open("E", "M1")] },
  "body wholeTree": {
    format: { kind: "body", childRows: true, wholeTree: true },
    noFlag: true,
    steps: [open("E")],
  },
  "body level walk": {
    mapping: { treeCountPath: "treeCount" },
    noFlag: true,
    steps: [open("E")],
  },
  "body childRows beside a plain list": {
    alsoPlainList: true,
    steps: [open("E")],
  },
  "suffix childParentParams": {
    method: "GET",
    format: {
      kind: "suffix",
      childParentParams: { parent: "parentOf" },
      childTopParam: { name: "level", value: "top" },
    },
    steps: [open("E")],
  },
  "template childTemplateField": {
    method: "GET",
    queryParams: [{ key: "parent", value: "{{ parentKey }}" }],
    format: { kind: "suffix", childTemplateField: "parent" },
    steps: [open("E"), open("E", "M1")],
  },
  "two hierarchies, switched": {
    hierarchies: [ASSEMBLY, LOCATION],
    steps: [open("E"), { treeBy: "loc", expandedKeys: ["X"] }],
  },
  // (The server answers the assembly only; the screen shows the location — Decision 12-1.)
  "substituted hierarchy": {
    method: "GET",
    format: {
      kind: "suffix",
      childParentParams: { parent: "parentOf" },
      childTopParam: { name: "level", value: "top" },
    },
    mapping: { treeCountPath: "treeCount" },
    hierarchies: [LOCATION, ASSEMBLY],
  },
  // (A number key: the parent value goes as the text "5" — Decision 12-2.)
  "number keys, no declared key": {
    schema: NUMBER_SCHEMA,
    rows: NUMBER_ROWS,
    noKey: true,
    steps: [open("5")],
  },
  "number keys": {
    schema: NUMBER_SCHEMA,
    rows: NUMBER_ROWS,
    steps: [open("5")],
  },
};

type Recorded = Record<string, { requests: Seen[]; failure?: string }>;
const page = (body: Record<string, unknown>) => ({
  method: "POST",
  url: "/parts",
  body: { ...body, page: { limit: 50 }, total: true },
});
/** Decision 12's closed list: what a hierarchy's requests are now, written by hand. */
const CHANGED: Recorded = {
  // 12-1 — the assembly is walked by its own `kids` (E → M1 · M2, M1 → P1), not the screen's `lkids`.
  "substituted hierarchy": {
    requests: [
      { method: "GET", url: "/parts?_page=1&_limit=50" },
      { method: "GET", url: "/parts?level=top&_page=1&_limit=50" },
      { method: "GET", url: "/parts?parentOf=E&_page=1&_limit=50" },
      { method: "GET", url: "/parts?parentOf=M1&_page=1&_limit=50" },
    ],
  },
  // 12-2 — the key the hierarchy declares is a number: so is the parent asked for.
  "number keys, no declared key": {
    requests: [
      { method: "POST", url: "/parts" },
      page({ childrenOf: { field: "parent", parent: null } }),
      page({ childrenOf: { field: "parent", parent: 5 } }),
    ],
  },
};

describe("ADR-351 G2 — a hierarchy's requests", () => {
  const before = JSON.parse(
    readFileSync(join(__dirname, "fixtures/adr351-requests.json"), "utf8"),
  ) as Recorded;
  it.each(Object.keys(SCENARIOS))(
    "%s",
    async (name) => {
      const now = await requests(SCENARIOS[name]!);
      expect(now).toEqual(CHANGED[name] ?? before[name]);
      if (CHANGED[name]) expect(now).not.toEqual(before[name]);
    },
    120_000,
  );
});

const first = [
  { id: "11", name: "Seoul", more: true },
  { id: "36", name: "Sejong", more: false },
];

// (A Cascader's levels, one request each — `{{ parentKey }}`, rows with no parent column.)
describe("ADR-351 G2 — a Cascader's level requests", () => {
  it("are the recorded ones", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const seen: Seen[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(String(input));
      seen.push({
        method: "GET",
        url: url.pathname + decodeURIComponent(url.search),
      });
      return Response.json(
        url.searchParams.get("parent") === "11"
          ? [{ id: "11-1", name: "Jongno", more: false }]
          : first,
      );
    });
    const h = await openAdr280Preview(["Cascader"]);
    act(() => {
      h.session.receive({
        type: "CATALOG_DATA",
        version: 1,
        variables: [],
        collections: [
          {
            id: "regions",
            name: "Regions",
            schema: [
              { id: "f-id", key: "id", type: "string" },
              { id: "f-name", key: "name", type: "string" },
              { id: "f-more", key: "more", type: "boolean" },
              {
                id: "f-up",
                key: "up",
                type: "reference",
                reference: {
                  collectionId: "regions",
                  keyField: "f-id",
                  hierarchy: {
                    name: "Region",
                    kind: "containment",
                    hasChildren: "f-more",
                    parentFromRequest: true,
                  },
                },
              },
            ],
            keyField: "f-id",
            mockData: [],
            runtimeData: first,
            useMockData: false,
          },
        ],
        apiEndpoints: [
          {
            id: "regions",
            name: "regions",
            method: "GET",
            baseUrl: "https://api.example.test",
            path: "/regions",
            headers: [],
            queryParams: [
              {
                key: "parent",
                value: "{{ parentKey }}",
                type: "string",
                required: false,
              },
            ],
            bodyType: "none",
            querySerialization: { kind: "none", childTemplateField: "up" },
            responseMapping: { dataPath: "", keysUnique: true },
            targetCollection: "Regions",
            targetCollectionId: "regions",
            executionMode: "client",
          },
        ],
      } as never);
    });
    const id = h.ids[0] as NodeId;
    h.workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id }],
        catalogBindingRef({
          source: "dataTable",
          collectionId: "regions",
          name: "Regions",
          fieldMap: { value: "f-id", label: "f-name", parentId: "f-up" },
        } as never)!,
      ),
    );
    h.flush();
    await settle();
    const record = () =>
      [...h.session.root!.domInputs.values()].find(
        (item) => item.ruleId === "Cascader",
      )!;
    const before = seen.length;
    const levels = h.session.cascaderLevels(record().id)!;
    expect([...levels.branchKeys]).toEqual(["11"]);
    act(() => levels.load("11"));
    await settle();
    expect(seen.slice(before)).toEqual([
      { method: "GET", url: "/regions?parent=11" },
    ]);
    // (The level's rows took the parent asked for: the server sent none.)
    expect(
      (h.session.collectionItems("regions") as Record<string, unknown>[]).map(
        ({ id, up }) => [id, up],
      ),
    ).toEqual([
      ["11", undefined],
      ["36", undefined],
      ["11-1", "11"],
    ]);
    h.view.unmount();
  }, 120_000);
});
