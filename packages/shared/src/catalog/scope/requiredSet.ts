/**
 * ADR-353 Decision 2 — a document's required set: what it needs from the library and which features
 * it uses, computed from the document (never stored in it). The Publish core runs this on the parsed
 * project file before any definition is installed — it reads the file's JSON and the dependency
 * table, nothing else.
 *
 * The library references are found by scanning every string of the document's entries (values and
 * keys) for a library id. A reference in a field this module never heard of is still found: the scan
 * can only be too wide, and a wide scope draws the same page. An id the table does not know is left
 * out — the document's validation refuses it with the whole library's words.
 *
 * The file is read here before it is validated: every reader takes any JSON value and finds nothing
 * in one that is not a document (its validation says what is wrong with it).
 */
import {
  closeLibraryScope,
  instantiatedDefinitions,
  scopeTypeNames,
  type CatalogDependencyTable,
} from "./dependencyTable";
import type { CatalogLibraryScope } from "./libraryScope";

const DEFINITION_PREFIX = "lib:definition:";
const TEMPLATE_PREFIX = "lib:template:";

export interface DocumentLibraryReferences {
  readonly definitions: Set<string>;
  readonly templates: Set<string>;
  /** Project definitions' `bindingId` — the registered type a user component is drawn by. */
  readonly bindingIds: Set<string>;
}

/** The entries of a parsed document part, or none where the value is not a document. */
function entriesOf(document: unknown): Record<string, unknown> {
  const entries = (document as { entries?: unknown } | null | undefined)
    ?.entries;
  return entries && typeof entries === "object" && !Array.isArray(entries)
    ? (entries as Record<string, unknown>)
    : {};
}

/** Every library id the document's entries name, and its project definitions' binding ids. */
export function documentLibraryReferences(
  document: unknown,
): DocumentLibraryReferences {
  const definitions = new Set<string>();
  const templates = new Set<string>();
  const bindingIds = new Set<string>();
  const text = (value: string) => {
    if (value.startsWith(DEFINITION_PREFIX)) definitions.add(value);
    else if (value.startsWith(TEMPLATE_PREFIX)) templates.add(value);
  };
  const visit = (value: unknown): void => {
    if (typeof value === "string") return text(value);
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    for (const key in value as Record<string, unknown>) {
      text(key);
      visit((value as Record<string, unknown>)[key]);
    }
  };
  const entries = entriesOf(document);
  for (const id in entries) {
    const entry = entries[id] as
      { kind?: unknown; bindingId?: unknown } | null | undefined;
    visit(entry);
    if (entry?.kind === "definition" && typeof entry.bindingId === "string")
      bindingIds.add(entry.bindingId);
  }
  return { definitions, templates, bindingIds };
}

/** What the document uses besides components — what a data engine · a submitter is installed for. */
export type DocumentFeature =
  | "binding"
  | "collection"
  | "endpoint"
  | "view"
  | "formula"
  | "interaction"
  | "designSystem"
  /** A field's own `validate` conditions (they run over the data views' evaluator). */
  | "validation"
  /** A collection's business actions (a Do of a Table menu runs them — no rule needed). */
  | "action"
  /** A node repeated per row — the rows are a binding's, or a static list's own items. */
  | "repeat"
  | `do:${string}`;

/**
 * The features the document uses: bound nodes, data entries, computed fields, rules and the kinds
 * of their Do (every `opcode` an entry holds — a toast Do's inner list included, the scan is deep).
 */
export function documentFeatures(document: unknown): Set<DocumentFeature> {
  const features = new Set<DocumentFeature>();
  const opcodes = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) opcodes(item);
      return;
    }
    const record = value as Record<string, unknown>;
    if (typeof record.opcode === "string") features.add(`do:${record.opcode}`);
    for (const key in record) opcodes(record[key]);
  };
  // (`validate` is a prop wherever a prop can be written — a node, an instance's override, a
  //  definition of the project: the scan is deep.)
  const validation = (value: unknown): boolean => {
    if (!value || typeof value !== "object") return false;
    if (Array.isArray(value)) return value.some(validation);
    const record = value as Record<string, unknown>;
    for (const key in record)
      if (key === "validate" || validation(record[key])) return true;
    return false;
  };
  const entries = entriesOf(document);
  for (const id in entries) {
    const entry = entries[id] as Record<string, unknown> | null | undefined;
    if (!entry || typeof entry !== "object") continue;
    if (!features.has("validation") && validation(entry))
      features.add("validation");
    switch (entry.kind) {
      case "node":
        if (entry.binding) features.add("binding");
        if (entry.repeat) features.add("repeat");
        break;
      case "collection": {
        features.add("collection");
        const schema = entry.schema as { formula?: unknown }[] | undefined;
        if (Array.isArray(schema) && schema.some((field) => field?.formula))
          features.add("formula");
        if (Array.isArray(entry.actions) && entry.actions.length)
          features.add("action");
        break;
      }
      case "endpoint":
        features.add("endpoint");
        break;
      case "view":
        features.add("view");
        break;
      case "designSystem":
        features.add("designSystem");
        break;
      case "interaction":
        features.add("interaction");
        opcodes(entry.actions);
        break;
    }
  }
  return features;
}

export interface CatalogRequiredSet {
  readonly scope: CatalogLibraryScope;
  /** The type names of the scope's definitions (their DOM · type code). */
  readonly types: ReadonlySet<string>;
  readonly features: ReadonlySet<DocumentFeature>;
  /** The DOM families the document's records look up (`DependencyDefinition.dom`), sorted. */
  readonly domFamilies: readonly string[];
}

/** The document's required set, closed over `table`. */
export function requiredSetOf(
  document: unknown,
  table: CatalogDependencyTable,
): CatalogRequiredSet {
  const seeds = documentLibraryReferences(document);
  const scope = closeLibraryScope(table, seeds);
  const domFamilies = new Set<string>();
  // (the definitions records are instances of — a part rule's child is a selector, it draws nothing)
  for (const id of instantiatedDefinitions(table, seeds))
    for (const family of table.definitions[id]?.dom ?? [])
      domFamilies.add(family);
  return {
    scope,
    types: scopeTypeNames(table, scope),
    features: documentFeatures(document),
    domFamilies: [...domFamilies].sort(),
  };
}
