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
 * ADR-341 Phase 3 (G2 · G3) — a row's shown values on the Canvas record (the Preview reads the same
 * resolver): a display place (`children`) shows a choice's label · a formatted number with its unit
 * field · a code-like text as it is; a value place (`href`) the stored value; `{status.value}` the
 * stored one in a display place; a Badge · StatusLight `variant` token reads the choice's color ·
 * grade (StatusLight's five named colors as their grade); a value outside the choices shows as it
 * is; a table with no declaration reads as before (HC6).
 */
const BODY = "project:node:home-body" as NodeId;
const PARTS = "data:collection:parts" as DataCollectionId;
const parts = (patch: Partial<CollectionEntry> = {}): CollectionEntry => ({
  kind: "collection",
  id: PARTS,
  name: "parts",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    {
      id: "f-status",
      key: "status",
      type: "string",
      options: [
        { value: "A", label: "사용 가능", tone: "positive" },
        { value: "F", label: "사용 불가", color: "red" },
      ],
    },
    {
      id: "f-qty",
      key: "qty",
      type: "number",
      numberFormat: { maximumFractionDigits: 1 },
      unit: { fieldId: "f-uom" },
    },
    { id: "f-uom", key: "uom", type: "string" },
    { id: "f-sn", key: "sn", type: "string", role: "identifier" },
  ],
  mockData: [
    { id: "p1", status: "A", qty: 1234.56, uom: "kg", sn: "0012345678901" },
    { id: "p2", status: "F", qty: 2, uom: "EA", sn: "0000000000002" },
    { id: "p3", status: "X", qty: 3, uom: "EA", sn: "3" },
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
  const workspace: CatalogWorkspace = new CatalogWorkspace(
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
  const card = (key: string) => {
    const frame = `project:node:card-${key}`;
    const ids = {
      text: `project:node:text-${key}`,
      raw: `project:node:raw-${key}`,
      sn: `project:node:sn-${key}`,
      link: `project:node:link-${key}`,
      badge: `project:node:badge-${key}`,
      light: `project:node:light-${key}`,
      meter: `project:node:meter-${key}`,
      ownMeter: `project:node:ownmeter-${key}`,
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
          node(ids.text, "Text", { children: "{status} · {qty}" }),
          node(ids.raw, "Text", { children: "{status.value}" }),
          node(ids.sn, "Text", { children: "{sn}" }),
          node(ids.link, "Link", { children: "{status}", href: "/p/{status}" }),
          node(ids.badge, "Badge", {
            children: "{status}",
            variant: "{status}",
          }),
          node(ids.light, "StatusLight", {
            children: "{status}",
            variant: "{#f-status}",
          }),
          node(ids.meter, "NumberField", { value: "{qty}", label: "q" }),
          node(ids.ownMeter, "NumberField", {
            value: "{qty}",
            label: "q",
            formatOptions: { style: "percent" },
          }),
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
      text: props(ids.text).children,
      raw: props(ids.raw).children,
      sn: props(ids.sn).children,
      link: props(ids.link),
      badge: props(ids.badge).variant,
      light: props(ids.light).variant,
      meterFormat: props(ids.meter).formatOptions,
      ownMeterFormat: props(ids.ownMeter).formatOptions,
    };
  };
  return { workspace, card };
}

describe("ADR-341 Phase 3 — a row's shown values", () => {
  it("display places show the label · format · unit, value places the stored value", async () => {
    const { card } = await site();
    const p1 = card("p1");
    expect(p1.text).toBe("사용 가능 · 1,234.6 kg");
    expect(p1.raw).toBe("A");
    expect(p1.sn).toBe("0012345678901");
    expect(p1.link).toMatchObject({ children: "사용 가능", href: "/p/A" });
  });

  it("a number element bound to a field takes the field's format; its own is the override (Decision 6)", async () => {
    const { card } = await site();
    const p1 = card("p1");
    expect(p1.meterFormat).toEqual({ maximumFractionDigits: 1 });
    expect(p1.ownMeterFormat).toEqual({ style: "percent" });
    // (a table with no declaration: nothing added — HC6)
    const plain = parts({
      schema: parts().schema.map(
        ({ options: _o, numberFormat: _n, unit: _u, role: _r, ...field }) =>
          field,
      ),
    });
    expect((await site(plain)).card("p1").meterFormat).toBeUndefined();
  });

  it("a variant token reads the choice — color, else grade; StatusLight's red is its grade", async () => {
    const { card } = await site();
    expect(card("p1")).toMatchObject({ badge: "positive", light: "positive" });
    expect(card("p2")).toMatchObject({ badge: "red", light: "negative" });
  });

  it("a value outside the choices shows as it is, neutral (사용자 결정 8)", async () => {
    const { card } = await site();
    expect(card("p3")).toMatchObject({
      text: "X · 3 EA",
      badge: "neutral",
      light: "neutral",
    });
  });

  it("a table with no declaration reads as before (HC6)", async () => {
    const plain = parts({
      schema: parts().schema.map(
        ({ options: _o, numberFormat: _n, unit: _u, role: _r, ...field }) =>
          field,
      ),
    });
    const { card } = await site(plain);
    const p1 = card("p1");
    expect(p1.text).toBe("A · 1234.56");
    expect(p1.link).toMatchObject({ children: "A", href: "/p/A" });
    // (A variant token with no choices and no variant name: the node's own — Badge's default.)
    expect(p1.badge).toBe("neutral");
  });

  it("the shown text follows a label edit", async () => {
    const { workspace, card } = await site();
    workspace.execute(
      updateCollection({
        entry: parts({
          schema: parts().schema.map((field) =>
            field.id === "f-status"
              ? {
                  ...field,
                  options: [
                    { value: "A", label: "가용" },
                    { value: "F", label: "불가" },
                  ],
                }
              : field,
          ),
        }),
      }),
    );
    expect(card("p1").text).toBe("가용 · 1,234.6 kg");
  });
});

describe("ADR-341 Phase 3 — the readers around a row's shown values", () => {
  it("a schedule's color role on a choice field reads the choice's color · grade (as a Badge variant)", async () => {
    const { catalogBoundRows } =
      await import("../../../../../../packages/shared/src/catalog/runtime/dataBinding");
    const source = {
      id: "parts",
      name: "parts",
      schema: parts().schema.map((field) =>
        field.id === "f-status" ? { ...field } : field,
      ),
      mockData: parts().mockData as Record<string, unknown>[],
      useMockData: true,
      keyField: "f-id",
    };
    const rows = catalogBoundRows(
      {
        collectionId: "data:collection:parts",
        fieldMap: { title: "data:field:f-id", color: "data:field:f-status" },
      } as never,
      [source as never],
    )!;
    // (The schedule color beside the raw role value — Timeline reads that as its status: 판독 HIGH.)
    expect(rows.map((row) => row.scheduleColor)).toEqual([
      "positive",
      "red",
      "neutral",
    ]);
    expect(rows.map((row) => row.dateAxis?.color)).toEqual(["A", "F", "X"]);
    // (사용자 결정 8 — one stored value is outside the choices: `X`.)
    expect(rows.missingOptions).toBe(1);
  });

  it("「항목 필드」: a Badge · StatusLight text set to a choice field colors it by the same field", async () => {
    const { catalogCardFieldCommand } = await import("../rowTemplate");
    const field = {
      target: { kind: "node", id: "project:node:b" },
      label: "Badge",
      type: "Badge",
      key: "children",
      value: "",
    } as never;
    const plan = (next: string, type = "Badge") =>
      JSON.stringify(
        catalogCardFieldCommand(
          { ...(field as object), type } as never,
          next,
          parts().schema,
        )({
          getEntry: () => ({
            kind: "node",
            id: "project:node:b",
            props: {},
            definitionId: "x",
          }),
        } as never),
      );
    expect(plan("{#f-status}")).toContain('"variant"');
    expect(plan("{status}", "StatusLight")).toContain('"variant"');
    // (A field without choices · a mixed text · a Text: no color link.)
    expect(plan("{#f-sn}")).not.toContain('"variant"');
    expect(plan("{#f-status} !")).not.toContain('"variant"');
    expect(plan("{#f-status}", "Text")).not.toContain('"variant"');
  });

  it("a reference's target title field changed: the same rows show the new title (판독 MEDIUM)", async () => {
    const { rowDisplayPlan } =
      await import("../../../../../../packages/shared/src/collections/rowDisplay");
    const schema = [
      {
        id: "f-owner",
        key: "owner",
        type: "reference",
        reference: { collectionId: "people", keyField: "p-id" },
      },
    ];
    const people = {
      schema: [
        { id: "p-id", key: "id", type: "string" },
        { id: "p-code", key: "code", type: "string" },
        { id: "p-name", key: "name", type: "string" },
      ],
      keyField: "p-id",
    };
    const before = rowDisplayPlan(schema, () => people);
    expect(before?.referenceTitleCells.get("owner")).toBe("owner.name");
    const declared = rowDisplayPlan(schema, () => ({
      ...people,
      titleField: "p-code",
    }));
    expect(declared?.referenceTitleCells.get("owner")).toBe("owner.code");
  });
});
