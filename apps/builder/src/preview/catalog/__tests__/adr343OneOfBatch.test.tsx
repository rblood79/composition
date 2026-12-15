import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  NodeId,
  NodeEntry,
  ViewConditionGroup,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

/**
 * ADR-343 Phase 2 후속 — a list inside a repeated row of an API collection: the views of the rows
 * differ only in the item's value, so one request asks `engine oneOf [e1 e2 e3]` (split by the
 * endpoint's `oneOfLimit`) and each row's list gets its own parts. Every part must come first —
 * one that fails leaves every list empty (never a part's rows beside another's gap); a format that
 * cannot carry the list asks each row as before; one row is one request with the condition in it.
 * Expected rows · requests are written by hand (a json-server-like `fetch` stub: `engine=` repeated
 * means any of them).
 */
afterEach(() => {
  vi.restoreAllMocks();
});
const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

type Part = { id: string; engine: string; kind: string };
const PARTS: Part[] = [
  { id: "p1", engine: "e1", kind: "a" },
  { id: "p2", engine: "e1", kind: "b" },
  { id: "p3", engine: "e2", kind: "a" },
  { id: "p4", engine: "e3", kind: "a" },
];
const ENGINES = ["e1", "e2", "e3"];

/** A json-server-like stub: `engine=<k>` repeated = any of them; `kind=` filters. */
interface ResponseOptions {
  fail?: (url: string) => boolean;
  cap?: number;
  missingBatchTotal?: boolean;
}

function serve(options: ResponseOptions) {
  const urls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL(String(input));
    const text = `${url.pathname}${url.search}`;
    urls.push(text);
    if (options.fail?.(text)) {
      // Another batch part may finish and signal an incomplete answer first.
      await new Promise((resolve) => setTimeout(resolve, 5));
      return new Response("refused", { status: 500 });
    }
    let list = PARTS;
    const engines = url.searchParams.getAll("engine");
    if (engines.length) list = list.filter((p) => engines.includes(p.engine));
    const kinds = url.searchParams.getAll("kind");
    if (kinds.length) list = list.filter((p) => kinds.includes(p.kind));
    // (`cap`: a server that cuts every answer at its default size — its total says how many there are.)
    const shown = options.cap ? list.slice(0, options.cap) : list;
    const total =
      options.missingBatchTotal && engines.length > 1 ? undefined : list.length;
    return new Response(JSON.stringify({ items: shown, total }), {
      headers: { "content-type": "application/json" },
    });
  });
  return urls;
}

const rowEquals = (extra: ViewConditionGroup["items"] = []) => ({
  where: {
    id: "where",
    op: "and" as const,
    items: [
      {
        id: "c1",
        fields: [["data:field:f-pengine"]],
        op: "equals" as const,
        value: "!row.f-eid",
      },
      ...extra,
    ],
  },
});

