/**
 * A stored rule (JSON) → the authoring form: every `{ $length: form }` slot becomes the authoring
 * helper's form, which `defineRuleLengthForms` then turns into a getter over the installed maps.
 * Shared by the stored design system set (`hydrate.ts` — ADR-345) and the rule rows a Publish
 * document installs (`scope/scopedRuleTableSource.ts` — ADR-353).
 */
import {
  centerPadding,
  em,
  ofHeight,
  scaled,
  type RuleLengthForm,
} from "@composition/rendering";

/** A stored value that was `undefined` in the table (JSON drops the key — ADR-353). */
export const STORED_UNDEFINED = "$undefined";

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

/**
 * A deep copy of a stored rule, its `$length` slots as authoring forms. With `sentinel` (the build's
 * own rows — never a project's stored set) a `{ $undefined: true }` slot is `undefined` again.
 */
export function restoreStoredRule(value: unknown, sentinel = false): unknown {
  if (Array.isArray(value))
    return value.map((item) => restoreStoredRule(item, sentinel));
  if (typeof value !== "object" || value === null) return value;
  const record = value as Record<string, unknown>;
  if ("$length" in record) return lengthForm(record.$length as RuleLengthForm);
  if (sentinel && STORED_UNDEFINED in record) return undefined;
  return Object.fromEntries(
    Object.entries(record).map(([key, item]) => [
      key,
      restoreStoredRule(item, sentinel),
    ]),
  );
}
