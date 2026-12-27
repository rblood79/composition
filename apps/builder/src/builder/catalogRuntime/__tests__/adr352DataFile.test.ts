import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChartRow } from "@composition/rendering";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  createComponent,
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import {
  CHART_FILE_LIMITS,
  checkChartFileRows,
} from "../../../../../../packages/shared/src/components/chart/source/fileRows";
import {
  primeChartFile,
  readChartFile,
  peekChartFile,
  releaseCanvasChartFiles,
  retainChartFile,
  retryChartFile,
  subscribeChartFiles,
} from "../../../../../../packages/shared/src/components/chart/source/fileStore";
import { readPropSource } from "../../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { setAssetUrlResolver } from "../../../../../../packages/shared/src/utils/assetRef";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogBindingRef } from "../dataBinding";
import { chartFileDrawing } from "../chartFileDrawing";
import { catalogPropertiesPatchCommand } from "../editContract";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import {
  firstChartFileColumns,
  publicChartFileRows,
  readChartFileInput,
} from "../../panels/properties/ChartDataFileControl";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-352 Phase 4 (G4c) — a Chart's data file in the document: the reference alone, connected · taken off · undone in
 * one step, never beside a connection or sample rows of the Chart's own; and what may be a data file.
 */
const BODY = "project:node:home-body" as NodeId;
const CHART = "project:node:chart" as NodeId;
const REF = `asset:sha256-${"a".repeat(64)}`;
const OTHER = `asset:sha256-${"b".repeat(64)}`;
const ROWS: ChartRow[] = Array.from({ length: 50 }, (_, i) => ({
  id: `s${i}`,
  at: new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString(),
  egt: 600 + i,
}));

