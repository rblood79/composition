// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteInsertPlan } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

it("projects the opening panel outside normal layout and updates its placement after authored changes", async () => {
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:adr349-navigation-menu",
      name: "Navigation Menu",
    }),
    await buildCodeCatalogLibrary(),
  );
  const workspace = new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, "adr349-navigation-menu"),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: (text, font) => ({
        width: (text.length * font.fontSize) / 2,
        minWidth: (text.length * font.fontSize) / 2,
        height: font.fontSize * font.lineHeight,
      }),
    },
  );
  try {
    const root = workspace.root;
    const insertion = catalogPaletteInsertPlan(
      {
        graph,
        records: root.domInputs,
        selection: () => [],
        itemOfRecord: (id) => workspace.itemOfRecord(id),
        pageContent: () => ({
          kind: "node",
          id: "project:node:home-body" as NodeId,
        }),
        newId: workspace.newId,
      },
      "NavigationMenu",
    );
    if (!insertion.command)
      throw new Error("Navigation Menu placement unavailable");
    workspace.execute(insertion.command);

    const record = (type: string) =>
      [...root.canvasInputs.values()].find(
        (node) => root.typeOf(node) === type,
      )!;
    const owner = record("Nav");
    const item = record("Disclosure");
    const panel = record("DisclosurePanel");
    const ids = [owner.id, item.id, panel.id];
    const bounds = (id: string) => root.getGeometry(ids).get(id)!;
    const restingHeight = bounds(owner.id).height;
    const write = (props: Record<string, string | number>) =>
      workspace.execute(
        setFields({
          targets: [workspace.positionOfRecord(owner.id)!.target],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              { kind: "set", value },
            ]),
          ),
        }),
      );

    expect(typeof item.props.id).toBe("string");
    write({ defaultValue: String(item.props.id) });
    const horizontal = root.getGeometry(ids);
    const trigger = horizontal.get(item.id)!;
    expect(horizontal.get(owner.id)?.height).toBe(restingHeight);
    expect(horizontal.get(panel.id)?.y).toBeCloseTo(trigger.y + trigger.height);
    expect(root.domInputs.get(panel.id)?.fillLayout).toMatchObject({
      position: "absolute",
      insetTop: "100%",
    });

    write({ orientation: "vertical", panelOffset: 8 });
    const vertical = root.getGeometry(ids);
    const verticalTrigger = vertical.get(item.id)!;
    expect(vertical.get(panel.id)?.x).toBeCloseTo(
      verticalTrigger.x + verticalTrigger.width + 8,
    );
    expect(vertical.get(panel.id)?.y).toBeCloseTo(verticalTrigger.y);
    expect(root.domInputs.get(owner.id)?.fillLayout?.flexDirection).toBe(
      "column",
    );
    expect(root.domInputs.get(panel.id)?.fillLayout).toMatchObject({
      position: "absolute",
      insetLeft: "100%",
      marginLeft: "8px",
    });

    write({ panelPlacement: "below", panelOffset: 0 });
    const moved = root.getGeometry(ids);
    const movedTrigger = moved.get(item.id)!;
    expect(moved.get(panel.id)?.y).toBeCloseTo(
      movedTrigger.y + movedTrigger.height,
    );
    expect(moved.get(panel.id)?.x).toBeCloseTo(movedTrigger.x);
    expect(root.domInputs.get(panel.id)?.fillLayout).not.toHaveProperty(
      "marginLeft",
    );
  } finally {
    workspace.dispose();
  }
});
