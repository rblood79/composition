import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { catalogBoxModel } from "../../../../../../packages/shared/src/catalog/runtime/boxModel";
import { catalogGroupItems } from "../../../../../../packages/shared/src/catalog/runtime/groupSelection";
import { catalogTableRowTracks } from "../../../../../../packages/shared/src/catalog/runtime/tableTracks";
import { catalogVirtualGridOptions } from "../../../../../../packages/shared/src/catalog/runtime/virtualGrid";
import { catalogVirtualListLayout } from "../../../../../../packages/shared/src/catalog/runtime/virtualListLayout";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { FORMULA_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/formula";
import { hydrateDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/hydrate";
import { replacementRefusal } from "../../../../../../packages/shared/src/catalog/designSystem/replacement";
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
 * A table under a design-system set: the header cell's and the cell's box are the set's — the X set computes
 * them from the font (row = `H` in the regular density, ∓ 8 in compact · spacious), on the Canvas and in the
 * DOM node's inline style alike.
 */
const BODY = "project:node:home-body" as NodeId;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:table-formula" as EntryId<"project">,
        name: "table formula",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `table-formula-${Math.random()}`),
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
    "Table",
  );
  if (!command) throw new Error("no place for Table");
  workspace.execute(command);
  const of = (type: string) =>
    [...workspace.root.canvasInputs.values()].filter(
      (record) => workspace.root.typeOf(record) === type,
    )[0]!;
  const density = (value: string) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(of("Table").id)!.target],
        props: { density: { kind: "set", value } },
      }),
    );
  const box = (type: string) => catalogBoxModel(of(type));
  const markup = () =>
    renderToStaticMarkup(renderCatalogDom(workspace.root, of("Table").id));
  /** The Preview's virtual layout: its root lays nothing out, so the row height is an estimate. */
  const previewRowEstimate = () => {
    const root = workspace.root;
    const unmeasured = Object.create(root, {
      getGeometry: { value: () => new Map() },
    }) as typeof root;
    const layout = catalogVirtualListLayout(unmeasured, of("Table"), {
      typeOf: (node) => root.typeOf(node),
      itemsOf: catalogGroupItems,
      gridOptions: catalogVirtualGridOptions,
      deviceColumns: () => ({ selection: 40, drag: 16 }),
      rowTracks: catalogTableRowTracks,
    });
    return "kind" in layout && layout.kind === "table"
      ? layout.options.estimatedRowHeight
      : undefined;
  };
  return { density, box, markup, previewRowEstimate };
}

const install = () => {
  const result = hydrateDesignSystem(
    JSON.parse(JSON.stringify(FORMULA_DESIGN_SYSTEM)),
  );
  if (!result.ok) throw new Error("design system invalid");
  setActiveDesignSystem(result.set);
  installThemeMaps(
    resolveThemeSnapshot(
      createThemeDefinition("t", "T", DEFAULT_THEME_PRESET),
      { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY, designSystem: result.set },
    ),
  );
};

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

/** The inline style of the first element with `className`. */
const styleOfClass = (markup: string, className: string) =>
  new RegExp(`<[^>]*class="${className}"[^>]*>`)
    .exec(markup)?.[0]
    .match(/style="([^"]*)"/)?.[1] ?? "";

describe("table under a design-system set", () => {
  it("may replace the header cell and the cell", () => {
    expect(replacementRefusal("Column")).toBeUndefined();
    expect(replacementRefusal("Cell")).toBeUndefined();
  });

  it("formula set: header and rows are the control's padding, by density", async () => {
    install();
    const app = await open();
    expect(app.box("Column")).toMatchObject({
      padding: { left: 11, top: 7 },
    });
    for (const [density, y, height] of [
      ["compact", 3, 24],
      ["regular", 7, 32],
      ["spacious", 11, 40],
    ] as const) {
      app.density(density);
      // (both sides follow the density; the end keeps the cell's own 8, as before)
      expect(app.box("Cell").padding).toMatchObject({
        left: 11,
        right: 8,
        top: y,
        bottom: y,
      });
      const cell = styleOfClass(app.markup(), "react-aria-Cell");
      // (the set's lengths are their device formulas)
      expect(cell).toContain(
        `padding-top:calc(var(--catalog-token-size-unit) * ${y} / 1)`,
      );
      expect(cell).toContain(
        "padding-left:calc(var(--catalog-token-size-unit) * 11 / 1)",
      );
      expect(cell).toContain(
        `padding-bottom:calc(var(--catalog-token-size-unit) * ${y} / 1)`,
      );
      expect(cell).toContain(`* ${height} / 1)`);
    }
  });

  it("the Preview's virtual rows start at the cells' minimum, not at a fixed 40", async () => {
    const app = await open();
    app.density("compact");
    expect(app.previewRowEstimate()).toBe(32);
    install();
    const x = await open();
    for (const [density, height] of [
      ["compact", 24],
      ["regular", 32],
      ["spacious", 40],
    ] as const) {
      x.density(density);
      expect(x.previewRowEstimate()).toBe(height);
    }
  });

  it("default set: S2's table, as before", async () => {
    const app = await open();
    expect(app.box("Column").padding).toMatchObject({ left: 16, top: 6.5 });
    for (const [density, y] of [
      ["compact", 7],
      ["regular", 11],
      ["spacious", 15],
    ] as const) {
      app.density(density);
      expect(app.box("Cell").padding).toMatchObject({ left: 16, top: y });
    }
  });
});
