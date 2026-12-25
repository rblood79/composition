/**
 * ADR-345 V5 · ADR-302 G3 — the (glyph · face) pairs of a rule's paint: a variant's `paint.color` and
 * `paint.backgroundColor` condition trees evaluated under the same condition set (ADR-297 — the
 * evaluator the Canvas `resolveCatalogPaint` and the generated CSS read). Both values `{color.*}` = a
 * pair. Out: disabled (WCAG 1.4.3 exception), staticColor (over an image — the face is outside the
 * theme), a transparent face (the glyph stands on its parent — the layer check judges it).
 *
 * Where a glyph stands is the rule's data (`contrastFace` — ADR-348): its own `backgroundColor`
 * (`own`, the absent value), the layer that holds the component (`container` — a label beside its
 * face), or nowhere (`none` — a leaf that draws no glyph). A glyph color that is not a `{color.*}`
 * token has no role to judge, so `ruleForegroundIssues` names it for V5 to refuse.
 *
 * No generator and no palette here: `hydrateDesignSystem` takes a set's pairs from its replaced rules
 * (`ActiveDesignSystem.contrastPairs`), the theme resolver warns on them, and the contrast judgement
 * (`contrastChecks.ts`) reads every color model's palette.
 */
import type { ComponentRule } from "../../types/catalog-style.types";
import { CATALOG_LAYER_ROLES } from "../runtime/containerLayer";
import {
  evaluateConditionTree,
  isConditionNode,
  isValueCondition,
  type ConditionSet,
} from "../rule/conditionTree";
import {
  defaultRuleTableEpoch,
  requireWholeDefaultRuleTable,
} from "./defaultRuleTableSource";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ContrastPair } from "./types";

const SKIP_FLAGS = new Set(["isDisabled", "isStaticColor", "forcedColors"]);
const SKIP_VALUES = new Set(["staticColor"]);

function collect(
  tree: unknown,
  flags: Set<string>,
  values: Map<string, Set<string>>,
): void {
  if (!isConditionNode(tree)) return;
  for (const [key, child] of Object.entries(tree)) {
    if (key === "default" || key === "domOnly") {
      if (key === "default") collect(child, flags, values);
      continue;
    }
    if (isValueCondition(key)) {
      if (SKIP_VALUES.has(key) || !isConditionNode(child)) continue;
      const set = values.get(key) ?? new Set<string>();
      for (const [value, sub] of Object.entries(child)) {
        set.add(value);
        collect(sub, flags, values);
      }
      values.set(key, set);
      continue;
    }
    if (!SKIP_FLAGS.has(key)) flags.add(key);
    collect(child, flags, values);
  }
}

function combos(
  flags: readonly string[],
  values: ReadonlyMap<string, ReadonlySet<string>>,
): ConditionSet[] {
  let out: Record<string, boolean | string>[] = [{}];
  for (const flag of flags)
    out = out.flatMap((c) => [c, { ...c, [flag]: true }]);
  for (const [key, options] of values)
    out = out.flatMap((c) => [
      c,
      ...[...options].map((v) => ({ ...c, [key]: v })),
    ]);
  return out as ConditionSet[];
}

const TOKEN = /^\{color\.([a-z0-9-]+)\}$/;

/** ADR-303 — the layers a `{color.container}` face can be (pasteboard holds no components — Hub). */
const CONTAINER_LAYERS = CATALOG_LAYER_ROLES.filter(
  (role) => role !== "pasteboard",
);

type PairRule = Pick<ComponentRule, "variants" | "contrastFace">;
type VariantPaint = { paint?: Record<string, unknown> };

/** A rule's variants as (name · paint), the shape both readers below walk. */
const variantsOf = (rule: PairRule) =>
  Object.entries((rule.variants ?? {}) as Record<string, VariantPaint>);

/** The condition sets a variant's `color` (and `backgroundColor`, if given) can meet — one pass. */
function conditionSets(...trees: unknown[]): ConditionSet[] {
  const flags = new Set<string>();
  const values = new Map<string, Set<string>>();
  for (const tree of trees) collect(tree, flags, values);
  return combos([...flags], values);
}

const evaluated = (tree: unknown, conditions: ConditionSet) =>
  String(evaluateConditionTree(tree as never, conditions) ?? "");

