/**
 * ADR-353 Phase 3 — the shapes of the definition data the Publish build ships, and the one reader
 * both sides share. No dependency on the generator or on a library: the Publish boot reads this.
 */
import type { LibraryDefinition, LibraryTemplateNode } from "../document/types";

/** A piece of the definition data: the core, or one definition's bundle. */
export interface DefinitionData {
  /** Owner definition id → every template id of its tree (the scope a definition adds). */
  readonly trees: Readonly<Record<string, readonly string[]>>;
  /** Stored rule rows by type name. */
  readonly rules: Readonly<Record<string, unknown>>;
  /** Primitive bindings by type name (JSON data). */
  readonly bindings: Readonly<Record<string, unknown>>;
  /** Reusable origin definitions. */
  readonly originDefinitions: readonly LibraryDefinition[];
  /** Origin templates, as a library takes them. */
  readonly originTemplates: readonly LibraryTemplateNode[];
}

/**
 * What the Publish core reads before any definition is installed. Numbers index `ids` ·
 * `domFamilies` · `ruleNames`; the per-definition arrays are parallel to `ids`.
 */
export interface DefinitionScopeTable {
  /** Definition ids, without `lib:definition:`. */
  readonly ids: readonly string[];
  readonly domFamilies: readonly string[];
  /** Every row name of the build-time rule table (a row not installed throws when read). */
  readonly ruleNames: readonly string[];
  /** Every type of the build-time binding table (likewise). */
  readonly bindingTypes: readonly string[];
  /** Definition → the definitions it brings (its template tree's · its part rules' · the declared). */
  readonly needs: readonly (readonly number[])[];
  /** Definition → the DOM families of everything a record of it is an instance of. */
  readonly drawn: readonly (readonly number[])[];
  /** Definition → rule rows its code declared (`CatalogLibraryScope.rules`). */
  readonly declared: Readonly<Record<number, readonly number[]>>;
  /** Definition → the size of its bundle (bytes of its JSON — 0: its closure is all core). */
  readonly bundles: readonly number[];
  /** Template tree root id (without `lib:template:`) → the definition that owns the tree. */
  readonly templateRoots: Readonly<Record<string, number>>;
  /** Template ids (without the prefix) whose tree root is not the longest root id they start with. */
  readonly templateExceptions: Readonly<Record<string, string>>;
  /** Binding id → the definitions registered with it. */
  readonly bindings: Readonly<Record<string, readonly number[]>>;
}

/** The longest id of `roots` that `id` is, or starts with before a `_` · `-` part. */
export function templateRootOf(
  id: string,
  roots: Readonly<Record<string, unknown>>,
): string | undefined {
  if (Object.hasOwn(roots, id)) return id;
  for (let end = id.length - 1; end > 0; end--) {
    const code = id.charCodeAt(end);
    // (`_` 95 · `-` 45 — a root is cut where a part's suffix starts)
    if (code !== 95 && code !== 45) continue;
    const head = id.slice(0, end);
    if (Object.hasOwn(roots, head)) return head;
  }
  return undefined;
}
