import type { TokenRef } from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { derivedFromActiveSet } from "../designSystem/active";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { evaluateConditionTree } from "./conditionTree";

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
export const GANTT_DEFAULT_COLOR = "gray";
export const GANTT_BAR_OPACITY = {
  base: 0.2,
  progress: 0.4,
  // The line that ends an unfinished progress fill (ReUI `border-e …/65`).
  progressEdge: 0.65,
  milestone: 0.8,
} as const;

export function ganttBarColor(
  value: string | undefined,
  resolve: (ref: TokenRef) => string,
) {
  const name = value || GANTT_DEFAULT_COLOR;
  const token = badgeColors().get(name);
  // Collections can already contain literal CSS colors such as #cc0055.
  return token ? resolve(token) : name;
}