/**
 * A rule's pairs, one per (glyph · face) — the first condition set that meets it names the state
 * (`variant` + the conditions as JSON). Role names, not values: the judgement resolves each model.
 * `container` pairs the glyph with every layer a component can stand on (ADR-303), `none` has none.
 */
export function ruleContrastPairs(
  type: string,
  rule: PairRule,
): ContrastPair[] {
  const face = rule.contrastFace ?? "own";
  if (face === "none") return [];
  const out = new Map<string, ContrastPair>();
  for (const [variant, spec] of variantsOf(rule)) {
    const color = spec.paint?.color;
    const background = spec.paint?.backgroundColor;
    if (!color) continue;
    // 그림 칠 (premium · genai 그라데이션) 이 보이는 면이면 바탕 색은 보이지 않는다
    if (face === "own" && (!background || spec.paint?.backgroundImage))
      continue;
    for (const conditions of conditionSets(
      color,
      face === "own" ? background : undefined,
    )) {
      const fg = TOKEN.exec(evaluated(color, conditions))?.[1];
      const bg =
        face === "own"
          ? TOKEN.exec(evaluated(background, conditions))?.[1]
          : "container";
      if (!fg || !bg || bg === "transparent") continue;
      // ADR-303: `{color.container}` is whichever layer holds it — the pair stands on each layer.
      for (const faceRole of bg === "container" ? CONTAINER_LAYERS : [bg]) {
        const key = pairKey({ foreground: fg, background: faceRole });
        if (!out.has(key))
          out.set(key, {
            type,
            state: `${variant} ${JSON.stringify(conditions)}`,
            foreground: fg,
            background: faceRole,
          });
      }
    }
  }
  return [...out.values()];
}

/**
 * The active glyph colors of a rule that are not `{color.*}` tokens (`transparent` · `currentColor` ·
 * a named color) — a pair needs the role, so these would pass V5 unjudged. Disabled · `staticColor` ·
 * `forcedColors` (the system colors) are the branches the pairs leave out as well. `none` draws no
 * glyph and is not read.
 */
export function ruleForegroundIssues(
  rule: PairRule,
): { variant: string; state: string; value: string }[] {
  if (rule.contrastFace === "none") return [];
  const out: { variant: string; state: string; value: string }[] = [];
  for (const [variant, spec] of variantsOf(rule)) {
    const color = spec.paint?.color;
    if (!color) continue;
    const seen = new Set<string>();
    for (const conditions of conditionSets(color)) {
      const value = evaluated(color, conditions);
      if (!value || TOKEN.test(value) || seen.has(value)) continue;
      seen.add(value);
      out.push({ variant, state: JSON.stringify(conditions), value });
    }
  }
  return out;
}

/** Every pair of a table's rules (`types` = only those), one per (glyph · face) across the table. */
export function tableContrastPairs(
  table: Readonly<Record<string, PairRule>>,
  types: Iterable<string> = Object.keys(table),
): ContrastPair[] {
  const out = new Map<string, ContrastPair>();
  for (const type of types) {
    const rule = table[type];
    if (!rule) continue;
    for (const pair of ruleContrastPairs(type, rule)) {
      const key = pairKey(pair);
      if (!out.has(key)) out.set(key, pair);
    }
  }
  return [...out.values()];
}

/** One (glyph role | face role) pair's identity. */
export function pairKey(pair: Pick<ContrastPair, "foreground" | "background">) {
  return `${pair.foreground}|${pair.background}`;
}

let defaultPairs: ReadonlySet<string> | undefined;
/** The table the pairs were read from (ADR-353 — a Publish tab installs rows). */
let defaultPairsEpoch = -1;
/** The pairs of the default table — a set keeps only the new ones (V5 · hydrate). */
export function defaultPairKeys(): ReadonlySet<string> {
  if (!defaultPairs || defaultPairsEpoch !== defaultRuleTableEpoch()) {
    requireWholeDefaultRuleTable("defaultPairKeys");
    defaultPairsEpoch = defaultRuleTableEpoch();
    defaultPairs = new Set(
      tableContrastPairs(SPECTRUM2_DESIGN_SYSTEM.table).map(pairKey),
    );
  }
  return defaultPairs;
}
