/**
 * ADR-353 결정 1 · 8 (가) — the steps a project file is opened with, once it is read: its scope → the
 * library of that scope → the origins that scope's code declared → validation, and on a failure
 * before the first screen the whole library, by its own key, validating the same file again
 * (`loadWithScope` holds the order and the fallback).
 *
 * Phase 3 — the scope is what the document's definition data makes (`definitionData.ts` installs the
 * rule rows · origins the document needs; a document that names most definitions, or a site drawn
 * with another design system set, takes the whole data and the whole library).
 * Phase 2 narrows the DOM implementation: once the file is validated, the DOM families its types look up
 * (`requiredSetOf(...).domFamilies` — the dependency table carries them per definition) are installed
 * before the first screen. This app imports no family — a document without a Table does not receive
 * RAC's Table. A failed install falls back to every family, once (결정 8 (가)).
 * Phase 4 narrows the feature code: the units the document uses (`featureInstall.ts`), installed with
 * the library, before the checks.
 */
import { prepareDesignSystemLibrary } from "../../../packages/shared/src/catalog/designSystem/library";
import { withDerivedEngine } from "../../../packages/shared/src/catalog/document/graph";
import type {
  CatalogDocument,
  CatalogLibrary,
} from "../../../packages/shared/src/catalog/document/types";
import {
  CATALOG_DOM_FAMILY_NAMES,
  type CatalogDomFamilyName,
} from "../../../packages/shared/src/catalog/runtime/domFamilies";
import { installCatalogDomRecovery } from "../../../packages/shared/src/catalog/runtime/domFamilyBoundary";
import { installCatalogDomFamilies } from "../../../packages/shared/src/catalog/runtime/domInstall";
import { loadThemeLadders } from "../../../packages/shared/src/catalog/runtime/themeLadders";
import { buildDependencyTable } from "../../../packages/shared/src/catalog/scope/buildDependencyTable";
import { requiredSetOf } from "../../../packages/shared/src/catalog/scope/requiredSet";
import {
  loadWithScope,
  ScopedLoadSupersededError,
  type ScopedLoadResult,
} from "../../../packages/shared/src/catalog/scope/scopedLoad";
import {
  loadedCatalogContent,
  type LoadedCatalogProject,
  type RawCatalogProject,
} from "./catalogProject";
import {
  installDocumentDefinitions,
  installWholeDefinitionData,
  wholeNextLoad,
} from "./definitionData";
import {
  documentFeatureUnits,
  installEveryFeatureUnit,
  installFeatureUnits,
} from "./featureInstall";

/**
 * Verification turns the fallback off to see a scoped failure as it is (ADR-353 결정 8 — a test
 * page sets this before the app loads). Absent = the fallback is on.
 */
const RECOVERY_SWITCH = "__compositionScopeRecovery";

/** `false` only where verification turned the fallback off (see `RECOVERY_SWITCH`). */
export function catalogScopeRecovery(): boolean {
  return (
    (globalThis as { [RECOVERY_SWITCH]?: boolean })[RECOVERY_SWITCH] !== false
  );
}

/** The DOM families `document` draws with — from the library's dependency table. */
export function documentDomFamilies(
  document: CatalogDocument,
  library: CatalogLibrary,
): CatalogDomFamilyName[] {
  const known = new Set<string>(CATALOG_DOM_FAMILY_NAMES);
  return requiredSetOf(document, dependencyTableOf(library)).domFamilies.filter(
    (name): name is CatalogDomFamilyName => known.has(name),
  );
}

/** A library's dependency table, made once — the units and the families of a load both read it. */
const dependencyTables = new WeakMap<
  CatalogLibrary,
  ReturnType<typeof buildDependencyTable>
>();
function dependencyTableOf(
  library: CatalogLibrary,
): ReturnType<typeof buildDependencyTable> {
  let table = dependencyTables.get(library);
  if (!table)
    dependencyTables.set(library, (table = buildDependencyTable(library)));
  return table;
}

/**
 * ADR-353 Phase 2 — installs the DOM families the document's types look up. On a failure (the plan ·
 * a request) every family, once — what Builder · Preview have; with the fallback off the failure is
 * the caller's.
 */
