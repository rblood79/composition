/**
 * ADR-353 Decision 2 — the dependency table: what each library definition · template names, as the
 * build read it from the whole library (`buildDependencyTable.ts` makes it — never written by hand).
 * The Publish core closes a document's references over it to get the scope to install.
 *
 * JSON data and a pure reader: no dependency on the library generator.
 */
import type {
  CatalogLibrary,
  LibraryDefinitionId,
  LibraryTemplateId,
} from "../document/types";
import { libraryScopeKey, type CatalogLibraryScope } from "./libraryScope";

export interface DependencyDefinition {
  /** The definition's type name (`LibraryDefinition.name`). */
  readonly name: string;
  /** Drawn by its own code (a primitive · native type) — not a composite of other definitions. */
  readonly primitive?: true;
  /** Its template root. */
  readonly root?: string;
  /** Definitions its part rules name (`child.definitionId` · `child.via`). */
  readonly parts?: readonly string[];
  /** The DOM families its records look up (`runtime/domFamilyPlan.ts` — none: the core draws it). */
  readonly dom?: readonly string[];
}

export interface DependencyTemplate {
  readonly definition: string;
  readonly children?: readonly string[];
  /** The root of the tree it stands in (itself for a root). */
  readonly root: string;
}

export interface CatalogDependencyTable {
  readonly definitions: Readonly<Record<string, DependencyDefinition>>;
  readonly templates: Readonly<Record<string, DependencyTemplate>>;
  /** Binding id (a project definition's `bindingId`) → the library definitions registered with it. */
  readonly bindings: Readonly<Record<string, readonly string[]>>;
  /**
   * Type name → what its code reads from the library by a constant id · name (declared by that
   * code — `openedOrigins.ts`): origins (definitions · templates) and rule rows that are not
   * reachable from a document's references.
   */
  readonly opened: Readonly<
    Record<
      string,
      {
        readonly definitions?: readonly string[];
        readonly templates?: readonly string[];
        readonly rules?: readonly string[];
      }
    >
  >;
  /**
   * Definition id → the rule rows · registrations its generation read besides its own (the traced
   * implicit reads). The data a scoped install must hold to make that definition.
   */
  readonly reads: Readonly<
    Record<
      string,
      {
        readonly rules?: readonly string[];
        readonly registrations?: readonly string[];
      }
    >
  >;
}

export interface LibraryScopeSeeds {
  readonly definitions?: Iterable<string>;
  readonly templates?: Iterable<string>;
  /** Project definitions' binding ids. */
  readonly bindingIds?: Iterable<string>;
}

/** Template root → the definition whose template it is (one owner — `DUPLICATE_OWNERSHIP`). */
const rootOwners = new WeakMap<
  CatalogDependencyTable,
  ReadonlyMap<string, string>
>();
function ownersOf(table: CatalogDependencyTable): ReadonlyMap<string, string> {
  let owners = rootOwners.get(table);
  if (!owners) {
    const map = new Map<string, string>();
    for (const [id, definition] of Object.entries(table.definitions))
      if (definition.root) map.set(definition.root, id);
    rootOwners.set(table, (owners = map));
  }
  return owners;
}

/**
 * The scope that holds `seeds` and everything they name: a definition brings its template tree and
 * its part-rule children; a template brings the whole tree it stands in and that tree's owner; a
 * type in the scope brings the origins its code declared (`opened`). Ids the table does not know are
 * left out — the document's validation refuses a dangling reference with the whole library's words.
 */
export function closeLibraryScope(
  table: CatalogDependencyTable,
  seeds: LibraryScopeSeeds,
): CatalogLibraryScope {
  const { definitions, templates, rules } = closeOver(table, seeds, true);
  return {
    key: libraryScopeKey(definitions, templates, rules),
    definitions:
      definitions as ReadonlySet<string> as ReadonlySet<LibraryDefinitionId>,
    templates:
      templates as ReadonlySet<string> as ReadonlySet<LibraryTemplateId>,
    rules,
  };
}

/**
 * The definitions a document's records can be instances of: what `seeds` name, what their template
 * trees hold, and the origins a type's code opens. A part rule's child is a selector — it applies values
 * to a child that is there and makes none — so it is not followed here (it is in the library scope
 * because a library must hold the definition a rule names). The DOM a document needs is these
 * definitions' (`requiredSetOf` → `domFamilies`).
 */
