import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import { preloadChartFamilies } from "./support/chartFamilies";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogComponentsPageCards,
  LIBRARY_CARD_AREA,
} from "../componentsPage";
import { catalogBuiltinOrigins } from "../layouts";
import { COMPONENTS_VIEW, componentPageNodeId } from "../originView";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { proportionalTextMeasure } from "./support/proportionalTextMeasure";

/**
 * The Library page's 12-column grid (user 2026-12-16 「12 column · 각 컴퍼넌트 마다 영역」): every
 * card has an area of its own, is exactly that area's size, and what it draws stays inside it.
 */
const ROW_UNIT = 144;
const GAP = 16;

describe("Library card areas", () => {
  beforeAll(preloadChartFamilies);

  it("each card is its area's size and holds what it draws", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:card-fit" as EntryId<"project">,
          name: "Card fit",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `library-card-fit-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1920, height: 1080 },
        autosaveSchedule: () => {},
        textMeasure: proportionalTextMeasure,
      },
    );
    workspace.showDefinition(COMPONENTS_VIEW);
    const graph = workspace.runtime.graph;
    const origins = catalogBuiltinOrigins(library).map((origin) => origin.name);
    // No origin relies on the default area.
    expect(origins.filter((name) => !LIBRARY_CARD_AREA[name])).toEqual([]);
    const column = (1920 - 2 * 16 - 11 * GAP) / 12;
    const problems: string[] = [];
    for (const id of catalogComponentsPageCards(graph)) {
      const stored = componentPageNodeId(id);
      const nodeId = graph.storedEntry(stored) ? stored : id;
      const entry = graph.getEntry(nodeId) as NodeEntry;
      const area = LIBRARY_CARD_AREA[entry.name!];
      if (!area) continue;
      const [columns, rows = 1] = area;
      const [record] = workspace.root.recordsOfSource(nodeId);
      const box = workspace.root.getGeometry([record!]).get(record!)!;
      const wantWidth = columns * column + (columns - 1) * GAP;
      const wantHeight = rows * ROW_UNIT + (rows - 1) * GAP;
      if (
        Math.abs(box.width - wantWidth) > 1 ||
        Math.abs(box.height - wantHeight) > 1
      )
        problems.push(
          `${entry.name}: ${Math.round(box.width)}×${Math.round(box.height)} (want ${Math.round(wantWidth)}×${wantHeight})`,
        );
      // Every drawn node of the card stays within its box (a child's place is its parent's: add them up).
      const inside = (parent: string, left: number, top: number): boolean => {
        const children =
          workspace.root.canvasInputs.get(parent)?.children ?? [];
        const geometry = workspace.root.getGeometry([...children]);
        for (const child of children) {
          const place = geometry.get(child)!;
          const x = left + place.x;
          const y = top + place.y;
          if (
            x < -1 ||
            y < -1 ||
            x + place.width > box.width + 1 ||
            y + place.height > box.height + 1
          )
            return false;
          if (!inside(child, x, y)) return false;
        }
        return true;
      };
      if (!inside(record!, 0, 0))
        problems.push(`${entry.name}: leaves the card`);
    }
    expect(problems).toEqual([]);
    workspace.dispose();
  }, 120000);
});
