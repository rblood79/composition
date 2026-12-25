/**
 * ADR-353 Phase 3 — everything the Publish build ships for scoped documents, made from the whole
 * library: the scope table, the core data, one bundle per definition and the validation lists.
 * Build-time only (`apps/builder/vite.publish.config.ts` runs it; the tests call the parts).
 */
import { PRIMITIVE_BINDINGS } from "../bindings/primitiveBindingTable";
import {
  buildCodeCatalogLibrary,
  catalogTypeDefinitionId,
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

export interface PublishDefinitionData extends DefinitionGroups {
  /**
   * The lists a document is validated against, shipped with the table. The execution vocabulary
   * too: its capability ids are read from every binding, which a scoped tab does not hold.
   */
  readonly lists: LibraryValidationLists;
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
      bindingTable: PRIMITIVE_BINDINGS,
      definitionIdOfType: catalogTypeDefinitionId,
      originDefinitions: REUSABLE_ORIGIN_DEFINITIONS,
      originTemplates: selectionItemTemplates(REUSABLE_ORIGIN_TEMPLATES),
      domFamilies: CATALOG_DOM_FAMILY_NAMES,
      shellRules: CATALOG_SHELL_RULES,
    }),
    lists,
  };
}
