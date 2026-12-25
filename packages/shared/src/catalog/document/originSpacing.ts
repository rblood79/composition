/**
 * ADR-345 — the spacing of a library origin's template nodes is a rule value, not a template value.
 *
 * A value a template node states wins over every rule (it is the node's own declaration), so a design
 * system set could not move it. The owner type's rule states it instead (`originSpacing[<template>][<key>]`)
 * and the library build writes it onto that node, read from the set the library is built for: the default
 * table holds the default values. Only the active set's rule is read, so a rule a set replaces restates every
 * entry it keeps (a copy of the default rule does): a px number, or a unit length `{length.size.unit*n/1}` —
 * then the DOM writes the device formula beside the px.
 *
 * `rowGap` · `columnGap` · `marginTop` are layout text; every other key is a visual value.
 */
import { activeComponentRulesTable } from "../designSystem/active";
import { LIBRARY_LENGTH_STEPS, libraryTokenId } from "./libraryTokenScale";
import { readThemeTokenValue } from "./themedToken";
import type { LayoutTokenUses, LibraryTemplateNode, TokenUse } from "./types";

const LAYOUT_KEYS: ReadonlySet<string> = new Set([
  "rowGap",
  "columnGap",
  "marginTop",
]);

/** A set states a length as a unit length of the library's scale (`LIBRARY_LENGTH_STEPS`). */
const UNIT_LENGTH = /^\{length\.size\.unit\*(\d+)\/1\}$/;

function unitLength(value: string, at: string, theme: "light" | "dark") {
  const steps = Number(UNIT_LENGTH.exec(value)?.[1] ?? Number.NaN);
  const ref = value as `{${string}}`;
  const px = readThemeTokenValue(ref, "number", theme);
  if (!(steps <= LIBRARY_LENGTH_STEPS) || typeof px !== "number")
    throw new Error(`ORIGIN_SPACING_LENGTH:${at}:${value}`);
  return { use: { kind: "token", tokenId: libraryTokenId(ref) } as const, px };
}

/**
 * `lib:template:<key>` → the values its owner rules of the active set state. With `owners` (ADR-353
 * — a scoped library) only those types' rules are read: a template's owner stands in its tree, so
 * the scope that holds the template holds the owner.
 */
function originSpacing(
  owners?: Iterable<string>,
): Map<string, Record<string, number | string>> {
  const out = new Map<string, Record<string, number | string>>();
  const table = activeComponentRulesTable() as Record<
    string,
    { originSpacing?: Record<string, Record<string, number | string>> }
  >;
  const rules = owners
    ? [...owners].flatMap((type) => (table[type] ? [table[type]] : []))
    : Object.values(table);
  for (const rule of rules)
    for (const [key, values] of Object.entries(rule.originSpacing ?? {}))
      out.set(`lib:template:${key}`, {
        ...out.get(`lib:template:${key}`),
        ...values,
      });
  return out;
}

export function withOriginSpacing<T extends LibraryTemplateNode>(
  templates: readonly T[],
  theme: "light" | "dark",
  /** ADR-353 — a scoped library: the owner types to read; a rule may name a template out of it. */
  owners?: Iterable<string>,
): T[] {
  const slots = originSpacing(owners);
  const out = templates.map((template) => {
    const values = slots.get(template.id);
    if (!values) return template;
    slots.delete(template.id);
    const visual: Record<string, unknown> = { ...template.visual };
    const layout: Record<string, string> = { ...template.layout };
    const layoutTokens: Record<string, TokenUse> = {};
    for (const [key, value] of Object.entries(values)) {
      // (one place states it: the rule)
      if (key in visual || key in layout)
        throw new Error(`ORIGIN_SPACING_STATED_TWICE:${template.id}:${key}`);
      const read =
        typeof value === "string"
          ? unitLength(value, `${template.id}:${key}`, theme)
          : undefined;
      if (LAYOUT_KEYS.has(key)) {
        layout[key] = `${read ? read.px : value}px`;
        if (read) layoutTokens[key] = read.use;
      } else visual[key] = read ? read.use : value;
    }
    return {
      ...template,
      visual: visual as T["visual"],
      ...(Object.keys(layout).length ? { layout } : {}),
      ...(Object.keys(layoutTokens).length
        ? { layoutTokens: layoutTokens as LayoutTokenUses }
        : {}),
    };
  });
  // (the whole library holds every template a rule names; a scope holds the ones it needs)
  if (slots.size && !owners)
    throw new Error(`ORIGIN_SPACING_NO_TEMPLATE:${[...slots.keys()].join()}`);
  return out;
}

/**
 * A template node's layout as node writes: a token on a layout field a node can write one on
 * (`rowGap` · `columnGap`) stays the token, so a copy of the template keeps the device formula.
 */
export function templateLayoutWrites(
  template: LibraryTemplateNode,
): Record<string, string | TokenUse> {
  const { rowGap, columnGap } = template.layoutTokens ?? {};
  return {
    ...template.layout,
    ...(rowGap ? { rowGap } : {}),
    ...(columnGap ? { columnGap } : {}),
  };
}
