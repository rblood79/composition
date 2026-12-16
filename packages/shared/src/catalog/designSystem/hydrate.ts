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
  centerPadding,
  defineRuleLengthForms,
  em,
  isFilledSizeKey,
  ofHeight,
  resolveToken,
  s2ControlPaddingY,
  scaled,
  type RuleLengthForm,
  type TokenRef,
} from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { deriveRuleCopies } from "../rule/ruleCopies";
import { designSystemKey } from "./active";
import { defaultPairKeys, pairKey, ruleContrastPairs } from "./contrastPairs";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type {
  ActiveDesignSystem,
  DesignSystemDefinition,
  DesignSystemTokens,
} from "./types";
import { validateDesignSystem, type DesignSystemRejection } from "./validate";

export type HydrateResult =
  | { readonly ok: true; readonly set: ActiveDesignSystem }
  | {
      readonly ok: false;
      readonly rejections: readonly DesignSystemRejection[];
    };

const hydrated = new Map<string, { json: string; set: ActiveDesignSystem }>();

/** The authoring helper's form for a stored `$length` (validated: one of the four). */
function lengthForm(form: RuleLengthForm): number {
  if ("ofHeight" in form) return ofHeight(form.ofHeight[0], form.ofHeight[1]);
  if ("scaled" in form) return scaled(form.scaled);
  if ("center" in form)
    return centerPadding(form.center.height, form.center.font);
  return em(
    form.em[0],
    form.em[1],
    form.touch ? [form.touch.em[0], form.touch.em[1]] : undefined,
  );
}

/** A deep copy of a stored rule, its `$length` slots as authoring forms. */
function restore(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(restore);
  if (typeof value !== "object" || value === null) return value;
  const record = value as Record<string, unknown>;
  if ("$length" in record) return lengthForm(record.$length as RuleLengthForm);
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [key, restore(item)]),
  );
}

/**
 * ADR-345 §3.1 — a replaced rule's sizes state their control padding (`controlPaddingY`), so neither
 * consumer infers it from a number again: the stored `"center"` (a getter of the centring over the
 * installed maps — the readers that take a number), a number equal to the default rule's at a size
 * the default set centres (the same choice), else a stated length. A missing paddingY stays missing
 * (`validateDesignSystem` refuses it in the control shape).
 */
function stateControlPadding(
  type: string,
  sizes: Record<string, object> | undefined,
  defaultSize: string | undefined,
): void {
  const defaults = (
    SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<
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
  const replaced = restore(stored.rules) as Record<
    string,
    {
      sizes?: Record<string, object>;
      densities?: Record<string, object>;
      defaultSize?: string;
    }
  >;
  // (the getters read the installed maps — the active set's tokens after the theme install)
  defineRuleLengthForms(replaced, (ref: TokenRef) => resolveToken(ref));
  for (const [type, rule] of Object.entries(replaced)) {
    stateControlPadding(type, rule.sizes, rule.defaultSize);
    // (ADR-348 — the values another value says, built where the table is: both consumers read them)
    deriveRuleCopies(type, rule as Record<string, unknown>);
  }
  const table = Object.freeze({
    ...SPECTRUM2_DESIGN_SYSTEM.table,
    ...replaced,
  }) as unknown as Readonly<ComponentRulesTable>;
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
