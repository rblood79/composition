/**
 * ADR-353 Phase 3 (G1) — a library made from the definition data a document installs is the whole
 * library's part for that scope.
 *
 * Two module graphs: the reference reads the build-time table and the generated origin library (the
 * Builder's graph), the other reads the Publish bodies of the two seams (`scopedRuleTableSource` ·
 * `scopedOriginLibrarySource`) filled only with the core and the bundles of the named definitions —
 * as JSON, the way a document receives them. A row that was not installed throws when read, so a
 * bundle that misses something fails here, not in a visitor's tab.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { CatalogLibrary } from "../../document/types";
import type {
  DefinitionData,
  DefinitionGroups,
} from "../buildDefinitionGroups";
import type {
  CatalogLibraryScope,
  LibraryValidationLists,
} from "../libraryScope";

/** mulberry32 — the combinations are the same on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A library's content as one string (its rules' getters read as numbers). */
function digest(library: CatalogLibrary): string {
  const entries = (map: ReadonlyMap<string, unknown>) =>
    [...map].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return JSON.stringify({
    definitions: entries(library.definitions as never),
    templates: entries(library.templates as never),
    rules: library.rules,
    tokens: [...library.tokens],
    execution: library.execution,
  });
}

/** A document that names these definitions (the required set scans its entries' strings). */
const documentOf = (ids: readonly string[]) => ({
  entries: Object.fromEntries(
    ids.map((id, index) => [`n${index}`, { kind: "node", definitionId: id }]),
  ),
});

let built: DefinitionGroups;
let lists: LibraryValidationLists;
let ids: string[];
let referenceOf: (definitionIds: readonly string[]) => Promise<string>;
let scopedOf: (definitionIds: readonly string[]) => Promise<string>;
let wholeDigest: string;
let scopedWhole: () => Promise<string>;
/** The Publish graph's default table (what `activeComponentRulesTable()` reads there). */
let scopedTable: () => Record<string, unknown>;
/** `scopedOf` without one of the rows the bundle brought. */
let scopedWithout: (definitionId: string, row: string) => Promise<string>;

