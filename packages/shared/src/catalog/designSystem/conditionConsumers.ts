/**
 * ADR-345 §4.1 (round 1 h8 · round 2 h13) — who reads a condition of a rule's trees. A condition is
 * allowed where every consumer of that tree can evaluate it; the validator (V3, Phase 2) and the gate
 * `adr345ConditionConsumers.static.test.ts` share this data.
 *
 * Judged by the real inputs, not the names: the Canvas paint input passes `isFocused` and
 * `inPopover` though both are `DOM_CONDITIONS` (`resolvers/paintConditions.ts`).
 */
import type { ComponentRule } from "../../types/catalog-style.types";
import {
  conditionTreeKeys,
  VALUE_CONDITIONS,
  type ConditionalValue,
  type DomCondition,
} from "../rule/conditionTree";

/** `DOM_CONDITIONS` in two classes (§4.1 table) — exhaustive, no overlap. */
export const DOM_CONDITION_CLASSES: Readonly<
  Record<"transient" | "resting", readonly DomCondition[]>
> = {
  // A moment or an environment — the Canvas draws a resting document.
  transient: [
    "isFocused",
    "isFocusWithin",
    "isDropTarget",
    "isAutofilled",
    "forcedColors",
    "isDragging",
  ],
  // True at rest too — both consumers must judge the same state.
  resting: [
    "isEmpty",
    "inPopover",
    "isDialogTrigger",
    "isCatalogNode",
    "isLink",
    "isIndeterminate",
    "isToday",
    "isUnavailable",
    "isSelectionStart",
    "isSelectionEnd",
  ],
};

/**
 * The conditions the Canvas evaluates a variant's paint tree with (`catalogPaintConditions`). The
 * gate compares this with what the function really returns.
 */
export const CATALOG_PAINT_CONDITION_INPUTS: readonly string[] = [
  "fillStyle",
  "inPopover",
  "isCollapsed",
  "isCurrent",
  "isDisabled",
  "isEmphasized",
  "isExpanded",
  "isFocusVisible",
  "isFocused",
  "isHovered",
  "isInvalid",
  "isPicker",
  "isPressed",
  "isQuiet",
  "isSearchFieldPart",
  "isSelected",
  "size",
];

/**
 * The default set's variant paint branches on a condition the Canvas paint input never sets
 * (`<type>.<property>:<condition>`): forced colors (no such mode on the Canvas), Checkbox's
 * indeterminate (the Canvas draws it as selected — `runtime/rulePaint.ts`), a field's focus-within.
 * The Canvas passes these branches as false. A replacing rule may not add one (V3).
 */
export const DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES: readonly string[] = [
  "ActionButton.backgroundColor:forcedColors",
  "ActionButton.color:forcedColors",
  "Button.backgroundColor:forcedColors",
  "Button.backgroundImage:forcedColors",
  "Button.borderColor:forcedColors",
  "Button.color:forcedColors",
  "Checkbox.backgroundColor:isIndeterminate",
  "Checkbox.borderColor:isIndeterminate",
  "DateInput.borderColor:isFocusWithin",
  "Input.borderColor:isFocusWithin",
  "LinkButton.backgroundColor:forcedColors",
  "LinkButton.backgroundImage:forcedColors",
  "LinkButton.borderColor:forcedColors",
  "LinkButton.color:forcedColors",
  "SliderFill.backgroundColor:forcedColors",
  "SliderTrackBar.backgroundColor:forcedColors",
  "ToggleButton.backgroundColor:forcedColors",
  "ToggleButton.color:forcedColors",
];

const CANVAS_PAINT_INPUTS: ReadonlySet<string> = new Set(
  CATALOG_PAINT_CONDITION_INPUTS,
);
const VALUE_KEYS: ReadonlySet<string> = new Set(VALUE_CONDITIONS);

/**
 * A rule's variant paint branches on a condition the Canvas paint input never sets
 * (`<type>.<property>:<condition>`) — the default set's are `DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES`; a
 * replacing rule may only keep its type's own (V3). One judgement for the gate and the validator.
 */
