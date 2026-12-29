import type { ComponentRule } from "../../types/catalog-style.types";

/**
 * What a rule's words take from their parent by CSS inheritance (`ComponentRule.inheritsFont`) — the one
 * reading the CSS generator, the library's defaults and the Canvas share: a rule value the generated sheet
 * does not write is not the DOM's.
 */
type InheritingRule = Pick<ComponentRule, "inheritsFont"> | undefined;

/** The size and line height are the parent's (S2 `Text` · `Heading`). */
export const ruleInheritsFontSize = (rule: InheritingRule): boolean =>
  rule?.inheritsFont === "font" || rule?.inheritsFont === "size";

/** The weight is the parent's (S2 `Text`; a value · status · day the rule draws at its own size). */
export const ruleInheritsFontWeight = (rule: InheritingRule): boolean =>
  rule?.inheritsFont === "font" || rule?.inheritsFont === "weight";
