/**
 * ADR-353 Decision 2 · 4 — the build-time makers: the dependency table and the validation lists,
 * read from the whole library. Build scripts and tests import this module; the Publish core does
 * not (it reads what these functions return, as data).
 *
 * The table's sources (breakdown §3.3):
 *   1. the library's own references — a definition's template root · part-rule children, a
 *      template's definition · children (`buildCatalogLibrary` enforces that closure);
 *   2. the origins a type's code reads by a constant id (`CATALOG_OPENED_ORIGINS`);
 *   3. the rule rows · registrations a definition's generation read (`traceDefinitionReads` —
 *      recorded, not written by hand).
 */
import { registerNeutralRules } from "../connection/neutralRegistry";
import { neutralRulesOf } from "../designSystem/active";
import {
  primitiveRegistrationTypes,
  withRegistrationFilter,
} from "../componentCatalog";
import {
  codeCatalogLibraryInputs,
  type CodeCatalogLibraryInputs,
} from "../document/codeCatalogLibrary";
import type { CatalogLibrary } from "../document/types";
import { withDesignSystemValues } from "../designSystem/library";
import type { ActiveDesignSystem } from "../designSystem/types";
import type { ComponentRulesTable } from "../../types/catalog-style.types";
import {
  closeLibraryScope,
  type CatalogDependencyTable,
  type DependencyDefinition,
  type DependencyTemplate,
} from "./dependencyTable";
import type {
  CatalogLibraryScope,
  LibraryValidationLists,
} from "./libraryScope";
import { CATALOG_OPENED_ORIGINS } from "./openedOrigins";
import { catalogDomFamiliesOfDefinition } from "../runtime/domFamilyPlan";

/** The lists a document is validated against, as the whole library `inputs` holds them. */
export function libraryValidationLists(
  inputs: Pick<CodeCatalogLibraryInputs, "tokens" | "bindingIds" | "execution">,
): LibraryValidationLists {
  return {
    tokens: [...inputs.tokens.values()],
    bindingIds: [...inputs.bindingIds],
    triggerIds: [...inputs.execution.triggerIds],
    capabilityIds: [...inputs.execution.capabilityIds],
    actionOpCodes: [...inputs.execution.actionOpCodes],
  };
}

/** The table's library part (sources 1 · 2) — `reads` is filled by `traceDefinitionReads`. */
export function buildDependencyTable(
  library: CatalogLibrary,
  reads: CatalogDependencyTable["reads"] = {},
): CatalogDependencyTable {
  const definitions: Record<string, DependencyDefinition> = {};
  const bindings: Record<string, string[]> = {};
  for (const [id, definition] of library.definitions) {
    const parts = new Set<string>();
    for (const rule of definition.partRules ?? []) {
      parts.add(rule.child.definitionId);
      if (rule.child.via) parts.add(rule.child.via);
    }
    const dom = catalogDomFamiliesOfDefinition(definition);
    definitions[id] = {
      name: definition.name,
      ...(definition.mode === "composite" ? {} : { primitive: true as const }),
      ...(definition.templateRootId ? { root: definition.templateRootId } : {}),
      ...(parts.size ? { parts: [...parts].sort() } : {}),
      ...(dom.length ? { dom } : {}),
    };
    if (definition.bindingId) (bindings[definition.bindingId] ??= []).push(id);
  }
  const templates: Record<string, DependencyTemplate> = {};
  const rootOf = new Map<string, string>();
  const mark = (root: string) => {
    const pending = [root];
    while (pending.length) {
      const id = pending.pop()!;
      if (rootOf.has(id)) continue;
      rootOf.set(id, root);
      pending.push(...(library.templates.get(id as never)?.children ?? []));
    }
  };
  for (const definition of library.definitions.values())
    if (definition.templateRootId) mark(definition.templateRootId);
  for (const [id, template] of library.templates) {
    const root = rootOf.get(id);
    // (`buildCatalogLibrary` refuses a template no definition owns — `UNOWNED_TEMPLATE`)
    if (!root) throw new Error(`DEPENDENCY_TABLE_UNOWNED_TEMPLATE:${id}`);
    templates[id] = {
      definition: template.definitionId,
      ...(template.children.length ? { children: [...template.children] } : {}),
      root,
    };
  }
  for (const list of Object.values(bindings)) list.sort();
  return {
    definitions,
    templates,
    bindings,
    opened: CATALOG_OPENED_ORIGINS,
    reads,
  };
}

