import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogSlotBandBox,
  catalogSlotMarks,
} from "../../workspace/canvas/catalog/catalogChrome";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogDefinitionList, catalogNewLayoutPlan } from "../layouts";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-24: an empty slot of no height (a Table's empty footer) is marked with a band under its
 * line. On the Table's bottom edge — a Table as tall as its content, or one scrolled to its end —
 * the band was drawn below the Table, over what follows it (the Preview shows nothing there). The
 * band is content chrome: it stops where the nearest box that clips the slot does.
 */
const BODY = "project:node:home-body" as NodeId;
const OWNER = "project:node:owner" as NodeId;
const ZOOMS = [0.5, 1, 3];

/**
 * The palette's Table (its default height: 400) at a height, or as tall as its content — on the
 * page, or in a layout shown in its definition edit view (`inLayoutView`).
 */
async function openTable(
  height?: number | "fit-content",
  inLayoutView = false,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:slot-band" as EntryId<"project">,
        name: "Slot band",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `slot-band-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  let next = 0;
  const entry: NodeEntry = {
    kind: "node",
    id: OWNER,
    definitionId: catalogPaletteDefinitionId(library, "Table"),
    children: [],
    props: {},
    visual:
      height === "fit-content"
        ? { height: { kind: "set", value: "fit-content" } }
        : {},
    sizing: {
      width: { kind: "set", value: 340 },
      ...(typeof height === "number"
        ? { height: { kind: "set", value: height } }
        : {}),
    },
    descendantOverrides: [],
  };
  const newId = <K extends EntryKind>(kind: K) =>
    `project:${kind}:s${++next}` as EntryId<K>;
  let parent = BODY;
  if (inLayoutView) {
    const layout = catalogNewLayoutPlan("Shell", newId);
    workspace.execute(layout.command);
    workspace.showDefinition(
      catalogDefinitionList(workspace.runtime.graph, "layout")[0]!.id as never,
    );
    parent = layout.rootId;
  }
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: parent },
      entries: [entry],
      rootIds: [OWNER],
      newId,
    }),
  );
  const scene = new CatalogCanvasScene(workspace.root);
  const idOf = (type: string) =>
    [...workspace.root.canvasInputs.values()].find(
      (record) => workspace.root.typeOf(record) === type,
    )!.id;
  const table = idOf("Table");
  const footer = idOf("TableFooter");
  /** The footer's mark and the band the overlay hatches at each zoom (undefined: not drawn). */
  const footerBand = () => {
    const mark = catalogSlotMarks(
      workspace,
      scene.stream.boundsMap,
      scene.stream.hitBoundsMap,
    ).find((candidate) => candidate.identity === footer);
    return {
      mark,
      bands: ZOOMS.map((zoom) => mark && catalogSlotBandBox(mark, zoom)),
    };
  };
  const box = () => scene.stream.boundsMap.get(table)!;
  return { workspace, scene, table, footer, footerBand, box };
}

describe("a Table's empty footer band stays inside the Table", () => {
  it("a Table as tall as its content: the footer is on its bottom border — no band below it", async () => {
    const { scene, footer, footerBand, box } = await openTable("fit-content");
    const line = scene.stream.boundsMap.get(footer)!;
    // (the footer sits on the 1 px bottom border: nothing of the Table is left under it)
    expect(box().y + box().height - line.y).toBeLessThanOrEqual(1);
    const { mark, bands } = footerBand();
    expect(mark?.room).toBeLessThanOrEqual(1);
    expect(bands).toEqual([undefined, undefined, undefined]);
    scene.dispose();
  });

  it("a Table with room under its rows: the band as before, inside the Table", async () => {
    const { scene, footerBand, box } = await openTable();
    const { mark, bands } = footerBand();
    expect(mark?.room).toBeUndefined();
    expect(bands.map((band) => band?.height)).toEqual([48, 48, 16]);
    for (const band of bands)
      expect(band!.y + band!.height).toBeLessThanOrEqual(
        box().y + box().height,
      );
    scene.dispose();
  });

  it("a Table shorter than its rows: no band at rest (the footer is cut away), none below it scrolled to the end", async () => {
    const { scene, table, footerBand, box } = await openTable(48);
    expect(footerBand().mark).toBeUndefined();
    expect(scene.scrollBy(table, 0, 10_000)).toBe(true);
    scene.sync();
    // Scrolled to its end the footer comes onto the Table's bottom border: 1 px of room.
    const { mark, bands } = footerBand();
    expect(mark?.room).toBeLessThanOrEqual(1);
    expect(bands).toEqual([undefined, undefined, undefined]);
    expect(mark!.box.y).toBeLessThanOrEqual(box().y + box().height);
    scene.dispose();
  });

  // The definition edit view (a layout's) marks every declared slot at its own box — a band is
  // still content chrome there: the same rule.
  it("in a layout's definition view too: no band below a Table as tall as its content, the band inside a roomy one", async () => {
    const fitted = await openTable("fit-content", true);
    expect(fitted.workspace.root.definitionView).toBeDefined();
    const cut = fitted.footerBand();
    expect([cut.mark?.role, cut.mark?.box.height]).toEqual(["origin", 0]);
    expect(cut.mark?.room).toBeLessThanOrEqual(1);
    expect(cut.bands).toEqual([undefined, undefined, undefined]);
    fitted.scene.dispose();
    const roomy = await openTable(undefined, true);
    const { mark, bands } = roomy.footerBand();
    expect([mark?.role, mark?.room]).toEqual(["origin", undefined]);
    expect(bands.map((band) => band?.height)).toEqual([48, 48, 16]);
    roomy.scene.dispose();
  });
});
