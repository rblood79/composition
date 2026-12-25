/**
 * ADR-353 Phase 3 — the definition data a Publish document installs: the generator (build-time — the
 * Publish build's plugin and the tests call the same function).
 *
 * What makes a definition is data: its rule rows (stored — `ruleRowStoredForm.ts`), its origin
 * definition and its template tree (the library's templates, after the selection items' parts).
 *
 * The unit a document receives:
 *   - the **core** — what the closures of many definitions hold (Text · Icon · Label · Button …):
 *     every scoped document installs it, in one piece;
 *   - one **bundle per definition** — the rest of that definition's closure. A document receives the
 *     bundles of the definitions it names; a part two of them share arrives twice and is installed
 *     once.
 * Coarser units cost more than they save: a group per DOM family hands a form 84 kB for the 29 kB its
 * closure needs (a family holds 3 times what one of its components uses), and groups closed over
 * each other tie 21 of 33 into one. One row per file is 2.3 times the table (breakdown §10.4) — a
 * bundle is a whole closure, compressed together.
 *
 * The table keeps each definition's own edges; the runtime closes the definitions a document names
 * (`definitionGroups.ts`). That closure is `closeLibraryScope`'s — checked here, definition by
 * definition.
 */
import type {
  CatalogLibrary,
  LibraryDefinition,
  LibraryTemplateNode,
} from "../document/types";

export type { DefinitionData, DefinitionScopeTable };
import {
  closeLibraryScope,
  instantiatedDefinitions,
  type CatalogDependencyTable,
} from "./dependencyTable";
import {
  templateRootOf,
  type DefinitionData,
  type DefinitionScopeTable,
} from "./definitionDataTypes";
import { storeRuleRow } from "./ruleRowStoredForm";

export interface DefinitionGroups {
  readonly table: DefinitionScopeTable;
  /** What every scoped document installs. */
  readonly core: DefinitionData;
  /** Definition id → the rest of its closure (absent: all of it is core). */
  readonly bundles: Readonly<Record<string, DefinitionData>>;
}

const DEFINITION_PREFIX = "lib:definition:";
const TEMPLATE_PREFIX = "lib:template:";
/** What the closures of this many definitions hold lives in the core. */
const CORE_CLOSURES = 30;

