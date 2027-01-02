/**
 * ADR-345 §3 — the stored form (JSON) → the runtime form. `hydrateDesignSystem` validates first
 * (`validateDesignSystem`), then builds the final table: the default set's rules with the replaced
 * types swapped in whole. A replaced rule's `{ $length: form }` becomes the authoring helper's form and
 * `defineRuleLengthForms` turns it into a getter over the installed maps — the same getter the default
 * table's forms have, so the Canvas reads the active set's height × ratio after the theme install.
 *
 * One object per `<id>@<revision>`: the active-set switch refuses a second object under a key
 * (`setActiveDesignSystem`), and a rollback · a reload hydrates the same set again.
 */
import {
  defineRuleLengthForms,
  isFilledSizeKey,
  resolveToken,
  s2ControlPaddingY,
  type TokenRef,
} from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { deriveRuleCopies, NEUTRAL_SPELLING } from "../rule/ruleCopies";
import { registerNeutralRules } from "../connection/neutralRegistry";
import { designSystemKey } from "./active";
import { DEFAULT_NEUTRAL_RULE_TABLE } from "./defaultRuleTableSource";
import { defaultPairKeys, pairKey, ruleContrastPairs } from "./contrastPairs";
import {
  runningDesignSystemContract,
  storedDesignSystemContract,
} from "./contract";
import { requireWholeDefaultRuleTable } from "./defaultRuleTableSource";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import { connectRules, neutralRules } from "../connection/webSelectors";
import { restoreStoredRule } from "./storedRule";
import type {
  ActiveDesignSystem,
  DesignSystemDefinition,
  DesignSystemTokens,
} from "./types";
import {
  designSystemConnectionIssues,
  validateDesignSystem,
  type DesignSystemRejection,
} from "./validate";

export type HydrateResult =
  | { readonly ok: true; readonly set: ActiveDesignSystem }
  | {
      readonly ok: false;
      readonly rejections: readonly DesignSystemRejection[];
      /** The stored form is sound — this build has no place for what `rejections` names (ADR-359). */
      readonly unconnected?: true;
    };

const hydrated = new Map<string, { json: string; set: ActiveDesignSystem }>();

/**
 * ADR-345 §3.1 — a replaced rule's sizes state their control padding (`controlPaddingY`), so neither
 * consumer infers it from a number again: the stored `"center"` (a getter of the centring over the
 * installed maps — the readers that take a number), a number equal to the default rule's at a size
 * the default set centres (the same choice — the default rule of the document's contract version:
 * the running one may have moved since), else a stated length. A missing paddingY stays missing
 * (`validateDesignSystem` refuses it in the control shape).
 */
