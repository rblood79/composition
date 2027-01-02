/**
 * ADR-345 §4.1 (round 1 h8 · round 2 h13) — who reads a condition of a rule's trees. A condition is
 * allowed where every consumer of that tree can evaluate it; the validator (V3, Phase 2) and the gate
 * `adr345ConditionConsumers.static.test.ts` share this data.
 *
 * Judged by the real inputs, not the names: the Canvas paint input passes `isFocused` and
 * `inPopover` though both are `DOM_CONDITIONS` (`resolvers/paintConditions.ts`).
 */
import type { ComponentRule } from "../../types/catalog-style.types";
import { CATALOG_SHADOW_CONDITION_INPUTS } from "../runtime/rulePaint";
import {
  CATALOG_PAINT_CONDITION_INPUTS,
  DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES,
} from "./conditionInputs";
import {
  runningDesignSystemContract,
  type ConditionContract,
} from "./contract";
import { atStateRoute, stateValueIsConsumed } from "./stateConsumers";
import { stripRuleCopies } from "../rule/ruleCopies";
import {
  conditionTreeKeys,
  isConditionNode,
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

export { CATALOG_PAINT_CONDITION_INPUTS, DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES };

/**
 * A rule's variant paint branches on a condition the Canvas paint input never sets
 * (`<type>.<property>:<condition>`) — the default set's are `DEFAULT_SET_DOM_ONLY_PAINT_BRANCHES`; a
 * replacing rule may only keep its type's own (V3). One judgement for the gate and the validator.
 */
export function paintDomOnlyBranches(
  type: string,
  rule: Pick<ComponentRule, "variants">,
  contract: ConditionContract = runningDesignSystemContract(),
): string[] {
  const found = new Set<string>();
  for (const variant of Object.values(rule.variants ?? {}))
    for (const [property, tree] of Object.entries(variant.paint ?? {}))
      for (const key of conditionTreeKeys(tree as ConditionalValue<unknown>))
        if (
          key !== "default" &&
          !contract.paintInputs.includes(key) &&
          !contract.valueConditions.includes(key)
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
 * State trees do not use the paint evaluator. Most have a specific reader (disabled opacity,
 * in-popover radius, field quiet geometry, Button border, SideNav parts). Keep their existing
 * branch routes instead of granting every paint condition to every CSS property. A route includes
 * nesting and value names: moving `isDisabled` below `isSelected` also needs a new consumer.
 *
 * `catalogStateBoxShadow` is the general state-tree consumer. Root shadows and the owner-part
 * selector read by `catalogOwnerPartShadowTree` can add only the inputs it actually supplies.
 */
export { CATALOG_SHADOW_CONDITION_INPUTS };

function stateLeafRoutes(tree: unknown, route: string[] = []): string[][] {
  if (!isConditionNode(tree)) return [route];
  return Object.entries(tree).flatMap(([key, branch]) =>
    stateLeafRoutes(branch, [...route, key]),
  );
}

function stateConsumerIssues(
  type: string,
  path: string,
  tree: unknown,
  base: unknown,
  rule: ConditionTreesRule,
  contract: ConditionContract,
): RuleConditionIssue[] {
  const existing = new Set(
    stateLeafRoutes(base).map((route) => route.join(".")),
  );
  // An absent tree is not an unconditional default branch.
  if (base === undefined) existing.clear();
  const shadow =
    path === "structure.stateStyles.boxShadow" ||
    /^partStateStyles\.&% \.react-aria-[A-Za-z0-9]+\.boxShadow$/.test(path);
  const supportedShadowRoute = (route: readonly string[]) =>
    shadow &&
    route.every((key, index) =>
      index > 0 && route[index - 1] === "variant"
        ? true
        : key === "default" || contract.shadowInputs.includes(key),
    );
  const actual = new Map(
    (tree === undefined ? [] : stateLeafRoutes(tree)).map((route) => [
      route.join("."),
      route,
    ]),
  );
  const routes = new Map(
    [...existing].map((key) => [key, key ? key.split(".") : []]),
  );
  for (const [key, route] of actual) routes.set(key, route);
  return [...routes.values()]
    .filter((route) => {
      const key = route.join(".");
      const value = atStateRoute(tree, route);
      const before = atStateRoute(base, route);
      if (!actual.has(key)) {
        return (
          !supportedShadowRoute(route) &&
          !stateValueIsConsumed(type, path, route, rule, true, contract)
        );
      }
      if (existing.has(key) && JSON.stringify(value) === JSON.stringify(before))
        return false;
      return (
        !supportedShadowRoute(route) &&
        !stateValueIsConsumed(
          type,
          path,
          route,
          rule,
          existing.has(key),
          contract,
          value,
        )
      );
    })
    .map((route) => ({
      path,
      condition: route.join(".") || "default",
      reason:
        "this state property's Canvas consumer does not read this branch/value; retain the baseline value or match its shared source",
    }));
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
  contract: ConditionContract = runningDesignSystemContract(),
): RuleConditionIssue[] {
  const issues: RuleConditionIssue[] = [];
  // (ADR-348 — the trees are judged without the values the table derives: they are no author's key)
  rule = stripRuleCopies(type, rule);
  defaultRule = defaultRule && stripRuleCopies(type, defaultRule);
  const defaultTrees = new Map(
    defaultRule
      ? conditionTrees(defaultRule).map(([path, tree]) => [path, tree])
      : [],
  );
  const defaultCatalogNodePaths = new Set(
    (defaultRule ? conditionTrees(defaultRule) : [])
      .filter(([, tree]) =>
        conditionTreeKeys(tree as ConditionalValue<unknown>).has(
          "isCatalogNode",
        ),
      )
      .map(([path]) => path),
  );
  const trees = conditionTrees(rule);
  const present = new Set(trees.map(([path]) => path));
  if (defaultRule)
    for (const [path, , kind] of conditionTrees(defaultRule))
      if (kind === "state" && !present.has(path))
        trees.push([path, undefined, kind]);
  for (const [path, tree, kind] of trees) {
    if (kind === "state")
      issues.push(
        ...stateConsumerIssues(
          type,
          path,
          tree,
          defaultTrees.get(path),
          rule,
          contract,
        ),
      );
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
  const allowed = new Set(contract.domOnlyPaintBranches);
  for (const branch of paintDomOnlyBranches(type, rule, contract))
    if (!allowed.has(branch))
      issues.push({
        path: branch.slice(0, branch.lastIndexOf(":")),
        condition: branch.slice(branch.lastIndexOf(":") + 1),
        reason: "the Canvas paint input never sets it",
      });
  return issues;
}
