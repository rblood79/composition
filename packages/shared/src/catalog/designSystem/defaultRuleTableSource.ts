/**
 * ADR-353 Phase 3 — where the default set's rule table comes from.
 *
 * Here: the build-time table itself (`generated/componentRulesTable.ts`) — every row, as before. The
 * Builder, the Preview and the tests read this module.
 *
 * The Publish build swaps this module for `scope/scopedRuleTableSource.ts` (`vite.publish.config.ts`
 * `publishDefinitionSeams`): a table filled by installing the rows a document needs, so the whole table is not
 * in every document's first load. Both modules export the same names
 * (`publishBuild.static.test.ts`).
 */
export {
  COMPONENT_RULES_TABLE as DEFAULT_RULE_TABLE,
  NEUTRAL_RULES_TABLE as DEFAULT_NEUTRAL_RULE_TABLE,
} from "../generated/componentRulesTable";

/** Changes when rows are installed — never here (a memo over the whole table keys on it). */
export function defaultRuleTableEpoch(): number {
  return 0;
}

/**
 * Called by what must read every row (a stored design system set's checks · its final table). Here
 * the table is always whole.
 */
export function requireWholeDefaultRuleTable(_reader: string): void {}
