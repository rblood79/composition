import type { TokenRef } from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { derivedFromActiveSet } from "../designSystem/active";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { evaluateConditionTree } from "./conditionTree";
import { isCssColorText } from "./cssColorText";

/** Read the Badge's bold fill, including semantic variants and theme-specific named hues. */
function readBadgeColors(
  table: Readonly<ComponentRulesTable>,
): ReadonlyMap<string, TokenRef> {
  const colors = new Map<string, TokenRef>();
  for (const [name, variant] of Object.entries(table.Badge!.variants)) {
    const fill = evaluateConditionTree(variant.paint.backgroundColor, {});
    if (typeof fill === "string" && fill.startsWith("{color."))
      colors.set(name, fill as TokenRef);
  }
  return colors;
}
/** The active set's Badge fills (ADR-345 — a set may change the fill, not the variant names). */
const badgeColors = derivedFromActiveSet(readBadgeColors);
let badgeColorNames: readonly string[] | undefined;
/**
 * The Badge's color names — D2 variant choices, the same in every set (V6). Read on the first call,
 * not at module load: a Publish document installs the Badge row with its scope (ADR-353 Phase 3 —
 * `scope/openedOrigins.ts` declares the read for the types that color with it).
 */
export function ganttBadgeColors(): readonly string[] {
  return (badgeColorNames ??= [
    ...readBadgeColors(SPECTRUM2_DESIGN_SYSTEM.table).keys(),
  ]);
}
/** A task without a color: the accent, as the EventCalendar's (2026-12-28 — shadcn.io `gantt-default`
 *  colors its tasks and keeps its groups gray; it was gray for both). */
export const GANTT_DEFAULT_COLOR = "accent";
const GANTT_GROUP_COLOR = "gray";
/** The done part lies over the base; a milestone is as strong as the two together, as the reference's. */
export const GANTT_BAR_OPACITY = {
  base: 0.2,
  progress: 0.4,
  milestone: 0.52,
} as const;

/**
 * A task's · an event's color: a Badge color name, a literal CSS color a collection holds
 * (`#cc0055`), else `fallback`. A value that is no color (a choice without one gives its stored
 * text, `transfer`) is as no value.
 */
export function ganttBarColor(
  value: string | undefined,
  resolve: (ref: TokenRef) => string,
  fallback = GANTT_DEFAULT_COLOR,
) {
  const colors = badgeColors();
  const token = value ? colors.get(value) : undefined;
  if (token) return resolve(token);
  return value && isCssColorText(value)
    ? value
    : resolve(colors.get(fallback)!);
}

/** A bar's color: the task's own, else its kind's. */
export const ganttBarColorOf = (
  bar: { kind: string; task: { color?: string } },
  resolve: (ref: TokenRef) => string,
) =>
  ganttBarColor(
    bar.task.color,
    resolve,
    bar.kind === "summary" ? GANTT_GROUP_COLOR : undefined,
  );