let tracedSets = 0;

/** A rule table that records the rows read through it (own rows · keys asked · the whole table). */
function recordingTable(
  table: Readonly<ComponentRulesTable>,
  read: Set<string>,
  visible?: ReadonlySet<string>,
): Readonly<ComponentRulesTable> {
  const shown = (key: string) => !visible || visible.has(key);
  return new Proxy(table, {
    get(target, key, receiver) {
      if (typeof key !== "string") return Reflect.get(target, key, receiver);
      if (!(key in target)) return undefined;
      read.add(key);
      return shown(key) ? Reflect.get(target, key, receiver) : undefined;
    },
    has(target, key) {
      if (typeof key !== "string") return Reflect.has(target, key);
      if (key in target) read.add(key);
      return key in target && shown(key);
    },
    ownKeys(target) {
      // (a walk over the whole table reads every row — recorded as `*`)
      read.add("*");
      return Reflect.ownKeys(target).filter(
        (key) => typeof key !== "string" || shown(key),
      );
    },
    getOwnPropertyDescriptor(target, key) {
      if (typeof key === "string" && !shown(key)) return undefined;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
}

export interface ScopedReadTrace {
  /** Rule rows read by name (`*` = the read walked the table's keys). */
  readonly rules: Set<string>;
  /** Registrations asked for by type. */
  readonly registrations: Set<string>;
}

/**
 * Run the synchronous `read` under `set` with its rule table · registrations recorded — and, with
 * `visible`, narrowed to those rows · registrations (a row out of it reads as absent: what a scoped
 * install that did not receive it would see).
 */
export function withTracedLibraryReads<T>(
  set: ActiveDesignSystem,
  read: () => T,
  visible?: {
    readonly rules: ReadonlySet<string>;
    readonly registrations: ReadonlySet<string>;
  },
): { value: T; trace: ScopedReadTrace } {
  const trace: ScopedReadTrace = { rules: new Set(), registrations: new Set() };
  const table = recordingTable(set.table, trace.rules, visible?.rules);
  // (the document's side reads the neutral rows — its reads are the same rows)
  registerNeutralRules(
    table,
    recordingTable(neutralRulesOf(set.table), trace.rules, visible?.rules),
  );
  const traced: ActiveDesignSystem = Object.freeze({
    ...set,
    // (another object under the set's key would be refused by `setActiveDesignSystem` — each
    //  traced read is its own set)
    id: `${set.id}#traced-${++tracedSets}`,
    table,
  });
  const value = withDesignSystemValues(traced, () =>
    withRegistrationFilter((type) => {
      trace.registrations.add(type);
      return !visible || visible.registrations.has(type);
    }, read),
  );
  return { value, trace };
}

/**
 * Source 3 — what each definition's generation reads: the library is read once per definition, with
 * the scope that definition closes to, and the rule rows · registrations read are recorded for it.
 * (A definition's closure reads at least what its parts read — the table keeps the whole of what
 * was read while that closure was made, so the union over a scope's definitions covers the scope.)
 */
export function traceDefinitionReads(
  set: ActiveDesignSystem,
  table: CatalogDependencyTable,
  lists: LibraryValidationLists,
): CatalogDependencyTable["reads"] {
  const reads: Record<
    string,
    { rules?: readonly string[]; registrations?: readonly string[] }
  > = {};
  const all = primitiveRegistrationTypes();
  for (const id of Object.keys(table.definitions)) {
    const scope = closeLibraryScope(table, { definitions: [id] });
    const { trace } = withTracedLibraryReads(set, () =>
      codeCatalogLibraryInputs("light", { scope, lists }),
    );
    const rules = [...trace.rules].filter((type) => type !== "*").sort();
    const registrations = [...trace.registrations]
      .filter((type) => all.includes(type))
      .sort();
    reads[id] = {
      ...(rules.length ? { rules } : {}),
      ...(registrations.length ? { registrations } : {}),
    };
  }
  return reads;
}

/** The scope of the whole library (every id the table knows) — the fallback's scope, by its content. */
export function wholeTableScope(
  table: CatalogDependencyTable,
): CatalogLibraryScope {
  return closeLibraryScope(table, {
    definitions: Object.keys(table.definitions),
    templates: Object.keys(table.templates),
  });
}
