/**
 * Whether the Preview gives a record's element a layer of its own — `will-change: transform`, what a
 * pressable control rests with (`rule/pressScale.ts`), or the containment a Color area · slider has.
 *
 * Chrome rounds such an element's origin to a whole device px and lays out its inside from there: the
 * fraction of its place does not reach its parts. A Card at 30.5 drew its text a px lower on the
 * Canvas, which carried the half px on (2026-12-30). Read from the rule the sheet is generated from.
 */
import type { CatalogConsumerNode } from "../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { evaluateConditionTree } from "../../../../../packages/shared/src/catalog/rule/conditionTree";
import { resolveComponentRule } from "../../../../../packages/shared/src/catalog/resolvers/resolveComponentRule";

const TRANSFORM = "transform";
/** Containment that starts a layer the same way (measured 2026-12-24; `layout` alone does not). */
const CONTAINED = "layout style";
/** The slots a bare RAC Button fills — the Button rule presses every other one. */
const BARE_BUTTON_SLOTS: ReadonlySet<unknown> = new Set([
  "chevron",
  "drag",
  "trigger",
]);
const BUTTON_TYPES: ReadonlySet<unknown> = new Set(["Button", "LinkButton"]);

export function catalogHasOwnLayer(node: CatalogConsumerNode): boolean {
  const type = node.ruleId;
  if (!type) return false;
  if (BUTTON_TYPES.has(type)) return !BARE_BUTTON_SLOTS.has(node.props.slot);
  const structure = resolveComponentRule(type)?.structure;
  if (structure?.composition?.containerStyles?.contain === CONTAINED)
    return true;
  const variant = node.derivedProps?.variant ?? node.props.variant;
  return (
    evaluateConditionTree(structure?.stateStyles?.willChange, {
      ...(typeof variant === "string" ? { variant } : {}),
      inPopover: node.derivedProps?._inPopover === true,
    }) === TRANSFORM
  );
}
