/**
 * ADR-345 — the active design system set. Every runtime read of the component rule table goes
 * through `activeComponentRulesTable()` (the static gate `adr345RuleReadGate` holds the readers that
 * still name the table directly). The default set is S2; `setActiveDesignSystem` switches it together
 * with the theme install (Phase 2).
 *
 * A value derived from the table at module load does not follow a switch: derive it lazily and key
 * the memo on `activeDesignSystemKey()`.
 *
 * ADR-353 — the key also names the scope of the library the active set is read with: what is
 * installed for a document's scope is another set of rows than the whole table, so a value derived
 * under one scope is never read back under another. The whole library's key is the set's alone.
 */
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { registeredNeutralRules } from "../connection/neutralRegistry";
import { neutralRules } from "../connection/webSelectors";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

/** The scope key of the whole library (`scope/libraryScope.ts` `FULL_SCOPE_KEY` — no import: this module is every reader's). */
const WHOLE_SCOPE = "full";

let active: ActiveDesignSystem = SPECTRUM2_DESIGN_SYSTEM;
let activeScope = WHOLE_SCOPE;
// (made once per set · scope — readers on the frame path call `activeDesignSystemKey()` every time)
let activeKey = designSystemKey(active);
/** Which set object owns each key — two different sets under one key would share stale memos. */
const keyOwners = new Map<string, ActiveDesignSystem>([[activeKey, active]]);

/** `<id>@<revision>` — the identity every set memo (active · registry · library · hydrate) is keyed on. */
export function designSystemKey(set: {
  readonly id: string;
  readonly revision: number;
}): string {
  return `${set.id}@${set.revision}`;
}

/**
 * ADR-345 Phase 2 — make `set` the active set and return the one it replaces (the caller restores it
 * on a rollback). Only the set switch (theme install + session library, one step)
 * and tests call it: every `derivedFromActiveSet` memo is made again on its next read.
 *
 * Throws when another set object already used the same `<id>@<revision>` — a project-stored set
 * raises its revision when its content changes.
 *
 * `scopeKey` (ADR-353) is the scope of the library the set is read with — the whole library when
 * absent. A caller that restores a previous set restores its scope with it
 * (`activeLibraryScopeKey()`).
 */
export function setActiveDesignSystem(
  set: ActiveDesignSystem,
  scopeKey: string = WHOLE_SCOPE,
): ActiveDesignSystem {
  const key = designSystemKey(set);
  const owner = keyOwners.get(key);
  if (owner && owner !== set)
    throw new Error(
      `[designSystem] another set already used the key ${key} — raise its revision`,
    );
  keyOwners.set(key, set);
  const previous = active;
  active = set;
  activeScope = scopeKey;
  activeKey = scopeKey === WHOLE_SCOPE ? key : `${key}|${scopeKey}`;
  return previous;
}

/** The scope key the active set is read with (`"full"` = the whole library). */
export function activeLibraryScopeKey(): string {
  return activeScope;
}

export function activeDesignSystem(): ActiveDesignSystem {
  return active;
}

export function activeComponentRulesTable(): Readonly<ComponentRulesTable> {
  return active.table;
}

/** The active set's rules in the neutral spelling — what reads a part, state or slot by name. */
export function activeNeutralRulesTable(): Readonly<ComponentRulesTable> {
  return registeredNeutralRules(active.table) ?? respelled();
}
/** The neutral rows a table was spelled from, when it was built from them. */
export function neutralRulesOf(
  table: Readonly<ComponentRulesTable>,
): Readonly<ComponentRulesTable> {
  return registeredNeutralRules(table) ?? neutralRules(table);
}
/** A table made any other way is read back from its spelling. */
const respelled = derivedFromActiveSet((table) => neutralRules(table));

/** Cache key of everything derived from the active set: `<id>@<revision>`, with `|<scope>` under a scope. */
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