export function buildDefinitionGroups(input: {
  /** The dependency table, with its traced reads (`traceDefinitionReads`). */
  readonly table: CatalogDependencyTable;
  /** The whole library (a definition's own `ruleId`). */
  readonly library: CatalogLibrary;
  /** The whole binding table. */
  readonly bindingTable: Readonly<Record<string, unknown>>;
  /** The definition id a type's definition has (`catalogTypeDefinitionId`). */
  readonly definitionIdOfType: (type: string) => string;
  /** The whole evaluated rule table. */
  readonly ruleTable: Readonly<Record<string, unknown>>;
  readonly originDefinitions: readonly LibraryDefinition[];
  /** The origin templates a library is made from (`originLibraryTemplates()`). */
  readonly originTemplates: readonly LibraryTemplateNode[];
  /** Every DOM family name (`CATALOG_DOM_FAMILY_NAMES`). */
  readonly domFamilies: readonly string[];
  /** What the closures of this many definitions hold lives in the core. */
  readonly coreClosures?: number;
  /** Rule rows the app shell reads whatever the document holds (`CATALOG_SHELL_RULES`). */
  readonly shellRules?: readonly string[];
}): DefinitionGroups {
  const { table, library } = input;
  const coreClosures = input.coreClosures ?? CORE_CLOSURES;
  const ids = Object.keys(table.definitions);
  const idIndex = new Map(ids.map((id, index) => [id, index]));
  const ruleNames = Object.keys(input.ruleTable);
  const ruleSet = new Set(ruleNames);
  const ruleIndex = new Map(ruleNames.map((name, index) => [name, index]));
  const familyIndex = new Map(
    input.domFamilies.map((name, index) => [name, index]),
  );
  const strip = (id: string, prefix: string) =>
    id.startsWith(prefix) ? id.slice(prefix.length) : id;
  const closures = new Map(
    ids.map((id) => [id, closeLibraryScope(table, { definitions: [id] })]),
  );

  // ── templates: a tree belongs to the definition that owns its root ──
  const rootOwners = new Map<string, string>();
  for (const id of ids) {
    const root = table.definitions[id]!.root;
    if (root) rootOwners.set(root, id);
  }
  const trees = new Map<string, string[]>();
  for (const [id, template] of Object.entries(table.templates)) {
    const owner = rootOwners.get(template.root);
    if (!owner)
      throw new Error(
        `[ADR-353] a template without an owner definition: ${id}`,
      );
    (trees.get(owner) ?? trees.set(owner, []).get(owner)!).push(id);
  }
  for (const list of trees.values()) list.sort();

  // ── each definition's own edges ──
  const needs = new Map<string, Set<string>>();
  const declared = new Map<string, Set<string>>();
  for (const id of ids) {
    const definition = table.definitions[id]!;
    const brings = new Set<string>();
    for (const templateId of trees.get(id) ?? [])
      brings.add(table.templates[templateId]!.definition);
    for (const part of definition.parts ?? []) brings.add(part);
    const opened = table.opened[definition.name.split("/")[0]!];
    for (const other of opened?.definitions ?? []) brings.add(other);
    for (const templateId of opened?.templates ?? []) {
      const owner = rootOwners.get(table.templates[templateId]?.root ?? "");
      if (owner) brings.add(owner);
    }
    if (opened?.rules?.length) declared.set(id, new Set(opened.rules));
    brings.delete(id);
    needs.set(id, brings);
  }
  // (the runtime's closure is this walk — it must be `closeLibraryScope`'s, definition by definition)
  for (const id of ids) {
    const walked = new Set([id]);
    const queue = [id];
    while (queue.length)
      for (const other of needs.get(queue.pop()!) ?? [])
        if (!walked.has(other)) {
          walked.add(other);
          queue.push(other);
        }
    const scope = closures.get(id)!;
    const same = (a: Iterable<string>, b: Iterable<string>) =>
      [...a].sort().join("\n") === [...b].sort().join("\n");
    if (!same(walked, scope.definitions))
      throw new Error(
        `[ADR-353] the scope table closes ${id} differently from the dependency table`,
      );
    if (
      !same(
        [...walked].flatMap((other) => trees.get(other) ?? []),
        scope.templates,
      )
    )
      throw new Error(
        `[ADR-353] the scope table gives ${id} other templates than the dependency table`,
      );
    if (
      !same(
        new Set(
          [...walked].flatMap((other) => [...(declared.get(other) ?? [])]),
        ),
        scope.rules,
      )
    )
      throw new Error(
        `[ADR-353] the scope table declares other rule rows for ${id} than the dependency table`,
      );
  }

  // ── what a definition's closure is made of: rule rows · trees · origin definitions ──
  const closureRows = (id: string): string[] => {
    const rows = new Set<string>();
    for (const other of closures.get(id)!.definitions) {
      const own = library.definitions.get(other as never)?.ruleId;
      if (own) rows.add(own);
      for (const rule of table.reads[other]?.rules ?? []) rows.add(rule);
    }
    for (const rule of closures.get(id)!.rules) rows.add(rule);
    return [...rows].filter((rule) => ruleSet.has(rule));
  };
  const rowsOf = new Map(ids.map((id) => [id, closureRows(id)]));
  // ── and the bindings: each closure definition's own type, and what making it read ──
  const bindingTypes = Object.keys(input.bindingTable);
  const typeOfDefinition = new Map(
    bindingTypes.map((type) => [input.definitionIdOfType(type), type]),
  );
  const closureBindings = (id: string): string[] => {
    const types = new Set<string>();
    for (const other of closures.get(id)!.definitions) {
      const own = typeOfDefinition.get(other);
      if (own !== undefined) types.add(own);
      for (const type of table.reads[other]?.registrations ?? [])
        types.add(type);
    }
    return [...types].filter((type) => Object.hasOwn(input.bindingTable, type));
  };
  const bindingsOf = new Map(ids.map((id) => [id, closureBindings(id)]));
  const originIds = new Set(
    input.originDefinitions.map((definition) => String(definition.id)),
  );

  // ── the core: what the closures of many definitions hold ──
  const count = new Map<string, number>();
  const bump = (key: string) => count.set(key, (count.get(key) ?? 0) + 1);
  for (const id of ids) {
    for (const other of closures.get(id)!.definitions)
      bump(`definition:${other}`);
    for (const rule of rowsOf.get(id)!) bump(`row:${rule}`);
    for (const type of bindingsOf.get(id)!) bump(`binding:${type}`);
  }
  const coreDefinition = (id: string) =>
    (count.get(`definition:${id}`) ?? 0) >= coreClosures;
  const shellRules = new Set(input.shellRules ?? []);
  for (const rule of shellRules)
    if (!ruleSet.has(rule))
      throw new Error(
        `[ADR-353] the shell reads a rule row that is not: ${rule}`,
      );
  const coreRow = (rule: string) =>
    shellRules.has(rule) || (count.get(`row:${rule}`) ?? 0) >= coreClosures;

  const coreBinding = (type: string) =>
    (count.get(`binding:${type}`) ?? 0) >= coreClosures;

  const originDefinitionById = new Map(
    input.originDefinitions.map((definition) => [
      String(definition.id),
      definition,
    ]),
  );
  const originTemplateById = new Map(
    input.originTemplates.map((template) => [String(template.id), template]),
  );
  const dataOf = (
    definitionIds: readonly string[],
    rules: readonly string[],
    types: readonly string[],
  ): DefinitionData => {
    const owners = definitionIds.filter((id) => trees.has(id)).sort();
    return {
      trees: Object.fromEntries(owners.map((id) => [id, trees.get(id)!])),
      rules: Object.fromEntries(
        [...rules]
          .sort()
          .map((rule) => [rule, storeRuleRow(rule, input.ruleTable[rule])]),
      ),
      bindings: Object.fromEntries(
        [...types].sort().map((type) => [type, input.bindingTable[type]]),
      ),
      originDefinitions: [...definitionIds]
        .sort()
        .flatMap((id) =>
          originIds.has(id) ? [originDefinitionById.get(id)!] : [],
        ),
      originTemplates: owners.flatMap((id) =>
        trees.get(id)!.flatMap((templateId) => {
          const template = originTemplateById.get(templateId);
          return template ? [template] : [];
        }),
      ),
    };
  };
  const core = dataOf(
    ids.filter(coreDefinition),
    ruleNames.filter(coreRow),
    bindingTypes.filter(coreBinding),
  );
  const bundles: Record<string, DefinitionData> = {};
  const bundleSizes = new Map<string, number>();
  for (const id of ids) {
    const definitions = [...closures.get(id)!.definitions].filter(
      (other) => !coreDefinition(other),
    );
    const rules = rowsOf.get(id)!.filter((rule) => !coreRow(rule));
    const data = dataOf(
      definitions,
      rules,
      bindingsOf.get(id)!.filter((type) => !coreBinding(type)),
    );
    const empty =
      !Object.keys(data.trees).length &&
      !Object.keys(data.rules).length &&
      !Object.keys(data.bindings).length &&
      !data.originDefinitions.length;
    if (empty) continue;
    bundles[id] = data;
    bundleSizes.set(id, JSON.stringify(data).length);
  }

  // ── the table ──
  const templateRoots: Record<string, number> = {};
  for (const [root, owner] of rootOwners)
    templateRoots[strip(root, TEMPLATE_PREFIX)] = idIndex.get(owner)!;
  const templateExceptions: Record<string, string> = {};
  for (const id of Object.keys(table.templates)) {
    const short = strip(id, TEMPLATE_PREFIX);
    const root = strip(table.templates[id]!.root, TEMPLATE_PREFIX);
    if (templateRootOf(short, templateRoots) !== root)
      templateExceptions[short] = root;
  }
  const numbers = (values: Iterable<string>, index: Map<string, number>) =>
    [...values]
      .map((value) => {
        const at = index.get(value);
        if (at === undefined)
          throw new Error(`[ADR-353] the scope table does not know ${value}`);
        return at;
      })
      .sort((a, b) => a - b);
  /** The DOM families of everything a record of `id` is an instance of. */
  const drawnFamilies = (id: string): string[] => {
    const families = new Set<string>();
    for (const drawn of instantiatedDefinitions(table, { definitions: [id] }))
      for (const family of table.definitions[drawn]?.dom ?? [])
        families.add(family);
    return [...families];
  };
  return {
    table: {
      ids: ids.map((id) => strip(id, DEFINITION_PREFIX)),
      domFamilies: [...input.domFamilies],
      ruleNames,
      bindingTypes,
      needs: ids.map((id) => numbers(needs.get(id)!, idIndex)),
      drawn: ids.map((id) => numbers(drawnFamilies(id), familyIndex)),
      declared: Object.fromEntries(
        [...declared].map(([id, rules]) => [
          idIndex.get(id)!,
          numbers(
            [...rules].filter((rule) => ruleSet.has(rule)),
            ruleIndex,
          ),
        ]),
      ),
      bundles: ids.map((id) => bundleSizes.get(id) ?? 0),
      templateRoots,
      templateExceptions,
      bindings: Object.fromEntries(
        Object.entries(table.bindings).map(([binding, definitions]) => [
          binding,
          numbers(definitions, idIndex),
        ]),
      ),
    },
    core,
    bundles,
  };
}
