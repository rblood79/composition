import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-343 Decision 8 — in a real Preview session an API collection whose first answer has not come
 * is not an empty table: Store A (90 of 100) reads its caution from Policies (P · 80), which an
 * endpoint fills. Before the Builder sends Policies' rows the grade waits (empty, not 「unknown」 ·
 * not 「normal」); once they come it is the caution. Expected texts by hand.
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });
const policies = (rows?: unknown[]) => ({
  id: "policies",
  name: "Policies",
  schema: [
    { id: "f-pid", key: "id", type: "string" },
    { id: "f-pwarn", key: "warn", type: "number" },
    {
      id: "f-pstore",
      key: "store",
      type: "reference",
      reference: { collectionId: "store", keyField: "f-sid" },
    },
  ],
  mockData: [],
  ...(rows ? { runtimeData: rows } : {}),
  useMockData: false,
});
const STORE = {
  id: "store",
  name: "Store",
  schema: [
    { id: "f-sid", key: "id", type: "string" },
    {
      id: "f-spolicy",
      key: "policy",
      type: "reference",
      reference: { collectionId: "policies", keyField: "f-pid" },
    },
    {
      id: "f-sqty",
      key: "qty",
      type: "number",
      limit: { max: 100, warn: { at: ["f-spolicy", "f-pwarn"] } },
    },
    {
      id: "f-slevel",
      key: "level",
      type: "string",
      limitPart: { of: "f-sqty", part: "level" },
      options: ["normal", "warn", "action", "unknown", "over"].map((value) => ({
        value,
        label: `L-${value}`,
      })),
    },
    {
      id: "f-sn",
      key: "policies",
      type: "number",
      rollup: {
        from: { collectionId: "policies", field: "f-pstore" },
        fn: "count",
      },
    },
  ],
  mockData: [
    { id: "A", policy: "P", qty: 90 },
    { id: "B", policy: "P", qty: 130 },
  ],
  useMockData: true,
};
const ENDPOINT = {
  id: "policies",
  name: "listPolicies",
  baseUrl: "https://api.example.test",
  method: "GET",
  path: "/policies",
  targetCollection: "Policies",
  responseMapping: { dataPath: "items" },
};

describe("ADR-343 Decision 8 — a limit step from an API collection not answered yet", () => {
  it("the grade waits until the rows come, then reads the caution", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    // (A rollup over Policies makes the session load it too: its answer is held until released.)
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      await held;
      return new Response(
        JSON.stringify({ items: [{ id: "P", warn: 80, store: "A" }] }),
        { headers: { "content-type": "application/json" } },
      );
    });
    const h = await openAdr280Preview(["GridList"]);
    const [list] = h.ids as [NodeId];
    const send = (rows?: unknown[]) =>
      act(() => {
        h.session.receive({
          type: "CATALOG_DATA",
          version: 1,
          collections: [STORE, policies(rows)],
          variables: [],
          apiEndpoints: [ENDPOINT],
        } as never);
      });
    send();
    h.workspace.execute(
      catalogBindingCommand([{ kind: "node", id: list }], {
        ...catalogBindingRef({
          source: "dataTable",
          collectionId: "store",
          name: "Store",
        })!,
        fieldMap: { value: "data:field:f-sid" },
      }),
    );
    h.flush();
    const graph = h.workspace.runtime.graph;
    const item = (graph.getEntry(list) as NodeEntry).descendantOverrides
      .find((o) => o.kind === "fillSlot")!
      .childIds.find(
        (id) => (graph.getEntry(id) as NodeEntry).repeat === true,
      )! as NodeId;
    const text = "project:node:grade-text" as NodeId;
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: item },
        entries: [
          {
            kind: "node",
            id: text,
            definitionId: catalogPaletteDefinitionId(graph.library, "Text"),
            children: [],
            props: {
              children: {
                kind: "set",
                value: "{#f-sid}=[{#f-slevel}] n=[{#f-sn}]",
              },
            },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [text],
        newId: h.workspace.newId,
      }),
    );
    h.flush();
    await settle();
    const grades = () =>
      [
        ...h.view.container.querySelectorAll(`[data-catalog-id*="${text}"]`),
      ].map((row) => (row.textContent ?? "").trim());
    // (A waits — not 「unknown」, not 「normal」; B is over the ceiling whatever the caution is. The
    //  count of the policies pointing at a store waits too — not 0.)
    expect(grades()).toEqual(["A=[] n=[]", "B=[L-over] n=[]"]);
    release();
    send([{ id: "P", warn: 80, store: "A" }]);
    await settle();
    expect(grades()).toEqual(["A=[L-warn] n=[1]", "B=[L-over] n=[0]"]);
  });
});