async function open(
  options: ResponseOptions & {
    reference?: boolean;
    innerType?: "GridList" | "Table";
    engines?: string[];
    format?: Record<string, unknown>;
    /** The endpoint's `responseMapping` (default: rows + `total`). */
    mapping?: Record<string, unknown>;
    extra?: ViewConditionGroup["items"];
    /** A second inner list with its own extra condition (another shape). */
    second?: ViewConditionGroup["items"];
  } = {},
) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const urls = serve(options);
  const h = await openAdr280Preview(["GridList"]);
  const [outer] = h.ids as [NodeId];
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "engines",
          name: "Engines",
          schema: [
            { id: "f-eid", key: "id", type: "string" },
            { id: "f-ename", key: "name", type: "string" },
          ],
          mockData: (options.engines ?? ENGINES).map((id) => ({
            id,
            name: `N-${id}`,
          })),
          useMockData: true,
        },
        {
          id: "parts",
          name: "Parts",
          schema: [
            { id: "f-pid", key: "id", type: "string" },
            {
              id: "f-pengine",
              key: "engine",
              ...(options.reference
                ? {
                    type: "reference",
                    reference: { collectionId: "engines", keyField: "f-eid" },
                  }
                : { type: "string" }),
            },
            { id: "f-pkind", key: "kind", type: "string" },
          ],
          mockData: [],
          runtimeData: [],
          useMockData: false,
        },
      ],
      variables: [],
      apiEndpoints: [
        {
          id: "list",
          name: "listParts",
          baseUrl: "https://api.example.test",
          method: "GET",
          path: "/parts",
          targetCollection: "Parts",
          querySerialization: options.format ?? { kind: "suffix" },
          responseMapping: options.mapping ?? {
            dataPath: "items",
            totalPath: "total",
          },
        },
      ],
    } as never);
  });
  h.workspace.execute(
    catalogBindingCommand([{ kind: "node", id: outer }], {
      ...catalogBindingRef({
        source: "dataTable",
        collectionId: "engines",
        name: "Engines",
      })!,
      fieldMap: { label: "data:field:f-ename", value: "data:field:f-eid" },
    }),
  );
  h.flush();
  const graph = h.workspace.runtime.graph;
  const item = (graph.getEntry(outer) as NodeEntry).descendantOverrides
    .find((o) => o.kind === "fillSlot")!
    .childIds.find(
      (id) => (graph.getEntry(id) as NodeEntry).repeat === true,
    )! as NodeId;
  const inner = "project:node:inner-parts" as NodeId;
  const library = graph.library;
  h.workspace.execute(
    insertNodes({
      parent: { kind: "node", id: item },
      entries: [
        {
          kind: "node",
          id: inner,
          definitionId: catalogPaletteDefinitionId(
            library,
            options.innerType ?? "GridList",
          ),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
          binding: {
            collectionId: "data:collection:parts",
            fieldMap: { label: "data:field:f-pid", value: "data:field:f-pid" },
            view: rowEquals(options.extra),
          },
        } as unknown as NodeEntry,
      ],
      rootIds: [inner],
      newId: h.workspace.newId,
    }),
  );
  if (options.second) {
    h.workspace.execute(
      insertNodes({
        parent: { kind: "node", id: item },
        entries: [
          {
            kind: "node",
            id: "project:node:inner-second" as NodeId,
            definitionId: catalogPaletteDefinitionId(library, "GridList"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
            binding: {
              collectionId: "data:collection:parts",
              fieldMap: {
                label: "data:field:f-pid",
                value: "data:field:f-pid",
              },
              view: rowEquals(options.second),
            },
          } as unknown as NodeEntry,
        ],
        rootIds: ["project:node:inner-second" as NodeId],
        newId: h.workspace.newId,
      }),
    );
  }
  h.flush();
  await settle();
  /** The inner lists' part ids, one list per outer row. */
  const lists = (node = "inner-parts") =>
    [
      ...h.view.container.querySelectorAll(
        `[data-catalog-id*="project:node:${node}"][role="grid"], [data-catalog-id*="project:node:${node}"][role="listbox"]`,
      ),
    ].map((list) =>
      [...list.querySelectorAll('[role="row"], [role="option"]')]
        .map((r) => (r.textContent ?? "").trim())
        .filter(
          (text) =>
            !text.startsWith("No results") &&
            !text.startsWith("Couldn't load the data"),
        ),
    );
  return { ...h, urls, lists };
}

const KIND_A: ViewConditionGroup["items"] = [
  {
    id: "c2",
    fields: [["data:field:f-pkind"]],
    op: "equals",
    value: "a",
  },
];

