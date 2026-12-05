// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type { NodeEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_RULES_TABLE } from "../../../../../../packages/shared/src/catalog/generated/componentRulesTable";
import type { CatalogTextMeasure } from "../compositionRoot";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-251 G1 · G4: RadioGroup · CheckboxGroup hold their items in a RadioItems / CheckboxItems
 * node (TagGroup > TagList). The wrapper is a typed record the group rule's `orientation` block
 * lays out, the group size reaches the items through it, and the DOM keeps one `div.*-items`.
 *
 * Oracle: the old structure's geometry (G0, items under the group with the Canvas-only composed
 * `::part:items`, main `db76cc301`) — every size × orientation × label position, the values that
 * differ from the defaults included (sm · lg · xl, horizontal, side).
 */
const measure: CatalogTextMeasure = (text, font) => ({
  width: text.length * font.fontSize * 0.5,
  exactWidth: text.length * font.fontSize * 0.5,
  minWidth: text.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

/**
 * G0 per size: item gap, item height (indicator), item Label x, items top (label top). Side: the
 * items sit right of the side label column (its text's width + the group size's gap — S2 `field()`
 * `auto 1fr`, 2026-10-10; the 176px column of 2026-10-07 is gone, as G0 had the label).
 * xl `topY` 48 (ADR-253): the group Label is sized by the Label rule at the group's size — its xl
 * line is the token's 28px (the group rule declared no xl line height: 18 × 20/14 = 25.71 before).
 */
/** S2 `CheckboxGroup.tsx` · `RadioGroup.tsx` horizontal `columnGap: 16` (any size). */
const HORIZONTAL_ITEMS_GAP = 16;
const G0: Record<
  string,
  Record<string, { gap: number; height: number; labelX: number; topY: number }>
> = {
  // (ADR-295 Phase 3: topY = the group Label's line — the S2 line-height formula 18 · 20 · 22 — + gap.)
  // (ADR-295 Phase 3c-2b: the item indicator is S2 `controlSize('sm')` 14 · 16 · 18 · 20 — shorter than the
  //   item Label line 16 · 18 · 20 · 22, so the item height is the line; Label x = indicator + gap.)
  // (ADR-295 Phase 3c-3: the item gap is S2 `text-to-control` — font 12 · 14 · 16 · 18 × 10 / 14.)
  // (2026-12-05 S2 값: the items' vertical gap is S2 `--field-gap` = control height − the item line —
  //   24 − 16 · 32 − 18 · 40 − 20 · 48 − 22; horizontal a fixed 16 — `HORIZONTAL_ITEMS_GAP`.)
  RadioGroup: {
    S: { gap: 8, height: 16, labelX: 14 + (12 * 10) / 14, topY: 24 },
    M: { gap: 14, height: 18, labelX: 16 + (14 * 10) / 14, topY: 30 },
    L: { gap: 20, height: 20, labelX: 18 + (16 * 10) / 14, topY: 36 },
    XL: { gap: 26, height: 22, labelX: 20 + (18 * 10) / 14, topY: 42 },
  },
  CheckboxGroup: {
    S: { gap: 8, height: 16, labelX: 14 + (12 * 10) / 14, topY: 24 },
    M: { gap: 14, height: 18, labelX: 16 + (14 * 10) / 14, topY: 30 },
    L: { gap: 20, height: 20, labelX: 18 + (16 * 10) / 14, topY: 36 },
    XL: { gap: 26, height: 22, labelX: 20 + (18 * 10) / 14, topY: 42 },
  },
};

async function openGroup(
  owner: string,
  props: Record<string, string>,
  width = 300,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr251" as const,
        name: "ADR-251",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr251-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" },
      entries: [
        {
          kind: "node",
          id: "project:node:owner",
          definitionId: catalogPaletteDefinitionId(library, owner),
          children: [],
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              { kind: "set", value },
            ]),
          ),
          visual: {},
          sizing: { width: { kind: "set", value: width } },
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: ["project:node:owner"],
      newId: workspace.newId,
    }),
  );
  return workspace;
}

const CASES = ["RadioGroup", "CheckboxGroup"].flatMap((owner) =>
  ["S", "M", "L", "XL"].flatMap((size) =>
    ["vertical", "horizontal"].flatMap((orientation) =>
      ["top", "side"].map((labelPosition) => ({
        owner,
        size,
        orientation,
        labelPosition,
      })),
    ),
  ),
);

