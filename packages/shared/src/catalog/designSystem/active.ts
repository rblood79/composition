/**
 * ADR-345 — the active design system set. Every runtime read of the component rule table goes
 * through `activeComponentRulesTable()` (the static gate `adr345RuleReadGate` holds the readers that
 * still name the table directly). Phase 1 has one set — the default (S2); Phase 2 adds switching it
 * together with the theme install.
 *
 * A value derived from the table at module load does not follow a switch: derive it lazily and key
 * the memo on `activeDesignSystemKey()`.
 */
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

const active: ActiveDesignSystem = SPECTRUM2_DESIGN_SYSTEM;
// (made once per set — readers on the frame path call `activeDesignSystemKey()` every time)
const activeKey = `${active.id}@${active.revision}`;

export function activeDesignSystem(): ActiveDesignSystem {
  return active;
}

export function activeComponentRulesTable(): Readonly<ComponentRulesTable> {
  return active.table;
}

/** Cache key of everything derived from the active set: `<id>@<revision>`. */
export function activeDesignSystemKey(): string {
  return activeKey;
}

/**
 * A value derived from the active table, made again when the active set changes. Use it for what
 * used to be computed from `COMPONENT_RULES_TABLE` at module load.
 */
export function derivedFromActiveSet<T>(
  derive: (table: Readonly<ComponentRulesTable>) => T,
): () => T {
  let key: string | undefined;
  let value: T;
  return () => {
    const current = activeDesignSystemKey();
    if (key !== current) {
      value = derive(activeComponentRulesTable());
      key = current;
    }
    return value;
  };
}
