import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogLibrary,
  CollectionEntry,
  DataCollectionId,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  addCollection,
  insertNodes,
  updateCollection,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { catalogBuilderBoundRows } from "../catalogDataRead";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-343 Phase 5 (G5) — a Meter · ProgressBar whose `value` is one field token reads the value
 * field's limit from the row: `maxValue` · `minValue` · a Meter's grade as `variant`. What the node
 * writes itself is the override. Hand-computed from the table below: ceiling 1000 (a field of the
 * row), warn at 80 %, action at 95 % of 0 ~ 1000 — 500 normal · 800 warn · 960 action · 1000 over.
 */
const BODY = "project:node:home-body" as NodeId;
const PARTS = "data:collection:parts" as DataCollectionId;
const parts = (patch: Partial<CollectionEntry> = {}): CollectionEntry => ({
  kind: "collection",
  id: PARTS,
  name: "parts",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-cap", key: "cap", type: "number" },
    {
      id: "f-hours",
      key: "hours",
      type: "number",
      limit: {
        max: ["f-cap"],
        warn: { at: 80, as: "percent" },
        action: { at: 95, as: "percent" },
      },
    },
    { id: "f-plain", key: "plain", type: "number" },
  ],
  mockData: [
    { id: "p1", cap: 1000, hours: 500, plain: 7 },
    { id: "p2", cap: 1000, hours: 800, plain: 7 },
    { id: "p3", cap: 1000, hours: 960, plain: 7 },
    { id: "p4", cap: 1000, hours: 1000, plain: 7 },
    { id: "p5", cap: null, hours: 500, plain: 7 },
    { id: "p6", cap: 0, hours: 500, plain: 7 },
    { id: "p7", cap: 1000, hours: null, plain: 7 },
    { id: "p8", cap: 2000, hours: 1500, plain: 7 },
  ],
  useMockData: true,
  keyField: "f-id",
  ...patch,
});

let library: CatalogLibrary;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
});