beforeAll(async () => {
  // ── the reference graph ──
  const reference = {
    library: await import("../../document/codeCatalogLibrary"),
    origins: await import("../../document/originLibrarySource"),
    rules: await import("../../generated/componentRulesTable"),
    set: await import("../../designSystem/spectrum2"),
    families: await import("../../runtime/domFamilies"),
    bindings: await import("../../bindings/primitiveBindingTable"),
    dependency: await import("../buildDependencyTable"),
    table: await import("../dependencyTable"),
    groups: await import("../buildDefinitionGroups"),
  };
  const whole = await reference.library.buildCodeCatalogLibrary("light");
  wholeDigest = digest(whole);
  lists = reference.dependency.libraryValidationLists(
    reference.library.codeCatalogLibraryInputs("light"),
  );
  const table = reference.dependency.buildDependencyTable(
    whole,
    reference.dependency.traceDefinitionReads(
      reference.set.SPECTRUM2_DESIGN_SYSTEM,
      reference.dependency.buildDependencyTable(whole),
      lists,
    ),
  );
  // (as a document receives it: JSON)
  built = JSON.parse(
    JSON.stringify(
      reference.groups.buildDefinitionGroups({
        table,
        library: whole,
        ruleTable: reference.rules.COMPONENT_RULES_TABLE as never,
        bindingTable: reference.bindings.PRIMITIVE_BINDINGS,
        definitionIdOfType: reference.library.catalogTypeDefinitionId,
        originDefinitions: reference.origins.originDefinitions(),
        originTemplates: reference.origins.originLibraryTemplates(),
        domFamilies: reference.families.CATALOG_DOM_FAMILY_NAMES,
      }),
    ),
  ) as DefinitionGroups;
  ids = Object.keys(table.definitions);
  referenceOf = async (definitionIds) => {
    const scope = reference.table.closeLibraryScope(table, {
      definitions: definitionIds,
    });
    return digest(
      await reference.library.catalogLibraryFromInputs(
        reference.library.codeCatalogLibraryInputs("light", { scope, lists }),
      ),
    );
  };

  // ── the Publish graph: the two seams' other bodies ──
  vi.resetModules();
  vi.doMock(
    "../../designSystem/defaultRuleTableSource",
    () => import("../scopedRuleTableSource"),
  );
  vi.doMock(
    "../../document/originLibrarySource",
    () => import("../scopedOriginLibrarySource"),
  );
  vi.doMock(
    "../../bindings/primitiveBindingSource",
    () => import("../scopedBindingSource"),
  );
  const scoped = {
    rules: await import("../scopedRuleTableSource"),
    origins: await import("../scopedOriginLibrarySource"),
    bindings: await import("../scopedBindingSource"),
    wholeBindings: await import("../../bindings/primitiveBindingTable"),
    library: await import("../../document/codeCatalogLibrary"),
    needs: await import("../definitionGroups"),
    wholeRules: await import("../../generated/componentRulesTable"),
    wholeOrigins:
      await import("../../document/generated/reusableOriginLibrary"),
  };
  const install = (data: DefinitionData) => {
    scoped.bindings.installBindings(data.bindings);
    scoped.rules.installStoredRuleRows(data.rules);
    scoped.origins.installOrigins(data);
  };
  scopedOf = async (definitionIds) => {
    scoped.rules.resetScopedRuleTableForTest();
    scoped.origins.resetScopedOriginLibraryForTest();
    scoped.bindings.resetScopedBindingsForTest();
    scoped.rules.declareRuleRows(built.table.ruleNames);
    scoped.bindings.declareBindingTypes(built.table.bindingTypes);
    const needs = scoped.needs.documentDefinitionNeeds(
      documentOf(definitionIds),
      built.table,
    );
    const installed = [built.core];
    for (const at of needs.seeds) {
      const bundle = built.bundles[`lib:definition:${built.table.ids[at]!}`];
      if (bundle) installed.push(bundle);
    }
    installed.forEach(install);
    const scope: CatalogLibraryScope = scoped.needs.definitionDataScope(
      needs,
      built.table,
      installed,
    );
    return digest(
      await scoped.library.catalogLibraryFromInputs(
        scoped.library.codeCatalogLibraryInputs("light", { scope, lists }),
      ),
    );
  };
  const set = await import("../../designSystem/spectrum2");
  scopedTable = () =>
    set.SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, unknown>;
  scopedWithout = async (definitionId, row) => {
    const full = built.bundles[definitionId]!;
    const rules = { ...full.rules };
    delete (rules as Record<string, unknown>)[row];
    built = {
      ...built,
      bundles: { ...built.bundles, [definitionId]: { ...full, rules } },
    };
    try {
      return await scopedOf([definitionId]);
    } finally {
      built = { ...built, bundles: { ...built.bundles, [definitionId]: full } };
    }
  };
  scopedWhole = async () => {
    scoped.bindings.installWholeBindingTable(
      scoped.wholeBindings.PRIMITIVE_BINDINGS,
    );
    scoped.rules.installWholeRuleTable(scoped.wholeRules.COMPONENT_RULES_TABLE);
    scoped.origins.installWholeOriginLibrary(
      scoped.wholeOrigins.REUSABLE_ORIGIN_DEFINITIONS,
      scoped.wholeOrigins.REUSABLE_ORIGIN_TEMPLATES,
    );
    return digest(await scoped.library.buildCodeCatalogLibrary("light"));
  };
}, 120_000);

describe("ADR-353 Phase 3 — a library made from installed definition data", () => {
  it("every definition alone: the core and its bundle make the whole library's part", async () => {
    const differing: string[] = [];
    for (const id of ids) {
      let scoped: string;
      try {
        scoped = await scopedOf([id]);
      } catch (error) {
        differing.push(`${id}: ${String(error).slice(0, 160)}`);
        continue;
      }
      if (scoped !== (await referenceOf([id]))) differing.push(id);
    }
    expect(differing).toEqual([]);
  }, 300_000);

  it("the Publish graph reads only what was installed — a row left out of a bundle is an error", async () => {
    const tabs = "lib:definition:origin-component-tabs";
    await scopedOf([tabs]);
    const installed = Object.keys(scopedTable());
    expect(installed.length).toBeGreaterThan(0);
    expect(installed.length).toBeLessThan(built.table.ruleNames.length / 2);
    expect(installed).toContain("Tabs");
    await expect(scopedWithout(tabs, "Tabs")).rejects.toThrow(
      /the rule row of Tabs is not installed/,
    );
  });

  it("combinations of definitions: the union of their bundles", async () => {
    const random = seeded(353);
    const differing: string[] = [];
    for (let round = 0; round < 150; round++) {
      const count = 2 + Math.floor(random() * 12);
      const picked = Array.from(
        { length: count },
        () => ids[Math.floor(random() * ids.length)]!,
      );
      let scoped: string;
      try {
        scoped = await scopedOf(picked);
      } catch (error) {
        differing.push(`#${round}: ${String(error).slice(0, 160)}`);
        continue;
      }
      if (scoped !== (await referenceOf(picked))) differing.push(`#${round}`);
    }
    expect(differing).toEqual([]);
  }, 300_000);

  it("the whole data installed over a scope makes the whole library", async () => {
    await scopedOf([ids[0]!]);
    expect(await scopedWhole()).toBe(wholeDigest);
  }, 120_000);
});