describe("ADR-343 Phase 2 follow-up — one request for the repeated rows", () => {
  it("keeps reference keys distinct even when a text comparison folds their case", async () => {
    const h = await open({ reference: true, engines: ["e1", "E1"] });
    expect(h.urls).toEqual(["/parts?engine=e1&engine=E1"]);
    expect(h.lists()).toEqual([["p1", "p2"], []]);
    h.view.unmount();
  });

  it("a failed batch marks each related table body as failed", async () => {
    const h = await open({ innerType: "Table", fail: () => true });
    expect(h.urls).toEqual(["/parts?engine=e1&engine=e2&engine=e3"]);
    expect(h.view.container.querySelectorAll('[role="alert"]')).toHaveLength(3);
    h.view.unmount();
  });

  it('a failed single-row view says so, not "No results"', async () => {
    const h = await open({ engines: ["e1"], fail: () => true });
    expect(h.urls).toEqual(["/parts?engine=e1"]);
    expect(h.view.container.textContent).not.toContain("No results");
    const alerts = h.view.container.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.textContent).toBe("Couldn't load the data");
    h.view.unmount();
  });

  it("a short batch part cannot publish a per-row retry before a sibling fails", async () => {
    const h = await open({
      cap: 2,
      format: { kind: "suffix", oneOfLimit: 2 },
      fail: (url) => url.includes("engine=e3"),
    });
    expect(h.lists().flat()).toEqual([]);
    expect(h.urls).toHaveLength(2);
    h.view.unmount();
  });

  it("a failed per-row retry leaves even the successful lists empty", async () => {
    const h = await open({ cap: 2, fail: (url) => url === "/parts?engine=e3" });
    expect(h.urls).toHaveLength(4);
    expect(h.lists().flat()).toEqual([]);
    expect(h.view.container.querySelectorAll('[role="alert"]')).toHaveLength(3);
    h.view.unmount();
  });

  it("the declared total is absent from a cut answer — fetch each row before publishing", async () => {
    const h = await open({ cap: 2, missingBatchTotal: true });
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    expect(h.urls).toHaveLength(4);
    h.view.unmount();
  });

  it("three rows → one request `engine oneOf [e1 e2 e3]`, each list gets its own parts", async () => {
    const h = await open();
    expect(h.urls).toEqual(["/parts?engine=e1&engine=e2&engine=e3"]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("`oneOfLimit` 2 → two requests [e1 e2] · [e3]", async () => {
    const h = await open({ format: { kind: "suffix", oneOfLimit: 2 } });
    expect([...h.urls].sort()).toEqual([
      "/parts?engine=e1&engine=e2",
      "/parts?engine=e3",
    ]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("`listStyle: comma` → one parameter holding the list", async () => {
    const h = await open({ format: { kind: "suffix", listStyle: "comma" } });
    expect(h.urls).toEqual(["/parts?engine=e1%2Ce2%2Ce3"]);
    h.view.unmount();
  });

  it("a part that fails: every list stays empty — no list shows the rows of the part that came", async () => {
    const h = await open({
      format: { kind: "suffix", oneOfLimit: 2 },
      fail: (url) => url.includes("engine=e3"),
    });
    expect(h.urls.length).toBe(2);
    expect(h.lists().flat()).toEqual([]);
    expect(h.view.container.textContent).not.toContain("No results");
    const alerts = h.view.container.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(3);
    expect(alerts[0]?.textContent).toBe("Couldn't load the data");
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining("묶음 조회를 읽지 못했다"),
      expect.anything(),
    );
    h.view.unmount();
  });

  it("a format that cannot carry a list (no `oneOf` suffix) asks each row as before", async () => {
    const h = await open({
      format: { kind: "suffix", suffixes: { equals: "" } },
    });
    expect([...h.urls].sort()).toEqual([
      "/parts?engine=e1",
      "/parts?engine=e2",
      "/parts?engine=e3",
    ]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("a format that carries the other conditions but not the list is not asked as one request for the rest of them", async () => {
    const h = await open({
      format: { kind: "suffix", suffixes: { equals: "" } },
      extra: KIND_A,
    });
    expect([...h.urls].sort()).toEqual([
      "/parts?engine=e1&kind=a",
      "/parts?engine=e2&kind=a",
      "/parts?engine=e3&kind=a",
    ]);
    expect(h.lists()).toEqual([["p1"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("an endpoint that names neither a next page nor a total (its answer may be cut) asks each row alone", async () => {
    const h = await open({ mapping: { dataPath: "items" }, cap: 2 });
    expect([...h.urls].sort()).toEqual([
      "/parts?engine=e1",
      "/parts?engine=e2",
      "/parts?engine=e3",
    ]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("an answer with fewer rows than its total (no next page) goes back to a request each — not every list failing", async () => {
    const h = await open({ cap: 2 });
    expect(h.urls[0]).toBe("/parts?engine=e1&engine=e2&engine=e3");
    expect([...h.urls.slice(1)].sort()).toEqual([
      "/parts?engine=e1",
      "/parts?engine=e2",
      "/parts?engine=e3",
    ]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("one row → one request with the condition in it", async () => {
    const h = await open({ engines: ["e1"] });
    expect(h.urls).toEqual(["/parts?engine=e1"]);
    expect(h.lists()).toEqual([["p1", "p2"]]);
    h.view.unmount();
  });

  it("views that differ in another condition are asked apart — one request each, not merged", async () => {
    const h = await open({ second: KIND_A });
    expect([...h.urls].sort()).toEqual([
      "/parts?engine=e1&engine=e2&engine=e3",
      "/parts?engine=e1&engine=e2&engine=e3&kind=a",
    ]);
    expect(h.lists()).toEqual([["p1", "p2"], ["p3"], ["p4"]]);
    expect(h.lists("inner-second")).toEqual([["p1"], ["p3"], ["p4"]]);
    h.view.unmount();
  });

  it("a row whose item has no part gets an empty list, not another row's", async () => {
    const h = await open({ engines: ["e1", "e9", "e2"] });
    expect(h.urls).toEqual(["/parts?engine=e1&engine=e9&engine=e2"]);
    expect(h.lists()).toEqual([["p1", "p2"], [], ["p3"]]);
    h.view.unmount();
  });
});

describe("ADR-347 Decision 2 — a served related list whose item key two rows hold", () => {
  it("one request for the rows: neither e1 row gets e1's parts (was p1 p2 each); e2's list stands", async () => {
    const h = await open({ reference: true, engines: ["e1", "e1", "e2"] });
    expect(h.lists()).toEqual([[], [], ["p3"]]);
    h.view.unmount();
  });

  it("a request each (a format that cannot carry the list): the same", async () => {
    const h = await open({
      reference: true,
      engines: ["e1", "e1", "e2"],
      format: { kind: "suffix", suffixes: { equals: "" } },
    });
    expect(h.lists()).toEqual([[], [], ["p3"]]);
    h.view.unmount();
  });
});
