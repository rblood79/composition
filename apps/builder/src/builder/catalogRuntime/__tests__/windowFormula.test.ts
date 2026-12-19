import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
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
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "@composition/shared";
import { resolveThemeSnapshot } from "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../fonts/customFonts";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * The window types under a design-system set: the Canvas box of a Tooltip · Popover · Dialog is the set's
 * (the formula set computes it from the size's font), the default set's is S2's.
 */
const BODY = "project:node:home-body" as NodeId;
const ladder = controlLadder();

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:window-formula" as EntryId<"project">,
        name: "window formula",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `window-formula-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const root = workspace.root;
  const of = (type: string) =>
    [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record) === type,
    );
  const add = (type: string) => {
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
  };
  const box = (type: string, size: string) => {
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(of(type)[0]!.id)!.target],
        props: { size: { kind: "set", value: size } },
      }),
    );
    return catalogBoxModel(of(type)[0]!);
  };
  /** The DOM the node draws alone (a Dialog outside its trigger's modal). */
  const markup = (type: string) =>
    renderToStaticMarkup(renderCatalogDom(root, of(type)[0]!.id));
  return { add, box, markup };
}

const install = (definition: unknown) => {
  const result = hydrateDesignSystem(JSON.parse(JSON.stringify(definition)));
  if (!result.ok) throw new Error("design system invalid");
  setActiveDesignSystem(result.set);
  // (the set's control heights reach the Canvas through the theme maps, as the Builder installs them)
  installThemeMaps(
    resolveThemeSnapshot(
      createThemeDefinition("t", "T", DEFAULT_THEME_PRESET),
      {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
        designSystem: result.set,
      },
    ),
  );
};

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("window types under a design-system set", () => {
  it("formula set: a Dialog keeps H around its content and H / 2 between", async () => {
    install(FORMULA_DESIGN_SYSTEM);
    const app = await open();
    app.add("Dialog");
    for (const size of ["S", "M", "L"] as const) {
      const { height } = ladder[size];
      const box = app.box("Dialog", size);
      expect(box.padding).toMatchObject({ left: height, top: height });
      expect(box.gap).toBe(height / 2);
    }
  });

  it("formula set: a Popover keeps py around what it holds", async () => {
    install(FORMULA_DESIGN_SYSTEM);
    const app = await open();
    app.add("Popover");
    for (const size of ["S", "M", "L"] as const) {
      const { py } = ladder[size];
      expect(app.box("Popover", size).padding).toMatchObject({
        left: py,
        top: py,
      });
    }
  });

  it("formula set: a Tooltip is a one-line control of its 12 text", async () => {
    install(FORMULA_DESIGN_SYSTEM);
    const app = await open();
    app.add("Tooltip");
    for (const size of ["S", "M", "L"] as const)
      expect(app.box("Tooltip", size).padding).toMatchObject({
        left: ladder.S.px,
        top: ladder.S.py,
      });
  });

  it("a written size reaches the DOM's Dialog (its size block is the Canvas box)", async () => {
    const app = await open();
    app.add("Dialog");
    for (const size of ["S", "L"]) {
      app.box("Dialog", size);
      expect(app.markup("Dialog")).toContain(
        `data-size="${size}" class="react-aria-Dialog"`,
      );
    }
  });

  it("default set: S2's boxes, as before", async () => {
    const app = await open();
    app.add("Dialog");
    app.add("Popover");
    app.add("Tooltip");
    for (const size of ["S", "M", "L"] as const) {
      expect(app.box("Dialog", size)).toMatchObject({
        padding: { left: 32, top: 32 },
        gap: 16,
      });
      expect(app.box("Popover", size).padding).toMatchObject({
        left: 8,
        top: 8,
      });
      expect(app.box("Tooltip", size).padding).toMatchObject({
        left: 9,
        top: 4,
      });
    }
  });
});
