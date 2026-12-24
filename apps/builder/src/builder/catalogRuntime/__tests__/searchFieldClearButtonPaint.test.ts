// @vitest-environment jsdom
/**
 * A SearchField's clear button is painted by the Button rule's own tree — `isSearchFieldPart`
 * (transparent, the field's content color): the DOM reads it from the sheet, and the Canvas reads
 * the same tree (`canvasBinding.ts` `rulePartNodeData`). 2026-12-24: the Canvas painted the
 * button's resolved `visual.fill` — the `primary` variant's fill — a big dark ellipse over the ×
 * (the × is that color too), since 2026-11-06 moved the color from the template to the rule.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const OWNER = "project:node:owner" as NodeId;

async function drawn(props: Record<string, string | boolean>) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:search-clear" as const,
        name: "Search clear",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `search-clear-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId: catalogPaletteDefinitionId(library, "SearchField"),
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
        } as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const parts = [...root.canvasInputs.values()].filter(
    (item) =>
      item.id.includes(OWNER) && item.derivedProps?._searchFieldPart === true,
  );
  const canvas = bindCatalogCanvas(root, root.pageRootRecords());
  const read = parts.map((item) => {
    const node = getSkiaNode(item.id) as unknown as {
      type?: string;
      visible?: boolean;
      width?: number;
      box?: { fillColor?: ArrayLike<number>; borderRadius?: number | number[] };
    };
    return {
      binding: item.bindingId,
      type: node?.type,
      visible: node?.visible,
      fill: node?.box?.fillColor ? Array.from(node.box.fillColor) : null,
      radius: node?.box?.borderRadius ?? null,
    };
  });
  canvas.dispose();
  return read;
}

describe("a SearchField's clear button — the Button rule's own paint", () => {
  it.each([
    ["S", false],
    ["M", false],
    ["XL", false],
    ["M", true],
  ] as const)(
    "at %s (disabled %s) its ground is transparent, as its sheet's",
    async (size, isDisabled) => {
      const parts = await drawn({
        size,
        value: "wireless",
        ...(isDisabled ? { isDisabled } : {}),
      });
      const buttons = parts.filter((part) => part.binding === "button");
      expect(buttons).toHaveLength(1);
      const [button] = buttons;
      expect(button.visible).not.toBe(false);
      // (`{color.transparent}` — the rule's `isSearchFieldPart` branch)
      expect(button.fill?.[3] ?? 0).toBe(0);
      // the circle the same rule gives it stays (`full-<size>`)
      expect(button.radius).toBe(9999);
    },
  );

  it("the field's other marked parts keep their own draw (the magnifier is an Icon)", async () => {
    const parts = await drawn({ size: "M", value: "wireless" });
    const others = parts.filter((part) => part.binding !== "button");
    expect(others.length).toBeGreaterThan(0);
    for (const part of others) expect(part.binding).toBe("icon");
  });
});
