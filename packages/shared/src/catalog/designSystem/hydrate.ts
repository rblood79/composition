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
  ofHeight,
  resolveToken,
  scaled,
  type RuleLengthForm,
  type TokenRef,
} from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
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

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const item of Object.values(value)) deepFreeze(item);
  }
  return value;
}

export function hydrateDesignSystem(
  definition: unknown,
  options: { revision?: number } = {},
): HydrateResult {
  const rejections = validateDesignSystem(definition);
  if (rejections.length > 0) return { ok: false, rejections };
  const stored = definition as DesignSystemDefinition;
  const revision = options.revision ?? 0;
  const key = `${stored.id}@${revision}`;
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
    { sizes?: Record<string, object>; densities?: Record<string, object> }
  >;
  // (the getters read the installed maps — the active set's tokens after the theme install)
  defineRuleLengthForms(replaced, (ref: TokenRef) => resolveToken(ref));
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
    // (V5 — the contrast pairs come with the generator-side checks, 2b)
    contrastPairs: Object.freeze([]),
  });
  hydrated.set(key, { json, set });
  return { ok: true, set };
}