async function site(entry = parts()) {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:shown" as EntryId<"project">,
      name: "p",
    }),
    library,
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `shown-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      // (The Builder's row source — the document's collections, as `CatalogBuilderCore` wires it.)
      root: {
        rows: (binding, kind, ownerId, _path, slices) =>
          catalogBuilderBoundRows(
            workspace.runtime.graph,
            binding,
            kind,
            ownerId,
            slices,
          ),
      },
    },
  );
  workspace.execute(addCollection({ entry }));
  const node = (
    id: string,
    type: string,
    props: Record<string, unknown>,
    extra: Partial<NodeEntry> = {},
  ): NodeEntry =>
    ({
      kind: "node",
      id,
      definitionId: catalogPaletteDefinitionId(library, type),
      children: [],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...extra,
    }) as unknown as NodeEntry;
  const card = (key: string, own: Record<string, unknown> = {}) => {
    const frame = `project:node:card-${key}`;
    const ids = {
      meter: `project:node:meter-${key}`,
      bar: `project:node:bar-${key}`,
      plain: `project:node:plain-${key}`,
    };
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node(
            frame,
            "frame",
            {},
            {
              children: Object.values(ids) as NodeId[],
              binding: { collectionId: PARTS, fieldMap: {}, key },
            },
          ),
          node(ids.meter, "Meter", { value: "{hours}", label: "h", ...own }),
          node(ids.bar, "ProgressBar", { value: "{#f-hours}", label: "h" }),
          node(ids.plain, "Meter", { value: "{plain}", label: "p" }),
        ],
        rootIds: [frame as NodeId],
        newId: workspace.newId,
      }),
    );
    const props = (id: string): Record<string, unknown> => {
      const recordId = workspace.root.recordsOfSource(id as NodeId)[0];
      if (!recordId) return {};
      return (
        (
          workspace.root.canvasInputs.get(recordId) as {
            props?: Record<string, unknown>;
          }
        )?.props ?? {}
      );
    };
    return {
      meter: props(ids.meter),
      bar: props(ids.bar),
      plain: props(ids.plain),
    };
  };
  /** Writes one node with a number prop set to a field token (the document's answer). */
  const writeToken = (type: string, key: string) => {
    const id = `project:node:token-${type}-${key}`;
    try {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [node(id, type, { [key]: "{hours}" })],
          rootIds: [id as NodeId],
          newId: workspace.newId,
        }),
      );
      return undefined;
    } catch (error) {
      return (error as { code?: string }).code;
    }
  };
  return { workspace, card, writeToken };
}

const pick = (props: Record<string, unknown>) => ({
  value: props.value,
  minValue: props.minValue,
  maxValue: props.maxValue,
  variant: props.variant,
});

describe("ADR-343 Phase 5 — a Meter reads its row's limit", () => {
  it("the ceiling is the row's cap; the grade is the variant (normal · warn · action · over)", async () => {
    const { card } = await site();
    expect(pick(card("p1").meter)).toEqual({
      value: 500,
      minValue: 0,
      maxValue: 1000,
      variant: "positive",
    });
    expect(card("p2").meter.variant).toBe("notice");
    expect(card("p3").meter.variant).toBe("negative");
    expect(pick(card("p4").meter)).toMatchObject({
      value: 1000,
      maxValue: 1000,
      variant: "negative",
    });
  });
  it("another row's ceiling is its own: 1500 of 2000 is 75 % — normal, with max 2000", async () => {
    const { card } = await site();
    expect(pick(card("p8").meter)).toMatchObject({
      value: 1500,
      maxValue: 2000,
      variant: "positive",
    });
  });
  it("a ProgressBar takes the bounds and no variant", async () => {
    const { card } = await site();
    const bar = card("p2").bar;
    expect(pick(bar)).toMatchObject({
      value: 800,
      minValue: 0,
      maxValue: 1000,
    });
    expect(bar.variant).toBeUndefined();
  });
  it("what the node writes itself is the override: its own maxValue · variant stay", async () => {
    const { card } = await site();
    const meter = card("p2", { maxValue: 5000, variant: "informative" }).meter;
    expect(pick(meter)).toMatchObject({
      value: 800,
      maxValue: 5000,
      variant: "informative",
    });
    // (the floor it did not write is still the row's)
    expect(meter.minValue).toBe(0);
  });
  // (What the node "as it was" has: Meter's own S2 defaults — `maxValue` 100 · `variant` informative.)
  it("a value field with no limit · an empty ceiling · an empty value leaves the node as it was", async () => {
    const { card } = await site();
    const plain = card("p1").plain;
    expect(plain.maxValue).toBe(100);
    expect(plain.variant).toBe("informative");
    for (const key of ["p5", "p7"]) {
      const meter = card(key).meter;
      expect(meter.maxValue).toBe(100);
      expect(meter.variant).toBe("informative");
    }
  });
  it("a ceiling that cannot be read (0 — not above the floor) keeps the variant and gives no bounds, never NaN", async () => {
    const { card } = await site();
    const meter = card("p6").meter;
    expect(meter.maxValue).toBe(100);
    expect(meter.minValue).toBe(0);
    expect(meter.variant).toBe("informative");
    expect(Number.isNaN(meter.value as number)).toBe(false);
    expect(meter.value).toBe(500);
  });
});

describe("ADR-343 Phase 5 — where a field token may stand in a number prop", () => {
  it("a Meter · ProgressBar `value` takes it; their other number props and other elements' do not", async () => {
    const { writeToken } = await site();
    expect(writeToken("Meter", "value")).toBeUndefined();
    expect(writeToken("ProgressBar", "value")).toBeUndefined();
    expect(writeToken("Meter", "maxValue")).toBe("PROP_TYPE_MISMATCH");
    expect(writeToken("Slider", "value")).toBe("PROP_TYPE_MISMATCH");
  });
});
