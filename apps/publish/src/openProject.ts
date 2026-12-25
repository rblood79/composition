/**
 * ADR-353 결정 1 · 8 (가) — the steps a project file is opened with, once it is read: its scope → the
 * library of that scope → the origins that scope's code declared → validation, and on a failure
 * before the first screen the whole library, by its own key, validating the same file again
 * (`loadWithScope` holds the order and the fallback).
 *
 * Phase 1: every file is opened with the whole library — the scope is `undefined`, so no scoped
 * attempt is made and nothing here changes what a visitor gets. From Phase 2 on `scopeOf` is the
 * file's required set (`requiredSetOf(raw.content.document, <the build's dependency table>)`).
 */
import { prepareDesignSystemLibrary } from "../../../packages/shared/src/catalog/designSystem/library";
import { loadThemeLadders } from "../../../packages/shared/src/catalog/runtime/themeLadders";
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

/**
 * Verification turns the fallback off to see a scoped failure as it is (ADR-353 결정 8 — a test
 * page sets this before the app loads). Absent = the fallback is on.
 */
const RECOVERY_SWITCH = "__compositionScopeRecovery";

export function openCatalogProject(
  raw: RawCatalogProject,
  /** `true` once another load replaced this one (its results are dropped). */
  stale: () => boolean,
): Promise<ScopedLoadResult<LoadedCatalogProject>> {
  return loadWithScope(raw, {
    scopeOf: () => undefined,
    prepare: async (scope) => {
      // ADR-302 — the theme ladder chunk with the library: a non-default theme's first paint is its own colors.
      const [library] = await Promise.all([
        prepareDesignSystemLibrary(undefined, scope),
        loadThemeLadders(),
      ]);
      return library;
    },
    validate: (file, library) => {
      // (a replaced load makes no Blob URLs — the read holds bytes only)
      if (stale()) throw new ScopedLoadSupersededError();
      return loadedCatalogContent(file.content, library, file.assets);
    },
    recover:
      (globalThis as { [RECOVERY_SWITCH]?: boolean })[RECOVERY_SWITCH] !==
      false,
    report: ({ stage, scope, cause }) =>
      console.warn(
        `[publish] the scoped load failed at "${stage}" (scope ${scope ?? "—"}) — opened with the whole library`,
        cause,
      ),
    stale,
  });
}
