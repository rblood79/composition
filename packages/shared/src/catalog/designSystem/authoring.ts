/**
 * ADR-345 Phase 3 — authoring helpers for a stored-form design system set (the skill
 * `.claude/skills/design-system/SKILL.md` names them; the shadcn set and the skill's sample use them).
 *
 * A replaced rule is a copy of the default set's rule (without the values the table derives — `rule/ruleCopies.ts`) with the slots a set changes written over it. A copy
 * through JSON freezes the default rule's relative lengths (`ofHeight` · `em` · `centerPadding` getters)
 * into px — `derive` refuses a copy that still has one outside the slots the edit rewrote. Paint (the
 * colour roles) stays the default's: a set changes values and shapes, not the role derivation.
 */
import { isFilledSizeKey } from "@composition/rendering";
import { stripRuleCopies } from "../rule/ruleCopies";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { StoredComponentRule } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a rule is walked by key, not typed per type
export type Rule = Record<string, any>;
const TABLE = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, Rule>;

/** A fixed px length: desktop n px, touch × `--s2-scale` (the stored form of `scaled(n)`). */
export const px = (n: number) => ({ $length: { scaled: n } });

function lengthFormPaths(
  value: unknown,
  path: string[] = [],
  out: string[] = [],
): string[] {
  if (typeof value !== "object" || value === null) return out;
  for (const key of Object.keys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
    // (a key the size block reads from the rule's default size — ADR-348 — is not a frozen length)
    if (descriptor.get && isFilledSizeKey(value, key)) continue;
    if (descriptor.get) out.push([...path, key].join("."));
    else lengthFormPaths(descriptor.value, [...path, key], out);
  }
  return out;
}

/** Paths of the default rule's relative-length slots that `rule` did not write over (still a frozen number). */
export function unpatchedLengthForms(type: string, rule: unknown): string[] {
  return lengthFormPaths(TABLE[type]).filter((path) => {
    let at: unknown = rule;
    for (const key of path.split(".")) at = (at as Rule | undefined)?.[key];
    return !(typeof at === "object" && at !== null && "$length" in at);
  });
}

/** `type`'s default rule as a stored-form copy, `edit` applied; throws when a relative length stayed frozen. */
export function derive(
  type: string,
  edit: (rule: Rule) => void,
): StoredComponentRule {
  // (the authoring form: the copies the table derives are not part of what a set writes — ADR-348)
  const rule = JSON.parse(
    JSON.stringify(stripRuleCopies(type, TABLE[type])),
  ) as Rule;
  edit(rule);
  const stale = unpatchedLengthForms(type, rule);
  if (stale.length > 0)
    throw new Error(
      `${type}: relative lengths left frozen: ${stale.join(", ")}`,
    );
  return rule;
}

/** `type`'s default rule as a stored-form copy without the values the table derives (ADR-348) — no edit. */
export const storedRuleOf = (type: string): Rule =>
  JSON.parse(JSON.stringify(stripRuleCopies(type, TABLE[type]))) as Rule;
