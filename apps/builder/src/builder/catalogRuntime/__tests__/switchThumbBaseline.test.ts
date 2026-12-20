/**
 * A Switch track's baseline is the thumb it draws (2026-12-20): in the DOM `div.indicator` is a flex
 * box whose first item is its `::before` thumb, so an inline Switch sits on its line by the thumb's
 * bottom — the track height less the thumb inset (selected 3, not selected 4). The engine leaf has
 * no child, so it states that baseline, and states it again when the selection changes.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

describe("a Switch track's baseline", () => {
  it("is the thumb's bottom, and follows the selection", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:switch" as const,
          name: "Switch baseline",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `switch-baseline-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const id = "project:node:switch" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "Switch"),
            children: [],
            props: { isSelected: { kind: "set", value: false } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
    const track = () => {
      const root = workspace.root;
      const record = [...root.canvasInputs.values()].find(
        (each) => root.typeOf(each) === "SwitchIndicator",
      )!;
      const style = root.getDrawnLayoutStyle(record.id) as {
        height: string;
        leafBaseline?: number;
      };
      return parseFloat(style.height) - Number(style.leafBaseline);
    };
    expect(track()).toBe(4);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: { isSelected: { kind: "set", value: true } },
      }),
    );
    expect(track()).toBe(3);
    workspace.undo();
    expect(track()).toBe(4);
    workspace.dispose();
  });
});