describe("ADR-251 RadioItems · CheckboxItems node", () => {
  // 2026-12-06 (D3 작은 값 차이 — S2 `CheckboxGroup.tsx` · `RadioGroup.tsx` horizontal
  // `flexWrap: 'wrap'`, `rowGap: '--field-gap'`, `columnGap: 16`): a horizontal group too narrow for
  // its items wraps them, the next line at the vertical items gap.
  it.each(
    ["RadioGroup", "CheckboxGroup"].flatMap((owner) =>
      ["S", "M", "L", "XL"].map((size) => ({ owner, size })),
    ),
  )("$owner $size horizontal in 60px wraps its items (row gap = --field-gap)", async ({ owner, size }) => {
    const workspace = await openGroup(owner, { size, orientation: "horizontal" }, 60);
    const root = workspace.root;
    const item = owner === "RadioGroup" ? "radio" : "checkbox";
    const group = [...root.layoutInputs.values()].find(
      (record) =>
        record.sourceId === "project:node:owner" &&
        record.bindingId === owner.toLowerCase(),
    )!;
    const wrapper = group.children
      .map((id) => root.layoutInputs.get(id)!)
      .find((record) => record.bindingId === `${item}items`)!;
    const geometry = root.getGeometry(wrapper.children);
    const [first, second] = wrapper.children.map((id) => geometry.get(id)!);
    expect(second.x).toBeCloseTo(first.x, 3);
    expect(second.y - (first.y + first.height)).toBeCloseTo(G0[owner][size].gap, 3);
  });

  it.each(CASES)(
    "$owner $size $orientation $labelPosition: the wrapper node lays the items out as G0",
    async ({ owner, size, orientation, labelPosition }) => {
      const workspace = await openGroup(owner, {
        size,
        orientation,
        labelPosition,
      });
      const root = workspace.root;
      const item = owner === "RadioGroup" ? "radio" : "checkbox";
      const wrapperBinding = `${item}items`;
      const group = [...root.layoutInputs.values()].find(
        (record) =>
          record.sourceId === "project:node:owner" &&
          record.bindingId === owner.toLowerCase(),
      )!;
      // Structure: the label row (S2 FieldLabel > Label — 2026-11-18) · wrapper under the group (then its hint parts, hidden at rest —
      // ADR-253), the items under the wrapper.
      const kids = group.children.map((id) => root.layoutInputs.get(id)!);
      expect(kids.map((record) => record.bindingId)).toEqual([
        "fieldlabel",
        wrapperBinding,
        "description",
        "fielderror",
      ]);
      const wrapper = kids[1];
      const items = wrapper.children.map((id) => root.layoutInputs.get(id)!);
      // An item's Label (the item's indicator node sits before it — 2026-10-04), in the item's RAC
      // button when it has one (ADR-256 Phase 3 — Checkbox = CheckboxField > CheckboxButton); its x
      // is then the button's plus its own (the button at the item's left).
      const rowOf = (record: (typeof items)[number]) =>
        record.children
          .map((id) => root.layoutInputs.get(id)!)
          .find((child) => child.bindingId === `${item}button`) ?? record;
      const labelOf = (record: (typeof items)[number]) =>
        rowOf(record)
          .children.map((id) => root.layoutInputs.get(id)!)
          .find((child) => child.bindingId === "label")!;
      expect(items.map((record) => record.bindingId)).toEqual([item, item]);
      // The group size reaches the wrapper and, through it, the items and their labels.
      expect(wrapper.props.size).toBe(size);
      for (const record of items) {
        expect(record.props.size).toBe(size);
        const label = labelOf(record);
        expect(label.props.size).toBe(size);
      }
      const geometry = root.getGeometry([
        wrapper.id,
        ...items.map((record) => record.id),
        ...items.map((record) => labelOf(record).id),
      ]);
      const box = geometry.get(wrapper.id)!;
      const [first, second] = items.map((record) => geometry.get(record.id)!);
      const g0 = G0[owner][size];
      // Items (relative to the wrapper) at the size's gap along the orientation.
      if (orientation === "vertical")
        expect(second.y - (first.y + first.height)).toBeCloseTo(g0.gap, 3);
      // (Horizontal items wrap when the row is too narrow — S2 `flexWrap: 'wrap'`; the side label's
      //  L · XL leave less than two items' width in 300: the next line at the vertical gap.)
      else if (second.y > first.y) {
        expect(second.x).toBeCloseTo(first.x, 3);
        expect(second.y - (first.y + first.height)).toBeCloseTo(g0.gap, 3);
      } else
        expect(second.x - (first.x + first.width)).toBeCloseTo(
          HORIZONTAL_ITEMS_GAP,
          3,
        );
      expect(first.height).toBeCloseTo(g0.height, 3);
      expect(geometry.get(labelOf(items[0]).id)!.x).toBeCloseTo(g0.labelX, 3);
      // The wrapper under the label (top) or beside it (side), as the composed part was.
      if (labelPosition === "top") {
        expect(box.x + first.x).toBeCloseTo(0, 3);
        expect(box.y + first.y).toBeCloseTo(g0.topY, 3);
      } else {
        const groupLabel = root.getGeometry([kids[0].id]).get(kids[0].id)!;
        expect(groupLabel.width).toBeLessThan(176);
        expect(box.x + first.x).toBeCloseTo(
          groupLabel.x +
            groupLabel.width +
            Number(COMPONENT_RULES_TABLE[owner].sizes[size].gap),
          3,
        );
        expect(box.y + first.y).toBeCloseTo(0, 3);
      }
      // DOM (G4): one wrapper div holding every item — the wrapper node's own element (ADR-256 Phase 3).
      const dom = [...root.domInputs.values()].find(
        (record) => record.sourceId === "project:node:owner",
      )!;
      const html = renderToStaticMarkup(renderCatalogDom(root, dom.id));
      const token = `${item}-items`;
      expect(html.match(new RegExp(`class="${token}"`, "g"))).toHaveLength(1);
      const inside = html.slice(html.indexOf(`class="${token}"`));
      const itemClass = `react-aria-${item === "radio" ? "Radio" : "Checkbox"}`;
      expect(
        inside.match(new RegExp(`class="${itemClass}"`, "g")) ?? [],
      ).toHaveLength(2);
      expect(html).toContain(
        `<div data-catalog-id="${wrapper.id}" class="${token}">`,
      );
      workspace.dispose();
    },
  );
});
