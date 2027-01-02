/**
 * ADR-353 Phase 3 — the default set's rule table in a Publish build: `defaultRuleTableSource.ts`'s
 * other body (`apps/builder/vite.publishDefinitions.ts` `publishDefinitionSeams`). The table starts empty and is filled by
 * installing the rows a document needs — stored rows (`installStoredRuleRows`), or the whole
 * build-time table (`installWholeRuleTable` — a document that uses nearly everything, a file with a
 * stored design system set).
 *
 * One table object for the tab: the default set holds it from module load (`spectrum2.ts`), and what
 * is derived from it is keyed on the scope it was read under (`designSystem/active.ts`).
 *
 * A row the build knows but nobody installed throws when read (`CatalogRuleNotInstalledError`) —
 * never a silent `undefined` that draws a component without its rule.
 */
import {
  defineRuleLengthForms,
  resolveToken,
  type TokenRef,
} from "@composition/rendering";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import { connectRules, neutralRules } from "../connection/webSelectors";
import { restoreStoredRule } from "../designSystem/storedRule";
import { deriveRuleCopies, NEUTRAL_SPELLING } from "../rule/ruleCopies";

export const DEFAULT_RULE_TABLE = {} as ComponentRulesTable;

/** The same rows in the neutral spelling (`ActiveDesignSystem.neutralTable`). */
export const DEFAULT_NEUTRAL_RULE_TABLE = {} as ComponentRulesTable;

const table = DEFAULT_RULE_TABLE as unknown as Record<string, unknown>;
const neutral = DEFAULT_NEUTRAL_RULE_TABLE as unknown as Record<
  string,
  unknown
>;
const installed = new Set<string>();
let wholeInstalled = false;
let epoch = 0;

export class CatalogRuleNotInstalledError extends Error {
  readonly code = "CATALOG_RULE_NOT_INSTALLED";
  constructor(readonly type: string) {
    super(`[catalog] the rule row of ${type} is not installed`);
    this.name = "CatalogRuleNotInstalledError";
  }
}

let onMiss: ((type: string) => void) | undefined;

/**
 * Told about every read of a row that is not installed, before it throws (the Publish app marks the
 * tab's next load for the whole data — whoever catches the error).
 */
export function setRuleRowMissHandler(
  handler: ((type: string) => void) | undefined,
): void {
  onMiss = handler;
}

/** Every row name of the build-time table: the ones not installed throw when read. */
export function declareRuleRows(names: readonly string[]): void {
  for (const name of names) {
    if (installed.has(name) || Object.hasOwn(table, name)) continue;
    for (const rows of [table, neutral])
      Object.defineProperty(rows, name, {
        enumerable: false,
        configurable: true,
        get() {
          onMiss?.(name);
          throw new CatalogRuleNotInstalledError(name);
        },
      });
  }
}

/** Install stored rows (`ruleRowStoredForm.ts`) — a row already installed is kept as it is. */
export function installStoredRuleRows(
  stored: Readonly<Record<string, unknown>>,
): void {
  const rows: Record<string, Record<string, unknown>> = {};
  for (const [name, row] of Object.entries(stored))
    if (!installed.has(name))
      rows[name] = restoreStoredRule(neutralRules(row), true) as Record<
        string,
        unknown
      >;
  // (the getters read the installed maps — the active set's tokens after the theme install)
  defineRuleLengthForms(rows, (ref: TokenRef) => resolveToken(ref));
  for (const [name, row] of Object.entries(rows)) {
    deriveRuleCopies(name, row, NEUTRAL_SPELLING);
    for (const [into, value] of [
      [neutral, row],
      [table, connectRules(row)],
    ] as const)
      Object.defineProperty(into, name, {
        enumerable: true,
        configurable: true,
        writable: true,
        value,
      });
    installed.add(name);
  }
  epoch += 1;
}

/**
 * Install the whole build-time table, in its own key order (what is made by walking the table — the
 * token list — comes out as in a full install). Rows installed before are replaced by the table's.
 */
export function installWholeRuleTable(
  whole: Readonly<ComponentRulesTable>,
): void {
  const source = whole as unknown as Record<string, unknown>;
  for (const name of Object.keys(table)) {
    delete table[name];
    delete neutral[name];
  }
  for (const name of Object.keys(source)) {
    delete neutral[name];
    Object.defineProperty(neutral, name, {
      enumerable: true,
      configurable: true,
      get: () => neutralOf(source[name] as object),
    });
    delete table[name];
    Object.defineProperty(
      table,
      name,
      Object.getOwnPropertyDescriptor(source, name)!,
    );
    installed.add(name);
  }
  wholeInstalled = true;
  epoch += 1;
}

const neutralRows = new WeakMap<object, unknown>();
function neutralOf(row: object): unknown {
  let held = neutralRows.get(row);
  if (!held) neutralRows.set(row, (held = neutralRules(row)));
  return held;
}

/** Changes with every install: a memo made by walking the table is made again (`validate.ts`). */
export function defaultRuleTableEpoch(): number {
  return epoch;
}

/**
 * Called by what must read every row — a stored design system set's checks walk the table, and a
 * walk over a table that holds only a document's rows ends without an error, with fewer rows. Until
 * the whole table is installed this is a missing row like any other (told, then thrown).
 */
export function requireWholeDefaultRuleTable(reader: string): void {
  if (wholeInstalled) return;
  onMiss?.(`* (${reader})`);
  throw new CatalogRuleNotInstalledError(`* (${reader})`);
}

export function ruleRowInstalled(name: string): boolean {
  return installed.has(name);
}

/** Empty again — a test installs one scope after another in one module graph. */
export function resetScopedRuleTableForTest(): void {
  for (const rows of [table, neutral])
    for (const name of Reflect.ownKeys(rows)) delete rows[name as string];
  installed.clear();
  wholeInstalled = false;
  epoch += 1;
}
