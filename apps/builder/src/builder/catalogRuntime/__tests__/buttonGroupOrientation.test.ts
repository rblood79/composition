import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * The palette ButtonGroup origin authored `flexDirection: "row"` on its template root, which outranked the
 * rule's `orientation: vertical → column`: the DOM stacked the buttons, the Canvas kept them in a row.
 */
const PROJECT =
  "project:project:button-group-orientation" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "orientation" }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `bg-orientation-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => workspace.session.getSnapshot().selection,
      itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
      pageContent: () => ({ kind: "node" as const, id: BODY }),
      newId: workspace.newId,
    },
    "ButtonGroup",
  );
  if (!command) throw new Error("no place for ButtonGroup");
  const node = workspace.execute(command).plan.selectAfter![0] as NodeId;
  const orient = (value: "vertical" | undefined) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: node }],
        props: {
          orientation:
            value === undefined ? { kind: "remove" } : { kind: "set", value },
        },
      }),
    );
  /** The drawn group and its two buttons, with the engine's boxes. */
  const drawn = () => {
    const records = [...workspace.root.canvasInputs.values()];
    const group = records.find((record) => record.bindingId === "buttongroup")!;
    const buttons = records.filter(
      (record) => record.bindingId === "button" && record.parentId === group.id,
    );
    const boxes = workspace.root.getGeometry(
      buttons.map((button) => button.id),
    );
    return {
      group,
      first: boxes.get(buttons[0]!.id)!,
      second: boxes.get(buttons[1]!.id)!,
    };
  };
  return { orient, drawn };
}

describe("ButtonGroup orientation on the Canvas", () => {
  it("stacks its buttons when vertical, and returns to a row", async () => {
    const { orient, drawn } = await open();
    const row = drawn();
    expect(row.second.y).toBe(row.first.y);

    orient("vertical");
    const column = drawn();
    expect(column.group.layout?.flexDirection).toBe("column");
    expect(column.second.y).toBeGreaterThanOrEqual(
      column.first.y + column.first.height,
    );

    orient(undefined);
    const back = drawn();
    expect(back.group.layout?.flexDirection).toBe("row");
    expect(back.second.y).toBe(back.first.y);
  });
});
