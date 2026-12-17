// The ColorSwatchPicker origin's templates (ADR-256 Phase 5b — each item a ColorSwatchPickerItem
// holding a ColorSwatch instance): one item per shared Accent preset used by Chart series.
// Adding a preset also adds a swatch (사용자 결정 2026-12-17).
import { CHART_CATEGORICAL_HEX } from "@composition/rendering";
import type { LibraryTemplateNode } from "./types";

/** A ColorSwatch item's key is its color, compared upper-cased. */
export const SWATCH_COLORS: readonly string[] = CHART_CATEGORICAL_HEX.map(
  (hex) => hex.toUpperCase(),
);

const PICKER = "lib:template:component-colorswatchpicker";
const itemId = (index: number) => `${PICKER}__${index + 1}` as const;

export const COLOR_SWATCH_PICKER_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: PICKER,
    definitionId: "lib:definition:type-ColorSwatchPicker",
    slot: { name: "Swatches", required: false },
    children: SWATCH_COLORS.map((_, index) => itemId(index)),
    props: {},
    visual: {},
    layout: { display: "flex", flexDirection: "row", flexWrap: "wrap" },
  },
  ...SWATCH_COLORS.flatMap((color, index): LibraryTemplateNode[] => [
    {
      id: itemId(index),
      definitionId: "lib:definition:type-ColorSwatchPickerItem",
      children: [`${itemId(index)}__swatch`],
      props: { color },
      visual: {},
    },
    {
      id: `${itemId(index)}__swatch`,
      definitionId: "lib:definition:origin-component-colorswatch",
      children: [],
      props: {},
      visual: {},
    },
  ]),
];
