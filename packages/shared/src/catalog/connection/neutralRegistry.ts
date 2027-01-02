/** A table built from neutral rows (the default set's, a hydrated set's) and those rows. */
import type { ComponentRulesTable } from "../../types/catalog-style.types";

const NEUTRAL_OF = new WeakMap<object, Readonly<ComponentRulesTable>>();

/** Record the neutral rows `table` was spelled from (ADR-359 §3.1). */
export function registerNeutralRules(
  table: Readonly<ComponentRulesTable>,
  neutral: Readonly<ComponentRulesTable>,
): void {
  NEUTRAL_OF.set(table, neutral);
}

export function registeredNeutralRules(
  table: Readonly<ComponentRulesTable>,
): Readonly<ComponentRulesTable> | undefined {
  return NEUTRAL_OF.get(table);
}
