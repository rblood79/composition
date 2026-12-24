import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerBody,
  answerSuffix,
} from "../../../../scripts/mock-query-server.mjs";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import {
  readEndpointWhole,
  type EndpointWholeRead,
} from "../../../../../../packages/shared/src/collections/readEndpointWhole";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { builderEndpointResolver } from "../../../builder/panels/datatable/utils/endpointWholeRead";
import { openAdr280Preview } from "./support/adr280Harness";
import { withHierarchies } from "./support/hierarchy";

/**
 * ADR-351 G5 — a hierarchy read whole: the Preview session (a Table whose tree runs here) and the
 * Builder's 「Read all」 (no screen) ask one server the same requests in the same order, and agree on
 * whether the rows are every row and why not. 「Every row」 is checked against the server's own rows.
 */
afterEach(() => vi.restoreAllMocks());
const settle = () =>
  act(async () => {
    for (let i = 0; i < 40; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
type Row = Record<string, unknown>;
const ROWS: Row[] = [
  { id: "E", parent: null, kids: true },
  { id: "X", parent: null, kids: false },
  { id: "M1", parent: "E", kids: true },
  { id: "M2", parent: "E", kids: false },
  { id: "P1", parent: "M1", kids: false },
];
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-kids", key: "kids", type: "boolean" },
];
interface Case {
  format: Record<string, unknown>;
  mapping?: Record<string, unknown>;
  method?: string;
  queryParams?: { key: string; value: string }[];
  rows?: Row[];
  flag?: boolean;
  /** The table says the server never sends a row's parent. */
  fromRequest?: boolean;
  /** What the server says besides its rows. */
  says?: (rows: readonly Row[], pool: readonly Row[]) => Row;
  whole: boolean;
  reason?: string;
}
const counted = (rows: readonly Row[]) => ({ treeCount: rows.length });

function stubServer({ rows = ROWS, says = counted }: Case) {
  const requests: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(String(input));
    requests.push(
      `${String(init?.method ?? "GET").toUpperCase()} ${url.pathname}${decodeURIComponent(url.search)}${init?.body ? ` ${String(init.body)}` : ""}`,
    );
    if (init?.body) {
      const answer = answerBody(rows, JSON.parse(String(init.body)));
      return Response.json({
        items: answer.items,
        ...says(rows, answer.items as Row[]),
      });
    }
    const params = url.searchParams;
    const named = params.get("parentOf") ?? params.get("parent");
    const pool =
      params.get("levels") === "all"
        ? rows
        : rows.filter((row) =>
            named ? String(row.parent) === named : row.parent === null,
          );
    const rest = new URLSearchParams(
      [...params].filter(
        ([key]) => !["level", "levels", "parentOf", "parent"].includes(key),
      ),
    );
    return Response.json({
      items: answerSuffix(pool, rest).items,
      ...says(rows, pool),
    });
  });
  return requests;
}
const endpointOf = (item: Case) => ({
  id: "list",
  name: "listParts",
  baseUrl: "https://api.example.test",
  method: item.method ?? "POST",
  path: "/parts",
  queryParams: item.queryParams ?? [],
  targetCollection: "Parts",
  targetCollectionId: "parts",
  querySerialization: { pageSize: 50, ...item.format },
  responseMapping: {
    dataPath: "items",
    totalPath: "total",
    treeCountPath: "treeCount",
    cursorPath: "cursor",
    keysUnique: true,
    ...item.mapping,
  },
});
const dataOf = (item: Case) =>
  withHierarchies(
    {
      collections: [
        {
          id: "parts",
          name: "Parts",
          keyField: "f-id",
          schema: SCHEMA,
          mockData: [],
          useMockData: false,
        },
      ],
    },
    [
      {
        parentId: "f-parent",
        ...(item.flag ? { hasChildren: "f-kids" } : {}),
        ...(item.fromRequest ? { parentFromRequest: true } : {}),
      },
    ],
  );

async function previewRead(item: Case) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview(["Table"]);
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      variables: [],
      ...dataOf(item),
      apiEndpoints: [endpointOf(item)],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: h.ids[0] as NodeId }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "parts",
        name: "Parts",
        fieldMap: { value: "f-id", parentId: "f-parent" },
      } as never)!,
    ),
  );
  h.flush();
  await settle();
  // (An endpoint that declares no pages is asked by a reload, not when it first shows.)
  if (item.mapping && "cursorPath" in item.mapping) {
    await act(() => h.session.reload("parts"));
    await settle();
  }
  const failure = h.session.viewFailures.get("parts");
  // (Shown rows that nothing proved to be all: a reader of the whole takes them as a part.)
  const unproven = (
    h.session as unknown as { unprovenTrees: Set<string> }
  ).unprovenTrees.has("parts");
  h.view.unmount();
  return { failure, whole: failure === undefined && !unproven };
}
async function builderRead(item: Case): Promise<EndpointWholeRead> {
  return readEndpointWhole({
    endpoint: endpointOf(item) as never,
    signal: new AbortController().signal,
    resolve: (cursor, parentKey) =>
      builderEndpointResolver(new Map(), cursor, parentKey),
    rowsOf: async (items) => (Array.isArray(items) ? items : []) as never,
    table: dataOf(item).collections[0] as never,
  });
}

