/**
 * ADR-353 Phase 2 — builds the DOM family hints from the dependency table: per library definition, the
 * families of everything a record of it can instantiate (its own · its template tree's · the origins its
 * type's code opens). The generator (`scripts/generate-dom-family-hints.ts`) writes the result; a test
 * builds it again and compares.
 */
import { CATALOG_DOM_FAMILY_NAMES } from "../runtime/domFamilies";
import {
  instantiatedDefinitions,
  type CatalogDependencyTable,
} from "./dependencyTable";
import {
  DOM_HINT_DEFINITION_PREFIX,
  type CatalogDomFamilyHints,
} from "./domFamilyHints";

/** One base-36 digit per family index (the hint table's value form). */
function encoded(
  families: Iterable<string>,
  index: ReadonlyMap<string, number>,
): string {
  return [...families]
    .map((family) => index.get(family))
    .filter((at): at is number => at !== undefined)
    .sort((x, y) => x - y)
    .map((at) => at.toString(36))
    .join("");
}

export function buildDomFamilyHints(
  table: CatalogDependencyTable,
): CatalogDomFamilyHints {
  const families = [...CATALOG_DOM_FAMILY_NAMES].sort();
  if (families.length > 36) throw new Error("DOM_FAMILY_HINTS_TOO_MANY");
  const index = new Map(families.map((family, at) => [family, at]));
  const closed = (seeds: readonly string[]) => {
    const out = new Set<string>();
    for (const id of instantiatedDefinitions(table, { definitions: seeds }))
      for (const family of table.definitions[id]?.dom ?? []) out.add(family);
    return encoded(out, index);
  };
  const definitions: Record<string, string> = {};
  for (const id of Object.keys(table.definitions).sort()) {
    if (!id.startsWith(DOM_HINT_DEFINITION_PREFIX))
      throw new Error(`DOM_FAMILY_HINTS_ID:${id}`);
    const value = closed([id]);
    if (value) definitions[id.slice(DOM_HINT_DEFINITION_PREFIX.length)] = value;
  }
  const bindings: Record<string, string> = {};
  for (const bindingId of Object.keys(table.bindings).sort()) {
    const value = closed(table.bindings[bindingId]!);
    if (value) bindings[bindingId] = value;
  }
  return { families, definitions, bindings };
}