async function installDocumentDom(
  document: CatalogDocument,
  library: CatalogLibrary,
): Promise<void> {
  try {
    await installCatalogDomFamilies(documentDomFamilies(document, library));
  } catch (cause) {
    if (!catalogScopeRecovery()) throw cause;
    console.warn(
      "[publish] the document's DOM families could not be installed — installing every family",
      cause,
    );
    await installCatalogDomFamilies(CATALOG_DOM_FAMILY_NAMES);
  }
}

/**
 * ADR-353 Phase 4 — installs the feature units the document uses (the data engine · rule execution —
 * `scope/featureNeeds.ts`), before the file is validated: the document's checks read functions of
 * them. A tab that once called a function its units did not hold installs every unit (결정 4), and a
 * unit that cannot be received falls back to every unit, once (결정 8 (가)).
 */
async function installDocumentFeatures(
  document: CatalogDocument,
  library: CatalogLibrary,
): Promise<void> {
  if (wholeNextLoad()) return installEveryFeatureUnit();
  try {
    // (a file the checks will refuse may not even give its families: then every unit, and the
    //  checks say why)
    await installFeatureUnits(
      documentFeatureUnits(document, documentDomFamilies(document, library)),
    );
  } catch (cause) {
    if (!catalogScopeRecovery()) throw cause;
    console.warn(
      "[publish] the document's feature units could not be installed — installing every unit",
      cause,
    );
    await installEveryFeatureUnit();
  }
}

export async function openCatalogProject(
  raw: RawCatalogProject,
  /** `true` once another load replaced this one (its results are dropped). */
  stale: () => boolean,
): Promise<ScopedLoadResult<LoadedCatalogProject>> {
  const opened = await openWithLibrary(raw, stale);
  // 결정 8 (나) — a drawing that asks for a family the plan below did not name waits for it and is
  //   drawn again (`CatalogDomFamilyBoundary` in `App.tsx`); with recovery off the miss is the error.
  if (catalogScopeRecovery())
    installCatalogDomRecovery(({ family, kind, key }) =>
      console.warn(
        `[publish] DOM family "${family}" was not installed (${kind}: ${key}) — installed and drawn again`,
      ),
    );
  try {
    // (a replaced load installs nothing more — what a tab already received stays installed)
    if (!stale())
      await installDocumentDom(opened.loaded.document, opened.library);
    // The families came over the network: another file may have been opened meanwhile. This load
    // ends here — its session would be shown after, over, the newer file's.
    if (stale()) throw new ScopedLoadSupersededError();
  } catch (cause) {
    // (the caller has no project to release yet — the validated file's Blob URLs are this load's)
    opened.loaded.dispose();
    throw cause;
  }
  return opened;
}

function openWithLibrary(
  raw: RawCatalogProject,
  stale: () => boolean,
): Promise<ScopedLoadResult<LoadedCatalogProject>> {
  return loadWithScope(raw, {
    // ADR-353 Phase 3 — the definition data the document needs is installed here; its scope is what
    //   that data makes (`undefined`: the whole data — the dev server · a document that names most
    //   definitions · a stored design system set).
    scopeOf: (file) =>
      installDocumentDefinitions(
        file.content.document,
        file.content.designSystem !== undefined,
      ),
    prepare: async (scope) => {
      // (the whole library is made from the whole data — also the fallback of a failed scope)
      if (!scope) await installWholeDefinitionData();
      // ADR-302 — the theme ladder chunk with the library: a non-default theme's first paint is its own colors.
      const [library] = await Promise.all([
        prepareDesignSystemLibrary(undefined, scope),
        loadThemeLadders(),
      ]);
      if (!stale())
        await installDocumentFeatures(
          raw.content.document as CatalogDocument,
          library,
        );
      return library;
    },
    validate: (file, library) => {
      // (a replaced load makes no Blob URLs — the read holds bytes only)
      if (stale()) throw new ScopedLoadSupersededError();
      // (a check that reads a computed field waits for the formula engine — not a failed scope)
      return withDerivedEngine(() =>
        loadedCatalogContent(file.content, library, file.assets),
      );
    },
    recover: catalogScopeRecovery(),
    report: ({ stage, scope, cause }) =>
      console.warn(
        `[publish] the scoped load failed at "${stage}" (scope ${scope ?? "—"}) — opened with the whole library`,
        cause,
      ),
    stale,
  });
}