const BODY = { kind: "body", childRows: true };
const CASES: Record<string, Case> = {
  "body, level by level, the count matches": { format: BODY, whole: true },
  "suffix parameters": {
    method: "GET",
    format: {
      kind: "suffix",
      childParentParams: { parent: "parentOf" },
      childTopParam: { name: "level", value: "top" },
    },
    whole: true,
  },
  "an address with the parent in it": {
    method: "GET",
    queryParams: [{ key: "parent", value: "{{ parentKey }}" }],
    format: { kind: "suffix", childTemplateField: "parent" },
    whole: true,
  },
  "an address with the parent in it, no other format (what 「New hierarchy」 writes)":
    {
      method: "GET",
      queryParams: [{ key: "parent", value: "{{ parentKey }}" }],
      format: { kind: "none", childTemplateField: "parent" },
      whole: true,
    },
  "every level at once, counted": {
    format: { ...BODY, wholeTree: true },
    whole: true,
  },
  "every level at once by a parameter": {
    method: "GET",
    format: {
      kind: "suffix",
      childParentParams: { parent: "parentOf" },
      wholeTreeParam: "levels",
      wholeTreeValue: "all",
    },
    whole: true,
  },
  "every level at once, nothing says it ended (F17)": {
    format: { ...BODY, wholeTree: true },
    mapping: {
      totalPath: undefined,
      treeCountPath: undefined,
      cursorPath: undefined,
    },
    says: () => ({}),
    whole: false,
    reason: "incomplete",
  },
  // (Counted, yet a tree of none: every row's parent empty is what such a server writes.)
  "every level at once, no row says its parent": {
    format: { ...BODY, wholeTree: true },
    rows: ROWS.map((row) => ({ ...row, parent: null })),
    fromRequest: true,
    whole: false,
    reason: "incomplete",
  },
  "every level at once, a row says its parent": {
    format: { ...BODY, wholeTree: true },
    fromRequest: true,
    whole: true,
  },
  "fewer rows than the server counts": {
    format: BODY,
    says: () => ({ treeCount: 9 }),
    whole: false,
    reason: "treeMismatch",
  },
  "a loop no top row reaches": {
    format: BODY,
    rows: [
      ...ROWS,
      { id: "A", parent: "B", kids: true },
      { id: "B", parent: "A", kids: true },
    ],
    whole: false,
    reason: "treeMismatch",
  },
  "no count of the whole": {
    format: BODY,
    mapping: { treeCountPath: undefined },
    whole: false,
    reason: "treeUncounted",
  },
  "an address that does not say which hierarchy": {
    method: "GET",
    queryParams: [{ key: "parent", value: "{{ parentKey }}" }],
    format: { kind: "suffix" },
    whole: false,
    reason: "treeTemplateUndeclared",
  },
};

describe("ADR-351 G5 — one walk of a hierarchy", () => {
  it.each(Object.entries(CASES))(
    "%s",
    async (_name, item) => {
      const preview = stubServer(item);
      const shown = await previewRead(item);
      vi.restoreAllMocks();
      const builder = stubServer(item);
      const read = await builderRead(item);
      // (The Preview's own first load comes before its walk.)
      expect(preview.slice(preview.length - builder.length)).toEqual(builder);
      expect(shown.whole).toBe(item.whole);
      expect(read.complete).toBe(item.whole);
      if (read.complete)
        expect(read.rows.map((row) => row.id).sort()).toEqual(
          (item.rows ?? ROWS).map((row) => row.id).sort(),
        );
      else {
        expect(read.reason).toBe(item.reason);
        if (shown.failure) expect(shown.failure).toBe(item.reason);
      }
    },
    120_000,
  );
  it("a row that says it has no children is not asked — by the hierarchy's own flag", async () => {
    const requests = stubServer({ ...CASES["suffix parameters"]!, flag: true });
    const read = await builderRead({
      ...CASES["suffix parameters"]!,
      flag: true,
    });
    expect(read.complete).toBe(true);
    expect(requests).toHaveLength(3);
  });
});
