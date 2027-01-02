import type { ComponentRule } from "../../types/catalog-style.types";
import { tokenToCSSVar } from "@composition/rendering/renderers/utils/tokenResolver";
import { catalogGanttResizerSelectors } from "../document/resizableChrome";
import { GANTT_LINK, GANTT_SPOTLIGHT } from "./tableTimeline";

// ADR-334 — the Gantt root lays its parts out in a column (the old Gantt group template's layout,
// moved to its type's rule). It paints nothing; its size reaches the Toolbar and the Table.
const ganttBox = {
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
};

/**
 * Pointing at a task (`GANTT_SPOTLIGHT` — DOM interaction values, nothing of it in the Canvas):
 * `runtime/ganttSpotlight.ts` marks the task's bar and lines and the Table; a group's bar is no Button —
 * its row's RAC hover (no touch) and `:hover`.
 */
function ganttSpotlightSelectors() {
  const group = "{gantt-bar=summary}:hover";
  const table = "& {gantt-body}:not({gantt-dragging})";
  const on = `${table}:is({gantt-active}, :has(@Row{hovered} ${group}))`;
  const rest = { styles: { opacity: String(GANTT_SPOTLIGHT.rest) } };
  const width = `calc(var(--border-width-thin) * ${GANTT_LINK.litWidth})`;
  return {
    "& :is({gantt-bar}, {gantt-outside-label}, {gantt-row-key}, {gantt-baseline}, {gantt-link})":
      {
        styles: {
          transition: `opacity ${GANTT_SPOTLIGHT.duration}ms ease-out`,
        },
        reducedMotion: { transition: "none" },
      },
    [`${on} {gantt-bar}:not({gantt-lit}, ${group})`]: rest,
    [`${on} {gantt-bar}:not({gantt-lit}) + {gantt-outside-label}`]: rest,
    [`${on} @Row:not(:has({gantt-bar}{gantt-lit}, ${group})) :is({gantt-row-key}, {gantt-baseline})`]:
      rest,
    [`${on} {gantt-link}:not({gantt-lit})`]: {
      styles: { opacity: String(GANTT_SPOTLIGHT.restLink) },
    },
    [`${table} {gantt-link}{gantt-lit}`]: {
      styles: {
        color: tokenToCSSVar(GANTT_LINK.litColor),
        "--gantt-link": width,
      },
    },
  };
}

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
      rootSelectors: {
        ...catalogGanttResizerSelectors(),
        ...ganttSpotlightSelectors(),
      },
    },
  },
};