export function instantiatedDefinitions(
  table: CatalogDependencyTable,
  seeds: LibraryScopeSeeds,
): ReadonlySet<string> {
  return closeOver(table, seeds, false).definitions;
}

function closeOver(
  table: CatalogDependencyTable,
  seeds: LibraryScopeSeeds,
  /** Follow a definition's part-rule children (the library scope) or not (instantiation). */
  withParts: boolean,
): { definitions: Set<string>; templates: Set<string>; rules: Set<string> } {
  const definitions = new Set<string>();
  const templates = new Set<string>();
  const rules = new Set<string>();
  const owners = ownersOf(table);
  const pendingDefinitions: string[] = [];
  const pendingTemplates: string[] = [];
  const opened = new Set<string>();
  const addDefinition = (id: string) => {
    if (definitions.has(id) || !table.definitions[id]) return;
    definitions.add(id);
    pendingDefinitions.push(id);
  };
  const addTemplate = (id: string) => {
    if (templates.has(id) || !table.templates[id]) return;
    templates.add(id);
    pendingTemplates.push(id);
  };
  for (const id of seeds.definitions ?? []) addDefinition(id);
  for (const id of seeds.templates ?? []) addTemplate(id);
  for (const bindingId of seeds.bindingIds ?? [])
    // (a binding id is any text of the file — an own key only: `constructor` names nothing)
    if (Object.hasOwn(table.bindings, bindingId))
      for (const id of table.bindings[bindingId]!) addDefinition(id);
  while (pendingDefinitions.length || pendingTemplates.length) {
    const definitionId = pendingDefinitions.pop();
    if (definitionId !== undefined) {
      const definition = table.definitions[definitionId]!;
      if (definition.root) addTemplate(definition.root);
      if (withParts)
        for (const part of definition.parts ?? []) addDefinition(part);
      if (!opened.has(definition.name)) {
        opened.add(definition.name);
        const declared = Object.hasOwn(table.opened, definition.name)
          ? table.opened[definition.name]
          : undefined;
        for (const id of declared?.definitions ?? []) addDefinition(id);
        for (const id of declared?.templates ?? []) addTemplate(id);
        for (const id of declared?.rules ?? []) rules.add(id);
      }
      continue;
    }
    const template = table.templates[pendingTemplates.pop()!]!;
    addDefinition(template.definition);
    for (const child of template.children ?? []) addTemplate(child);
    // (the whole tree and its owner: a template without its owner is `UNOWNED_TEMPLATE`)
    addTemplate(template.root);
    const owner = owners.get(template.root);
    if (owner) addDefinition(owner);
  }
  return { definitions, templates, rules };
}

/** The type names of `scope`'s definitions (what its DOM · type code is installed for). */
export function scopeTypeNames(
  table: CatalogDependencyTable,
  scope: CatalogLibraryScope,
): Set<string> {
  const names = new Set<string>();
  for (const id of scope.definitions) {
    const definition = table.definitions[id];
    if (definition) names.add(definition.name);
  }
  return names;
}

/** The rule rows · registrations a scoped install must hold to make `scope`'s definitions. */
export function scopeDataReads(
  table: CatalogDependencyTable,
  scope: CatalogLibraryScope,
): { rules: Set<string>; registrations: Set<string> } {
  const rules = new Set<string>();
  const registrations = new Set<string>();
  for (const id of scope.definitions) {
    const read = table.reads[id];
    for (const type of read?.rules ?? []) rules.add(type);
    for (const type of read?.registrations ?? []) registrations.add(type);
  }
  return { rules, registrations };
}

/**
 * The declared origins of `types` that `library` does not hold — each is a load failure (the scope
 * was closed without it): Decision 8 (가) makes the whole library, and reports this list.
 */
export function missingOpenedOrigins(
  table: CatalogDependencyTable,
  types: Iterable<string>,
  library: CatalogLibrary,
): { type: string; id: string }[] {
  const missing: { type: string; id: string }[] = [];
  for (const type of types) {
    const declared = Object.hasOwn(table.opened, type)
      ? table.opened[type]
      : undefined;
    for (const id of declared?.definitions ?? [])
      if (!library.definitions.has(id as never)) missing.push({ type, id });
    for (const id of declared?.templates ?? [])
      if (!library.templates.has(id as never)) missing.push({ type, id });
    for (const id of declared?.rules ?? [])
      if (!library.rules.has(id)) missing.push({ type, id: `rule:${id}` });
  }
  return missing;
}
