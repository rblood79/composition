import type { ComponentRule } from "../../types/catalog-style.types";
import { catalogGanttResizerSelectors } from "../document/resizableChrome";

// ADR-334 — the Gantt root lays its parts out in a column (the old Gantt group template's layout,
// moved to its type's rule). It paints nothing; its size reaches the Toolbar and the Table.
const ganttBox = {
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
};

export const GANTT_RULE: ComponentRule = {
  defaultVariant: "default",
  defaultSize: "M",
  variants: { default: { paint: {} } },
  sizes: Object.fromEntries(
    ["S", "M", "L", "XL"].map((key) => [
      key,
      { height: 0, borderRadius: "{radius.none}" },
    ]),
  ),
  containerStyles: ganttBox,
  structure: {
    archetype: "container",
    element: "div",
    containerStyles: ganttBox,
    // (Its list boundary handle — Line · Pill, `handleVariant`: DOM interaction values, the Canvas
    //  draws the pill's rest shape — `tableTimelineShapes.ts`.)
    composition: {
      delegation: [],
      rootSelectors: catalogGanttResizerSelectors(),
    },
  },
};
