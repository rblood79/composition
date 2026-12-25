/**
 * ADR-353 Phase 3 — everything the Publish build ships for scoped documents, made from the whole
 * library: the scope table, the core data, one bundle per definition and the validation lists.
 * Build-time only (`apps/builder/vite.publish.config.ts` runs it; the tests call the parts).
 */
import {
  buildCodeCatalogLibrary,
  codeCatalogLibraryInputs,
} from "../document/codeCatalogLibrary";
import {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "../document/generated/reusableOriginLibrary";
import { selectionItemTemplates } from "../document/selectionItemTemplates";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import { CATALOG_DOM_FAMILY_NAMES } from "../runtime/domFamilies";
import {
  buildDefinitionGroups,
  type DefinitionGroups,
} from "./buildDefinitionGroups";
import {
  buildDependencyTable,
  libraryValidationLists,
  traceDefinitionReads,
} from "./buildDependencyTable";
import type { LibraryValidationLists } from "./libraryScope";
import { CATALOG_SHELL_RULES } from "./openedOrigins";

/** The lists shipped with the table: the execution vocabulary is made in the tab (it is not data). */
export type ShippedValidationLists = Pick<
  LibraryValidationLists,
  "tokens" | "bindingIds"
>;

export interface PublishDefinitionData extends DefinitionGroups {
  readonly lists: ShippedValidationLists;
}

export async function generatePublishDefinitionData(): Promise<PublishDefinitionData> {
  const library = await buildCodeCatalogLibrary("light");
  const lists = libraryValidationLists(codeCatalogLibraryInputs("light"));
  const table = buildDependencyTable(
    library,
    traceDefinitionReads(
      SPECTRUM2_DESIGN_SYSTEM,
      buildDependencyTable(library),
      lists,
    ),
  );
  return {
    ...buildDefinitionGroups({
      table,
      library,
      ruleTable: COMPONENT_RULES_TABLE as unknown as Record<string, unknown>,
      originDefinitions: REUSABLE_ORIGIN_DEFINITIONS,
      originTemplates: selectionItemTemplates(REUSABLE_ORIGIN_TEMPLATES),
      domFamilies: CATALOG_DOM_FAMILY_NAMES,
      shellRules: CATALOG_SHELL_RULES,
    }),
    lists: { tokens: lists.tokens, bindingIds: lists.bindingIds },
  };
}
