/**
 * ADR-345 Phase 2 (2c) — a design system set's code library. The library freezes the rule table and
 * token pixels it was read from (`codeCatalogLibrary.ts` — rule references · `sourcePixels`), so each
 * set has its own, read under that set's values with no theme installed (the values "no theme" means
 * for that set). Building is asynchronous (its revision is a digest) and the session's set switch is
 * a synchronous step: a set is prepared first (`prepareDesignSystemLibrary`), and the switch only
 * reads what was prepared (`preparedDesignSystemLibrary`).
 *
 * Preview · Publish may import this module — it runs no CSS generator.
 */
import {
  catalogLibraryFromInputs,
  codeCatalogLibraryInputs,
} from "../document/codeCatalogLibrary";
import { catalogLibraryIdentityChange } from "../document/library";
import type { CatalogLibrary } from "../document/types";
import { CatalogValidationError } from "../document/validation";
import { installedThemeSnapshot, installThemeMaps } from "../runtime/themeMaps";
import { setActiveDesignSystem } from "./active";
import { markDesignSystemPrepared } from "./registry";
import { candidateSnapshot } from "./candidateTokens";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

const keyOf = (set: ActiveDesignSystem) => `${set.id}@${set.revision}`;

/** The set each library was read from — a library made elsewhere (a fixture) is the default set's. */
const builtFrom = new WeakMap<CatalogLibrary, ActiveDesignSystem>();

export function libraryDesignSystem(
  library: CatalogLibrary,
): ActiveDesignSystem {
  return builtFrom.get(library) ?? SPECTRUM2_DESIGN_SYSTEM;
}

const prepared = new Map<
  string,
  { set: ActiveDesignSystem; library: CatalogLibrary }
>();
const pending = new Map<string, Promise<CatalogLibrary>>();
const listeners = new Set<(set: ActiveDesignSystem) => void>();

/** The library prepared for `set`, or `undefined` (a switch to it is refused until it is). */
export function preparedDesignSystemLibrary(
  set: ActiveDesignSystem,
): CatalogLibrary | undefined {
  const entry = prepared.get(keyOf(set));
  return entry?.set === set ? entry.library : undefined;
}

/** Calls `listener` when a set's library is prepared (a theme waiting for it is applied again). */
export function onDesignSystemPrepared(
  listener: (set: ActiveDesignSystem) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Tell the waiting themes `set` is the one to draw (again): its library was prepared before, so the
 * prepare listener does not fire — a stored set whose older content came back (an undo) is current
 * again.
 */
export function notifyDesignSystemCurrent(set: ActiveDesignSystem): void {
  for (const listener of [...listeners]) listener(set);
}

/**
 * Read `read` under `set`'s values: the set is active and its tokens are installed (no theme),
 * then the active set and the installed theme are put back. `read` must be synchronous — nothing
 * else may run while another set's values are installed.
 */
export function withDesignSystemValues<T>(
  set: ActiveDesignSystem,
  read: () => T,
): T {
  const previousSnapshot = installedThemeSnapshot();
  const previousSet = setActiveDesignSystem(set);
  try {
    installThemeMaps(
      set === SPECTRUM2_DESIGN_SYSTEM ? null : candidateSnapshot(set.tokens),
    );
    return read();
  } finally {
    setActiveDesignSystem(previousSet);
    installThemeMaps(previousSnapshot);
  }
}

/** Build `set`'s code library (light — the library's theme-agnostic values). */
export async function buildDesignSystemLibrary(
  set: ActiveDesignSystem,
): Promise<CatalogLibrary> {
  const inputs = withDesignSystemValues(set, () =>
    codeCatalogLibraryInputs("light"),
  );
  const library = await catalogLibraryFromInputs(inputs);
  builtFrom.set(library, set);
  return library;
}

/**
 * Prepare `set`'s library once per `<id>@<revision>` (the same promise to every caller; no set =
 * the default set — the library a session opens projects with). The Builder prepares another set
 * only after its generator-side checks pass (2b's contract).
 */
export function prepareDesignSystemLibrary(
  set: ActiveDesignSystem = SPECTRUM2_DESIGN_SYSTEM,
): Promise<CatalogLibrary> {
  const ready = preparedDesignSystemLibrary(set);
  if (ready) return Promise.resolve(ready);
  const key = keyOf(set);
  const running = pending.get(key);
  if (running) return running;
  const build = buildDesignSystemLibrary(set).then(
    async (library) => {
      // (A set changes values, not identity — a library that names other definitions · templates
      //  · bindings is refused here, before any switch reads it.)
      if (set !== SPECTRUM2_DESIGN_SYSTEM) {
        const changed = catalogLibraryIdentityChange(
          await prepareDesignSystemLibrary(),
          library,
        );
        if (changed)
          throw new CatalogValidationError(
            "LIBRARY_IDENTITY_CHANGED",
            `library.${changed}`,
          );
      }
      pending.delete(key);
      if (!prepared.has(key)) prepared.set(key, { set, library });
      markDesignSystemPrepared(set);
      const kept = prepared.get(key)!.library;
      for (const listener of [...listeners]) listener(set);
      return kept;
    },
    (error: unknown) => {
      pending.delete(key);
      throw error;
    },
  );
  pending.set(key, build);
  return build;
}
