import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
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
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Two places a size did not reach: a Menu's section title stayed at M whatever the Menu's size, and a
 * FilterBar's chips frame authored its own 8 gap, outside the bar's rule.
 */
const BODY = "project:node:home-body" as NodeId;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:header-chips" as EntryId<"project">,
        name: "header chips",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `header-chips-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const root = workspace.root;
  const records = () => [...root.canvasInputs.values()];
  const of = (type: string) =>
    records().filter((record) => root.typeOf(record) === type);
  const add = (type: string, at?: string, props?: Record<string, unknown>) => {
    const command = catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        get records() {
          return workspace.root.domInputs;
        },
        selection: () => (at ? [workspace.itemOfRecord(at)!] : []),
        itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
        pageContent: () => ({ kind: "node" as const, id: BODY }),
        newId: workspace.newId,
      },
      type,
      props,
    );
    if (!command) throw new Error(`no place for ${type}`);
    workspace.execute(command);
  };
  const resize = (recordId: string, size: string) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(recordId)!.target],
        props: { size: { kind: "set", value: size } },
      }),
    );
  return { workspace, of, add, resize };
}

/** The gap of the frame the FilterBar holds its chips in (both axes — the box model reads it). */
function chipsGap(app: Awaited<ReturnType<typeof open>>) {
  const bar = app.of("FilterBar")[0]!;
  const frame = app.of("frame").find((record) => record.parentId === bar.id)!;
  return catalogBoxModel(frame).gap;
}

afterEach(() => {
  const base = hydrateDesignSystem(
    JSON.parse(JSON.stringify(SPECTRUM2_DESIGN_SYSTEM)),
  );
  if (base.ok) setActiveDesignSystem(base.set);
});

describe("a Menu's size reaches its section titles", () => {
  it.each(["S", "M", "L", "XL"])(
    "Menu size %s: the title takes it, with the items' inline padding",
    async (size) => {
      const app = await open();
      app.add("Menu");
      app.add("MenuSection", app.of("Menu")[0]!.id);
      app.add("Header", app.of("MenuSection")[0]!.id);
      app.add("MenuItem", app.of("MenuSection")[0]!.id);
      app.resize(app.of("Menu")[0]!.id, size);
      const header = app.of("Header")[0]!;
      const item = app
        .of("MenuItem")
        .find((record) => record.parentId === header.parentId)!;
      expect(header.props.size).toBe(size);
      expect(header.visual.paddingX).toBe(item.visual.paddingX);
    },
  );
});

describe("a list's section titles outside a Menu keep their own box", () => {
  it.each(["ListBox", "GridList"])(
    "%s: padding 4 · 16, as before",
    async (type) => {
      const app = await open();
      app.add(type);
      app.add(`${type}Section`, app.of(type)[0]!.id);
      app.add("Header", app.of(`${type}Section`)[0]!.id);
      expect(app.of("Header")[0]!.visual).toMatchObject({
        paddingX: 16,
        paddingY: 4,
      });
    },
  );
});

describe("a FilterBar's chips stand its rule's gap apart", () => {
  it("default set: 8 at every size, as before", async () => {
    const app = await open();
    app.add("FilterBar");
    for (const size of ["S", "M", "L"]) {
      app.resize(app.of("FilterBar")[0]!.id, size);
      expect(chipsGap(app)).toBe(8);
    }
  });

  it("formula set: py, the gap between the bar's other items", async () => {
    const formula = hydrateDesignSystem(
      JSON.parse(JSON.stringify(FORMULA_DESIGN_SYSTEM)),
    );
    if (!formula.ok) throw new Error("formula set invalid");
    setActiveDesignSystem(formula.set);
    const app = await open();
    app.add("FilterBar");
    for (const size of ["S", "M", "L"] as const) {
      app.resize(app.of("FilterBar")[0]!.id, size);
      const gap = controlLadder()[size].py;
      expect(chipsGap(app)).toBe(gap);
    }
  });
});
