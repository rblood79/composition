/**
 * ADR-353 Phase 3 — what a document installs of the definition data and the scope it makes: the
 * reader of the table the build made (`buildDefinitionGroups.ts`). The Publish core runs this on the
 * parsed project file before any definition is installed — it reads the file's JSON and the table,
 * nothing else.
 *
 * The closure is `closeLibraryScope`'s (the generator checks it definition by definition). An id the
 * table does not know adds nothing: the document's validation refuses it with the whole library's
 * words.
 */
import {
  templateRootOf,
  type DefinitionData,
  type DefinitionScopeTable,
} from "./definitionDataTypes";
import { libraryScopeKey, type CatalogLibraryScope } from "./libraryScope";
import { documentLibraryReferences } from "./requiredSet";
import type { LibraryDefinitionId, LibraryTemplateId } from "../document/types";

const DEFINITION_PREFIX = "lib:definition:";
const TEMPLATE_PREFIX = "lib:template:";

export interface DocumentDefinitionNeeds {
  /** The definitions the document names (table indexes) — the bundles to receive are theirs. */
  readonly seeds: readonly number[];
  /** The definitions of the document's scope (table indexes): the seeds, closed. */
  readonly definitions: readonly number[];
  /** The DOM families the document's records look up, sorted. */
  readonly domFamilies: readonly string[];
  /** The bytes of the bundles to receive (their JSON, before compression). */
  readonly bundleBytes: number;
}

const indexes = new WeakMap<DefinitionScopeTable, Map<string, number>>();
function indexOf(table: DefinitionScopeTable): Map<string, number> {
  let index = indexes.get(table);
  if (!index) {
    index = new Map(table.ids.map((id, at) => [id, at]));
    indexes.set(table, index);
  }
  return index;
}

/** The definitions `document` names, closed, and the DOM families its records look up. */
export function documentDefinitionNeeds(
  document: unknown,
  table: DefinitionScopeTable,
): DocumentDefinitionNeeds {
  const references = documentLibraryReferences(document);
  const index = indexOf(table);
  const seeds = new Set<number>();
  for (const id of references.definitions) {
    const at = index.get(id.slice(DEFINITION_PREFIX.length));
    if (at !== undefined) seeds.add(at);
  }
  for (const id of references.templates) {
    const short = id.slice(TEMPLATE_PREFIX.length);
    // (own keys only: `constructor` is no template, no binding)
    const root = Object.hasOwn(table.templateExceptions, short)
      ? table.templateExceptions[short]
      : templateRootOf(short, table.templateRoots);
    const owner =
      root !== undefined && Object.hasOwn(table.templateRoots, root)
        ? table.templateRoots[root]
        : undefined;
    if (owner !== undefined) seeds.add(owner);
  }
  for (const binding of references.bindingIds)
    if (Object.hasOwn(table.bindings, binding))
      for (const at of table.bindings[binding]!) seeds.add(at);

  const definitions = new Set(seeds);
  const queue = [...seeds];
  while (queue.length)
    for (const other of table.needs[queue.pop()!] ?? [])
      if (!definitions.has(other)) {
        definitions.add(other);
        queue.push(other);
      }
  const families = new Set<number>();
  let bundleBytes = 0;
  for (const at of seeds) {
    bundleBytes += table.bundles[at] ?? 0;
    for (const family of table.drawn[at] ?? []) families.add(family);
  }
  const sorted = (values: Set<number>) => [...values].sort((a, b) => a - b);
  return {
    seeds: sorted(seeds),
    definitions: sorted(definitions),
    domFamilies: [...families].map((at) => table.domFamilies[at]!).sort(),
    bundleBytes,
  };
}

/**
 * The library scope of `needs`, read from the installed data: the definitions, the template trees
 * they own and the rule rows their code declared.
 */
export function definitionDataScope(
  needs: DocumentDefinitionNeeds,
  table: DefinitionScopeTable,
  installed: Iterable<DefinitionData>,
): CatalogLibraryScope {
  const trees = new Map<string, readonly string[]>();
  for (const data of installed)
    for (const [owner, templates] of Object.entries(data.trees))
      trees.set(owner, templates);
  const definitions = new Set<string>();
  const templates = new Set<string>();
  const rules = new Set<string>();
  for (const at of needs.definitions) {
    const id = DEFINITION_PREFIX + table.ids[at]!;
    definitions.add(id);
    for (const template of trees.get(id) ?? []) templates.add(template);
    for (const row of table.declared[at] ?? [])
      rules.add(table.ruleNames[row]!);
  }
  return {
    key: libraryScopeKey(definitions, templates, rules),
    definitions:
      definitions as ReadonlySet<string> as ReadonlySet<LibraryDefinitionId>,
    templates:
      templates as ReadonlySet<string> as ReadonlySet<LibraryTemplateId>,
    rules,
  };
}
