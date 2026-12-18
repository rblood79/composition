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
import { proportionalTextMeasure } from "./support/proportionalTextMeasure";

/**
 * A field's own button glyph (the chevron · calendar · eye · stepper sign) at each size, in the
 * Canvas: S2 `XS 12 · S 14 · M 16 · L 18 · XL 20` for the `sm`-corner fields' buttons — the Button
 * rule's `field-button` block gives it, so a FieldButton placed alone draws the same glyph.
 */
const OWNER = "project:node:field" as NodeId;
const SIZES = ["S", "M", "L", "XL"];
const CASES: Array<{
  name: string;
  type: string;
  props?: Record<string, unknown>;
}> = [
  { name: "ComboBox", type: "ComboBox" },
  { name: "DatePicker", type: "DatePicker" },
  { name: "DateRangePicker", type: "DateRangePicker" },
  { name: "NumberField", type: "NumberField" },
  { name: "Select", type: "Select" },
  { name: "Cascader", type: "Cascader" },
  { name: "SearchField", type: "SearchField", props: { value: "x" } },
  {
    name: "TextField password",
    type: "TextField",
    props: { type: "password" },
  },
  { name: "FieldButton", type: "lib:definition:origin-component-fieldbutton" },
];

async function glyphs(type: string, props: Record<string, unknown>) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:field-button-glyphs" as const,
        name: "glyphs",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `field-button-glyphs-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: proportionalTextMeasure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          definitionId: type.startsWith("lib:")
            ? (type as never)
            : catalogPaletteDefinitionId(library, type),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: OWNER }],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set" as const, value },
        ]),
      ) as never,
    }),
  );
  const root = workspace.root;
  const inputs = root.canvasInputs;
  const bounds = root.getGeometry([...inputs.keys()]);
  const out: string[] = [];
  const visit = (id: string, inButton: boolean) => {
    const row = inputs.get(id)!;
    const box = bounds.get(id);
    const kind = root.typeOf(row);
    if (kind === "Icon" && inButton && box?.width)
      out.push(`${Math.round(box.width)}x${Math.round(box.height)}`);
    for (const child of row.children)
      visit(child, inButton || kind === "Button");
  };
  visit(root.recordsOfSource(OWNER)[0]!, false);
  return out;
}

describe("field button glyphs", () => {
  it.each(CASES)(
    "$name draws its button glyph at each size",
    async ({ type, props }) => {
      const bySize: Record<string, string[]> = {};
      for (const size of SIZES)
        bySize[size] = await glyphs(type, { ...props, size });
      expect(bySize).toMatchSnapshot();
    },
  );
});
