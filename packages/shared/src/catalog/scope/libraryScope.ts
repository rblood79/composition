/**
 * ADR-353 — a library scope: the definitions · templates a document needs (its required set, closed
 * over the dependency table). The whole library is the scope `FULL_LIBRARY_SCOPE` — what the Builder,
 * the Preview and the tests install, and what a Publish load falls back to (Decision 8 (가)).
 *
 * A scope narrows what a library *holds*. What a document is validated against never narrows: the
 * token list, the execution vocabulary and the binding ids of the whole default library travel with
 * every scope (`LibraryValidationLists` — Decision 4).
 *
 * No dependency on the library generator or on a registry: the Publish core reads this module
 * before any definition is installed.
 */
import type {
  InteractionAction,
  LibraryDefinitionId,
  LibraryTemplateId,
  LibraryToken,
} from "../document/types";

/** The scope key of the whole library — the fixed part of a prepared library's cache key. */
export const FULL_SCOPE_KEY = "full";

export interface CatalogLibraryScope {
  /** Identifies the scope in every cache keyed on a library (set key + scope key). */
  readonly key: string;
  /** Library definitions the scoped library holds — closed (`closeLibraryScope`). */
  readonly definitions: ReadonlySet<LibraryDefinitionId>;
  /** Library templates the scoped library holds — whole trees, with their owners. */
  readonly templates: ReadonlySet<LibraryTemplateId>;
  /**
   * Rules the scoped library holds besides its definitions' own: the rows the scope's code reads by
   * a constant name (declared — `openedOrigins.ts`).
   */
  readonly rules: ReadonlySet<string>;
}

/**
 * What a document is validated against, whatever the scope (Decision 4): the whole token list in
 * its full-install order, the execution vocabulary and the binding ids. JSON data — the build
 * ships the default set's lists to the Publish core.
 */
export interface LibraryValidationLists {
  readonly tokens: readonly LibraryToken[];
  readonly bindingIds: readonly string[];
  readonly triggerIds: readonly string[];
  readonly capabilityIds: readonly string[];
  readonly actionOpCodes: readonly InteractionAction["opcode"][];
}

/**
 * A 53-bit string hash (cyrb53) — a scope key must be made synchronously, before any library
 * exists. Two seeds give 106 bits: a collision would name another scope's prepared library, whose
 * missing definitions fail the document's validation and send the load to the whole library.
 */
function cyrb53(text: string, seed: number): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** The key of the scope that holds exactly these definitions · templates · declared rules. */
export function libraryScopeKey(
  definitions: Iterable<string>,
  templates: Iterable<string>,
  rules: Iterable<string> = [],
): string {
  const text = [definitions, templates, rules]
    .map((ids) => [...ids].sort().join("\n"))
    .join("\n\n");
  return `s:${cyrb53(text, 1)}${cyrb53(text, 2)}`;
}