function stateControlPadding(
  type: string,
  sizes: Record<string, object> | undefined,
  defaultSize: string | undefined,
): void {
  const defaults = (
    storedDesignSystemContract().table as Record<
      string,
      { sizes?: Record<string, Record<string, unknown>> }
    >
  )[type]?.sizes;
  const rootName = defaultSize ?? "M";
  // (the default size first — a size that leaves paddingY out takes its choice, ADR-348)
  const names = Object.keys(sizes ?? {}).sort(
    (a, b) => Number(b === rootName) - Number(a === rootName),
  );
  const rootBlock = sizes?.[rootName] as Record<string, unknown> | undefined;
  const centre = (size: Record<string, unknown>) =>
    Object.defineProperty(size, "paddingY", {
      enumerable: true,
      configurable: false,
      get: () => s2ControlPaddingY(size) ?? 0,
    });
  for (const name of names) {
    const block = sizes![name]!;
    const size = block as Record<string, unknown>;
    if (!("paddingY" in size)) continue;
    if (isFilledSizeKey(block, "paddingY")) {
      // (left out: the default size's choice — a centring is this size's own, over its own height; a
      //  length is the default size's number)
      size.controlPaddingY =
        rootBlock?.controlPaddingY === "center" &&
        s2ControlPaddingY({ ...size, controlPaddingY: "center" }) !== undefined
          ? "center"
          : "explicit";
      if (size.controlPaddingY === "center") centre(size);
      continue;
    }
    const base = defaults?.[name];
    const centred =
      size.paddingY === "center" ||
      (base !== undefined &&
        s2ControlPaddingY(size) !== undefined &&
        s2ControlPaddingY(base) !== undefined &&
        size.paddingY === base.paddingY);
    if (!centred) {
      size.controlPaddingY = "explicit";
      continue;
    }
    size.controlPaddingY = "center";
    centre(size);
  }
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

function jsonOf(value: unknown): string | undefined {
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

export function hydrateDesignSystem(
  definition: unknown,
  options: { revision?: number } = {},
): HydrateResult {
  // (ADR-353 — the final table is the default table with the replaced rows: every row, or none)
  requireWholeDefaultRuleTable("hydrateDesignSystem");
  const revision = options.revision ?? 0;
  // (the same content under the same key passed the checks once — an edit · an undo · a Preview
  //   message that brings it again does not walk the rules again)
  const id = (definition as { id?: unknown } | null)?.id;
  if (typeof id === "string") {
    const hit = hydrated.get(designSystemKey({ id, revision }));
    if (hit && hit.json === jsonOf(definition))
      return { ok: true, set: hit.set };
  }
  const rejections = validateDesignSystem(definition);
  if (rejections.length > 0) return { ok: false, rejections };
  // (a published site has the running contract alone — asked once)
  const unconnected =
    storedDesignSystemContract() === runningDesignSystemContract()
      ? []
      : designSystemConnectionIssues(definition);
  if (unconnected.length > 0)
    return { ok: false, rejections: unconnected, unconnected: true };
  const stored = definition as DesignSystemDefinition;
  const key = designSystemKey({ id: stored.id, revision });
  const json = JSON.stringify(stored);
  const cached = hydrated.get(key);
  if (cached) {
    if (cached.json === json) return { ok: true, set: cached.set };
    return {
      ok: false,
      rejections: [
        {
          check: "shape",
          path: "id",
          message: `another content already hydrated as ${key} — raise its revision`,
        },
      ],
    };
  }
  // (Read in the neutral spelling, as the default table is; the set's own table spells it back.)
  const neutral = restoreStoredRule(neutralRules(stored.rules)) as Record<
    string,
    {
      sizes?: Record<string, object>;
      densities?: Record<string, object>;
      defaultSize?: string;
    }
  >;
  // (the getters read the installed maps — the active set's tokens after the theme install)
  defineRuleLengthForms(neutral, (ref: TokenRef) => resolveToken(ref));
  for (const [type, rule] of Object.entries(neutral)) {
    stateControlPadding(type, rule.sizes, rule.defaultSize);
    // (ADR-348 — the values another value says, built where the table is: both consumers read them)
    deriveRuleCopies(type, rule as Record<string, unknown>, NEUTRAL_SPELLING);
  }
  const replaced = connectRules(neutral);
  const table = Object.freeze({
    ...SPECTRUM2_DESIGN_SYSTEM.table,
    ...replaced,
  }) as unknown as Readonly<ComponentRulesTable>;
  const neutralTable = Object.freeze({
    ...DEFAULT_NEUTRAL_RULE_TABLE,
    ...neutral,
  }) as unknown as Readonly<ComponentRulesTable>;
  for (const rule of Object.values(neutral)) Object.freeze(rule);
  registerNeutralRules(table, neutralTable);
  // (the replaced rules' getters stay — freeze keeps accessor properties)
  for (const rule of Object.values(replaced)) Object.freeze(rule);
  const set: ActiveDesignSystem = Object.freeze({
    id: stored.id,
    revision,
    tokens: deepFreeze(
      JSON.parse(JSON.stringify(stored.tokens)),
    ) as DesignSystemTokens,
    table,
    replacedTypes: Object.freeze(
      new Set(Object.keys(replaced)),
    ) as ReadonlySet<string>,
    // (V5 — the replaced rules' (glyph · face) pairs: the theme resolver warns on them in the final
    //   maps, the generator side judges them in every color model's palette — `contrastChecks.ts`)
    contrastPairs: Object.freeze(
      Object.entries(replaced).flatMap(([type, rule]) =>
        ruleContrastPairs(type, rule as never)
          // (a pair the default table has is the default set's — judged by `adr302HubRules`)
          .filter((pair) => !defaultPairKeys().has(pairKey(pair)))
          .map((pair) => Object.freeze(pair)),
      ),
    ),
  });
  hydrated.set(key, { json, set });
  return { ok: true, set };
}
