import type { TokenRef } from "@composition/rendering";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { evaluateConditionTree } from "./conditionTree";

/** Read the Badge's bold fill, including semantic variants and theme-specific named hues. */
const badgeColors = new Map<string, TokenRef>();
for (const [name, variant] of Object.entries(
  COMPONENT_RULES_TABLE.Badge!.variants,
)) {
  const fill = evaluateConditionTree(variant.paint.backgroundColor, {});
  if (typeof fill === "string" && fill.startsWith("{color."))
    badgeColors.set(name, fill as TokenRef);
}
export const ganttBadgeColors = [...badgeColors.keys()];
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
  const token = badgeColors.get(name);
  // Collections can already contain literal CSS colors such as #cc0055.
  return token ? resolve(token) : name;
}
