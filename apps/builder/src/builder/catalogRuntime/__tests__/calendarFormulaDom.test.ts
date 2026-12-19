import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { FORMULA_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/formula";
import { controlLadder } from "../../../../../../packages/shared/src/catalog/designSystem/formula/ladder";
import { hydrateDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/hydrate";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * The DOM calendar takes its day cell's side from the same rule the Canvas reads (`--calendar-cell` on the
 * calendar's root — the sheet's grid, weekday row and nav Buttons size by it).
 */
const BODY = "project:node:home-body" as NodeId;

async function markup(type: "Calendar" | "RangeCalendar") {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:calendar-formula" as EntryId<"project">,
        name: "calendar formula",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `calendar-formula-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => [],
      itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
      pageContent: () => ({ kind: "node" as const, id: BODY }),
      newId: workspace.newId,
    },
    type,
  );
  if (!command) throw new Error(`no place for ${type}`);
  workspace.execute(command);
  const root = workspace.root;
  const record = [...root.canvasInputs.values()].find(
    (entry) => root.typeOf(entry) === type,
  )!;
  return renderToStaticMarkup(renderCatalogDom(root, record.id));
}

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
});

describe("the DOM calendar's day cell", () => {
  for (const type of ["Calendar", "RangeCalendar"] as const) {
    it(`${type}: 30 under the default set, the control height under X`, async () => {
      expect(await markup(type)).toContain("--calendar-cell:30px");
      const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
      if (!result.ok) throw new Error("design system invalid");
      setActiveDesignSystem(result.set);
      expect(await markup(type)).toContain(
        `--calendar-cell:${controlLadder().M.height}px`,
      );
    });
  }
});
