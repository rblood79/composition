/**
 * ADR-353 Phase 3 — installs the definition data a document needs before its library is made: the
 * rule rows and the origins, into the Publish bodies of the two seams
 * (`scope/scopedRuleTableSource.ts` · `scope/scopedOriginLibrarySource.ts` — the Publish build reads
 * the default table and the origin library through them).
 *
 * Scoped: the core and the bundles of the definitions the document names (`definitionRequests.ts`).
 * Whole: the build-time table and the generated origin library as one chunk — a document that names
 * most definitions, a file with a stored design system set, the fallback of a failed scoped load, and
 * every load after the whole data was installed once in the tab.
 *
 * Where the build shipped nothing (the dev server · the tests) the seams are the whole data already
 * and nothing is installed.
 */
import { provideDefaultValidationLists } from "../../../packages/shared/src/catalog/designSystem/library";
import { definitionDataScope } from "../../../packages/shared/src/catalog/scope/definitionGroups";
import type { CatalogLibraryScope } from "../../../packages/shared/src/catalog/scope/libraryScope";
import {
  declareBindingTypes,
  installBindings,
  installWholeBindingTable,
} from "../../../packages/shared/src/catalog/scope/scopedBindingSource";
import {
  installOrigins,
  installWholeOriginLibrary,
} from "../../../packages/shared/src/catalog/scope/scopedOriginLibrarySource";
import {
  declareRuleRows,
  installStoredRuleRows,
  installWholeRuleTable,
} from "../../../packages/shared/src/catalog/scope/scopedRuleTableSource";
import {
  definitionDataConfig,
  scopedDefinitionRequests,
  type DefinitionDataConfig,
} from "./definitionRequests";

let whole: Promise<void> | undefined;
let wholeInstalled = false;

/** 결정 4 — set when a visitor's tab read a row its scope did not install: its next load is whole. */
const WHOLE_NEXT_LOAD = "composition:definitions:whole";

/** This tab read something its scope did not install: this load installs everything. */
export function wholeNextLoad(): boolean {
  try {
    return sessionStorage.getItem(WHOLE_NEXT_LOAD) === "1";
  } catch {
    return false;
  }
}

/** Mark this tab: its next load installs the whole definition data. */
export function markWholeNextLoad(): void {
  try {
    sessionStorage.setItem(WHOLE_NEXT_LOAD, "1");
  } catch {
    // (no storage: the next load tries its scope again)
  }
}

/** Install the whole definition data (once per tab — the same chunk to every caller). */
export function installWholeDefinitionData(
  config: DefinitionDataConfig | undefined = definitionDataConfig(),
): Promise<void> {
  if (!config) return Promise.resolve();
  whole ??=
    import("../../../packages/shared/src/catalog/scope/wholeDefinitionData").then(
      (data) => {
        installWholeRuleTable(data.COMPONENT_RULES_TABLE);
        installWholeBindingTable(data.PRIMITIVE_BINDINGS);
        installWholeOriginLibrary(
          data.REUSABLE_ORIGIN_DEFINITIONS,
          data.REUSABLE_ORIGIN_TEMPLATES,
        );
        wholeInstalled = true;
      },
      (cause: unknown) => {
        // (the next load asks again)
        whole = undefined;
        throw cause;
      },
    );
  return whole;
}

/**
 * Install what `document` needs and return its library scope — `undefined`: the whole library (the
 * whole data is installed, or was the app's own).
 */
export async function installDocumentDefinitions(
  document: unknown,
  /** The file ships a design system set beside the document (`ProjectContentV2.designSystem`). */
  shippedSet = false,
  config: DefinitionDataConfig | undefined = definitionDataConfig(),
): Promise<CatalogLibraryScope | undefined> {
  if (!config) return undefined;
  if (wholeInstalled) return undefined;
  const requests = wholeNextLoad()
    ? undefined
    : await scopedDefinitionRequests(document, config, shippedSet);
  if (!requests) {
    await installWholeDefinitionData(config);
    return undefined;
  }
  const installed = [requests.file.core, ...(await requests.bundles)];
  declareRuleRows(requests.file.table.ruleNames);
  declareBindingTypes(requests.file.table.bindingTypes);
  for (const data of installed) {
    installBindings(data.bindings);
    installStoredRuleRows(data.rules);
    installOrigins(data);
  }
  provideDefaultValidationLists(requests.file.lists);
  return definitionDataScope(requests.needs, requests.file.table, installed);
}