export function paintDomOnlyBranches(
  type: string,
  rule: Pick<ComponentRule, "variants">,
): string[] {
  const found = new Set<string>();
  for (const variant of Object.values(rule.variants ?? {}))
    for (const [property, tree] of Object.entries(variant.paint ?? {}))
      for (const key of conditionTreeKeys(tree as ConditionalValue<unknown>))
        if (
          key !== "default" &&
          !CANVAS_PAINT_INPUTS.has(key) &&
          !VALUE_KEYS.has(key)
        )
          found.add(`${type}.${property}:${key}`);
  return [...found].sort();
}

/** A condition a replacing rule's trees may not use, and where (V3 — §4.1 · §6.1 row 6). */
export interface RuleConditionIssue {
  readonly path: string;
  readonly condition: string;
  readonly reason: string;
}

type ConditionTreesRule = Pick<
  ComponentRule,
  "variants" | "partStateStyles"
> & {
  structure?: { stateStyles?: Readonly<Record<string, unknown>> };
};

/** Every condition tree of a rule by path (`variants.<v>.paint.<p>` · `structure.stateStyles.<p>` · `partStateStyles.<s>.<p>`). */
function conditionTrees(
  rule: ConditionTreesRule,
): [path: string, tree: unknown, kind: "paint" | "state"][] {
  const out: [string, unknown, "paint" | "state"][] = [];
  for (const [name, variant] of Object.entries(rule.variants ?? {}))
    for (const [property, tree] of Object.entries(variant.paint ?? {}))
      out.push([`variants.${name}.paint.${property}`, tree, "paint"]);
  for (const [property, tree] of Object.entries(
    rule.structure?.stateStyles ?? {},
  ))
    out.push([`structure.stateStyles.${property}`, tree, "state"]);
  for (const [selector, trees] of Object.entries(rule.partStateStyles ?? {}))
    for (const [property, tree] of Object.entries(trees ?? {}))
      out.push([`partStateStyles.${selector}.${property}`, tree, "state"]);
  return out;
}

/**
 * The trees of a replacing rule against their consumers (§4.1 · §6.1 row 6):
 * - a variant's paint is picked by the outer variant — an inner `variant` branch has no consumer;
 * - `isCatalogNode` (a document node, not a Builder widget) is no state of a drawn record: a paint or a
 *   shadow (`boxShadow` — the Canvas paints the owner's shadow, `rulePaint.ts`) may not branch on it;
 *   another DOM-only tree may only where the default rule of the type has the same branch (ListBox's
 *   control height);
 * - the paint · state · part trees compile without a touch media query (`compileConditionTree` throws
 *   `CONDITION_TREE_TOUCH_MEDIA_REQUIRED`) — a `touch` branch there is refused (a device token or an
 *   `em` touch factor is the way);
 * - a paint branch on a condition the Canvas never sets is allowed only where the default set has it.
 */
export function ruleConditionIssues(
  type: string,
  rule: ConditionTreesRule,
  defaultRule?: ConditionTreesRule,
): RuleConditionIssue[] {
  const issues: RuleConditionIssue[] = [];
  const defaultCatalogNodePaths = new Set(
    (defaultRule ? conditionTrees(defaultRule) : [])
      .filter(([, tree]) =>
        conditionTreeKeys(tree as ConditionalValue<unknown>).has(
          "isCatalogNode",
        ),
      )
      .map(([path]) => path),
  );
  for (const [path, tree, kind] of conditionTrees(rule)) {
    const keys = conditionTreeKeys(tree as ConditionalValue<unknown>);
    if (kind === "paint" && keys.has("variant"))
      issues.push({
        path,
        condition: "variant",
        reason: "an inner variant branch — the outer variant picks the paint",
      });
    if (
      keys.has("isCatalogNode") &&
      (kind === "paint" ||
        path.endsWith(".boxShadow") ||
        !defaultCatalogNodePaths.has(path))
    )
      issues.push({
        path,
        condition: "isCatalogNode",
        reason: "not a state of a drawn record",
      });
    if (keys.has("touch"))
      issues.push({
        path,
        condition: "touch",
        reason: "this tree compiles without a touch media query",
      });
  }
  const allowed = new Set(DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES);
  for (const branch of paintDomOnlyBranches(type, rule))
    if (!allowed.has(branch))
      issues.push({
        path: branch.slice(0, branch.lastIndexOf(":")),
        condition: branch.slice(branch.lastIndexOf(":") + 1),
        reason: "the Canvas paint input never sets it",
      });
  return issues;
}