async function open(chartType = "line") {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:file" as EntryId<"project">,
      name: "File",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `adr352-file-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    setDataEntries({
      puts: [
        {
          kind: "collection",
          id: "data:collection:flights",
          name: "Flights",
          schema: [
            { id: "f-day", key: "day", type: "date" },
            { id: "f-hours", key: "hours", type: "number" },
          ],
          mockData: [{ day: "2026-01-01", hours: 1 }],
          useMockData: true,
        },
      ],
    } as never),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: CHART,
          definitionId: catalogPaletteDefinitionId(library, "Chart"),
          children: [],
          props: {
            chartType: { kind: "set", value: chartType },
            data: { kind: "set", value: [{ category: "A", value: 1 }] },
          },
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [CHART],
      newId: workspace.newId,
    }),
  );
  const own = () => graph.getEntry(CHART) as NodeEntry;
  const value = (key: string) =>
    (own().props[key] as { value?: unknown } | undefined)?.value;
  const patch = (props: Record<string, unknown>) =>
    workspace.execute(
      catalogPropertiesPatchCommand(
        graph,
        [{ kind: "node", id: CHART }],
        props,
        value,
        new Set(["dataBinding"]),
        workspace.newId,
      )!,
    );
  return { workspace, graph, own, value, patch };
}
const flights = catalogBindingRef({
  source: "dataTable",
  collectionId: "flights",
  name: "Flights",
} as never)!;
const code = (run: () => unknown) => {
  try {
    run();
    return "ran";
  } catch (error) {
    return (error as { code?: string }).code;
  }
};

beforeEach(() => {
  readChartFile(REF);
  primeChartFile(REF, { rows: ROWS, columns: ["id", "at", "egt"] });
});

describe("connecting a data file", () => {
  it("one step: the reference in, the sample rows out, the roles at the file's columns — undone together", async () => {
    const { workspace, graph, own, value, patch } = await open();
    const before = JSON.stringify(own());
    const revision = graph.revision;
    patch({ dataAsset: REF });
    expect(graph.revision).toBe(revision + 1);
    expect(value("dataAsset")).toBe(REF);
    expect(own().props.data).toBeUndefined();
    expect([
      value("dimension"),
      value("metric"),
      value("dimensionScale"),
    ]).toEqual(["at", "egt", "time"]);
    expect(JSON.stringify(own())).not.toContain("s49");
    workspace.runtime.undo();
    expect(JSON.stringify(own())).toBe(before);
    workspace.runtime.redo();
    expect(value("dataAsset")).toBe(REF);
  });

  it("takes the place of a connection, and a connection takes its place", async () => {
    const { workspace, own, value, patch } = await open();
    workspace.execute(
      catalogBindingCommand([{ kind: "node", id: CHART }], flights),
    );
    expect(own().binding).toBeDefined();
    patch({ dataAsset: REF });
    expect(own().binding).toBeUndefined();
    expect(value("dimension")).toBe("at");
    workspace.execute(
      catalogBindingCommand([{ kind: "node", id: CHART }], flights),
    );
    expect(own().binding).toBeDefined();
    expect(value("dataAsset")).toBeUndefined();
    expect(value("dimension")).toBe("#f-day");
  });

  it("taken off, the origin's sample draws again with roles that read it", async () => {
    const { value, patch } = await open();
    patch({ dataAsset: REF });
    patch({ dataAsset: undefined });
    expect(value("dataAsset")).toBeUndefined();
    expect(["at", "egt"]).not.toContain(value("dimension"));
    expect(value("metric")).not.toBe("egt");
  });

  it("an edit's stored size does not follow the file's row count", async () => {
    const { own, patch } = await open();
    primeChartFile(OTHER, {
      rows: Array.from({ length: 100_000 }, (_, i) => ({
        ...ROWS[i % 50],
        id: `x${i}`,
      })),
      columns: ["id", "at", "egt"],
    });
    patch({ dataAsset: REF });
    const small = JSON.stringify(own()).length;
    patch({ dataAsset: OTHER });
    expect(JSON.stringify(own()).length).toBe(small);
  });

  it("refuses a source beside it, an address and a data URL", async () => {
    const { workspace, patch } = await open();
    patch({ dataAsset: REF });
    const write = (key: string, value: unknown) =>
      code(() =>
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: CHART }],
            props: { [key]: { kind: "set", value: value as never } },
          }),
        ),
      );
    expect(write("data", [{ category: "A", value: 1 }])).toBe(
      "DATA_SOURCE_CONFLICT",
    );
    for (const bad of [
      "https://example.test/rows.json",
      "data:application/json,[]",
      "asset:sha256-short",
    ])
      expect(write("dataAsset", bad)).toBe("PROP_TYPE_MISMATCH");
    // (A variable's value would be a file nothing keeps.)
    expect(write("dataAsset", { kind: "var", ref: "v" })).not.toBe("ran");
  });
});

describe("what the Canvas draws", () => {
  const props = {
    chartType: "line",
    dataAsset: REF,
    dimension: "at",
    metric: "egt",
    dimensionScale: "time",
    data: [{ category: "SAMPLE", value: 1 }],
  };
  it("the file's rows; why not, when it cannot — never the sample", () => {
    expect(chartFileDrawing(props)).toMatchObject({
      index: { kind: "line", skipped: 0 },
    });
    expect(chartFileDrawing({ ...props, chartType: "bar" })).toHaveProperty(
      "text",
    );
    expect(chartFileDrawing({ ...props, metric: "none" })).toHaveProperty(
      "text",
    );
    expect(
      chartFileDrawing({
        ...props,
        dataAsset: `asset:sha256-${"c".repeat(64)}`,
      }),
    ).toEqual({ text: "Loading data file…" });
  });
});

describe("a copy of a Chart that reads a file", () => {
  const copied = async () => {
    const own = await open();
    own.patch({ dataAsset: REF });
    const copy = (from: NodeId, name: string) =>
      own.workspace.execute(
        createComponent({ id: from, name, newId: own.workspace.newId }),
      ).plan.selectAfter![0]! as NodeId;
    const first = copy(CHART, "Engine chart");
    const drawn = (id: NodeId) =>
      [...own.workspace.root.canvasInputs.values()].find(
        (record) => record.sourceId === id,
      )!.props;
    const read = (id: NodeId) =>
      readPropSource(own.graph, { kind: "node", id }, "dataAsset").value;
    return { ...own, first, copy, drawn, read };
  };
  it("draws the collection once connected to one — and the file again once let go", async () => {
    const { workspace, first, drawn, read } = await copied();
    expect([drawn(first).dataAsset, read(first)]).toEqual([REF, REF]);
    const at = { kind: "node" as const, id: first };
    workspace.execute(catalogBindingCommand([at], flights, workspace.newId));
    expect([drawn(first).dataAsset, read(first)]).toEqual([
      undefined,
      undefined,
    ]);
    workspace.execute(catalogBindingCommand([at], undefined, workspace.newId));
    // (The file again, with roles that read it — not the sample's.)
    expect(drawn(first)).toMatchObject({
      dataAsset: REF,
      dimension: "at",
      metric: "egt",
      dimensionScale: "time",
    });
  });
  it("draws sample rows of its own over the file, and a file of its own over the main's connection", async () => {
    const { workspace, graph, first, copy, drawn, read } = await copied();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: first }],
        props: { data: { kind: "set", value: [{ category: "A", value: 1 }] } },
      }),
    );
    expect(drawn(first).dataAsset).toBeUndefined();
    // (The panel reads the same source as the drawing, however many copies down.)
    // (A copy of the copy reads the nearest layer that names a source.)
    const second = copy(first, "Second");
    expect([drawn(second).dataAsset, read(second)]).toEqual([
      undefined,
      undefined,
    ]);
    workspace.execute(
      catalogPropertiesPatchCommand(
        graph,
        [{ kind: "node", id: second }],
        { dataAsset: OTHER },
        () => undefined,
        new Set(["dataBinding"]),
      )!,
    );
    expect(drawn(second).dataAsset).toBe(OTHER);
  });
  it("let go before its file is read, it goes back to the main's roles", async () => {
    const { workspace, first, drawn } = await copied();
    const at = { kind: "node" as const, id: first };
    workspace.execute(catalogBindingCommand([at], flights, workspace.newId));
    releaseCanvasChartFiles();
    expect(peekChartFile(REF).status).toBe("pending");
    workspace.execute(catalogBindingCommand([at], undefined, workspace.newId));
    expect(drawn(first)).toMatchObject({ dimension: "at", metric: "egt" });
  });
  it("connects every Chart of a selection, though the first reads the file already", async () => {
    const { workspace, graph, first } = await copied();
    const second = workspace.execute(
      createComponent({ id: first, name: "Other", newId: workspace.newId }),
    ).plan.selectAfter![0]! as NodeId;
    const current = (target: { id?: string }) =>
      target.id === first ? REF : undefined;
    expect(
      catalogPropertiesPatchCommand(
        graph,
        [first, second].map((id) => ({ kind: "node" as const, id })),
        { dataAsset: REF },
        () => REF,
        new Set(["dataBinding"]),
        undefined,
        (target) => current(target as { id?: string }),
      ),
    ).toBeTypeOf("function");
  });
});

describe("the Canvas reading a file", () => {
  it("more files than are kept: none being read is let go", async () => {
    // Why (2026-12-27 review): the fifth read dropped the first while it loaded, and no one was told.
    releaseCanvasChartFiles();
    serve();
    const refs = [1, 2, 3, 4, 5].map(
      (n) => `asset:sha256-${`${n}`.repeat(64)}`,
    );
    const drawn = new Map<string, string>();
    const draw = (ref: string) => {
      drawn.set(ref, readChartFile(ref).status);
    };
    const stop = subscribeChartFiles(draw);
    refs.forEach(draw);
    await vi.waitFor(() =>
      expect(refs.map((ref) => drawn.get(ref))).toEqual(
        refs.map(() => "ready"),
      ),
    );
    stop();
    releaseCanvasChartFiles();
  });
  it("a read that failed is tried again when asked", async () => {
    releaseCanvasChartFiles();
    serve();
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    const release = retainChartFile(OTHER);
    await vi.waitFor(() =>
      expect(peekChartFile(OTHER)).toEqual({
        status: "failed",
        reason: "network",
      }),
    );
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(ROWS)));
    retryChartFile(OTHER);
    expect(peekChartFile(OTHER).status).toBe("pending");
    await vi.waitFor(() => expect(peekChartFile(OTHER).status).toBe("ready"));
    release();
  });
  const serve = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(ROWS)]));
    setAssetUrlResolver({
      resolveSync: () => url,
      ensure: async () => {},
      subscribe: () => () => {},
    } as never);
    // (jsdom has no `fetch` of a blob URL.)
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(ROWS)));
  };
  afterEach(() => {
    setAssetUrlResolver(null);
    vi.unstubAllGlobals();
  });
  it("a first draw before the Canvas has subscribed still loads — and tells whoever read it", async () => {
    // Why (2026-12-27 live): after a reload the first draw came before the Canvas asked files to be kept;
    // the read was let go at once and the Charts stayed 「Loading data file…」.
    releaseCanvasChartFiles();
    serve();
    const told: string[] = [];
    expect(readChartFile(OTHER).status).toBe("pending");
    const stop = subscribeChartFiles((ref) => told.push(ref));
    await vi.waitFor(() => expect(told).toEqual([OTHER]));
    expect(readChartFile(OTHER)).toMatchObject({ status: "ready" });
    stop();
    releaseCanvasChartFiles();
    expect(readChartFile(OTHER).status).toBe("pending");
  });
});

describe("what may be a data file", () => {
  const many = (n: number) => Array.from({ length: n }, (_, i) => ({ a: i }));
  const wide = (n: number) => [
    Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, i])),
  ];
  it("at the limits, not past them — nothing is cut", () => {
    const { rows, columns } = CHART_FILE_LIMITS;
    expect(checkChartFileRows(many(rows - 1))).toHaveProperty("rows");
    expect(checkChartFileRows(many(rows))).toHaveProperty("rows");
    expect(checkChartFileRows(many(rows + 1))).toBe("rows");
    expect(checkChartFileRows(wide(columns))).toHaveProperty("columns");
    expect(checkChartFileRows(wide(columns + 1))).toBe("columns");
  });
  it.each([
    [[], "empty"],
    [{}, "shape"],
    [[1], "shape"],
    [[[1]], "shape"],
    [[{}], "shape"],
    [[{ a: { b: 1 } }], "value"],
    [[{ a: [1] }], "value"],
  ])("%j → %s", (value, why) => {
    expect(checkChartFileRows(value)).toBe(why);
  });
  it("too large before it is read; not JSON", async () => {
    let read = 0;
    const file = (size: number, text: string) => ({
      size,
      text: async () => {
        read += 1;
        return text;
      },
    });
    expect(
      await readChartFileInput(file(CHART_FILE_LIMITS.bytes + 1, "[]")),
    ).toBe("bytes");
    expect(read).toBe(0);
    expect(
      await readChartFileInput(file(CHART_FILE_LIMITS.bytes, '[{"a":1}]')),
    ).toHaveProperty("rows");
    expect(await readChartFileInput(file(3, "{a:"))).toBe("json");
  });
  it("keeps the columns chosen only — first the key, the axis and a value", () => {
    const rows = ROWS.map((row) => ({ ...row, pilot: "SECRET-NAME", n1: 9 }));
    const chosen = firstChartFileColumns(rows, "line");
    expect(chosen).toEqual(["id", "at", "egt"]);
    expect(JSON.stringify(publicChartFileRows(rows, chosen))).not.toContain(
      "SECRET",
    );
    expect(firstChartFileColumns([{ x: 1, y: 2, z: 3 }], "scatter")).toEqual([
      "x",
      "y",
    ]);
  });
});
