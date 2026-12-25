/**
 * ADR-345 Phase 2 (2c) — a design system set's code library. The library freezes the rule table and
 * token pixels it was read from (`codeCatalogLibrary.ts` — rule references · `sourcePixels`), so each
 * set has its own, read under that set's values with no theme installed (the values "no theme" means
 * for that set). Building is asynchronous (its revision is a digest) and the session's set switch is
 * a synchronous step: a set is prepared first (`prepareDesignSystemLibrary`), and the switch only
 * reads what was prepared (`preparedDesignSystemLibrary`).
 *
 * ADR-353 — a library is made for `(set, scope)`: the whole library (`FULL_SCOPE_KEY`, no scope
 * given) is what the Builder · Preview · tests read; a Publish load may read a document's scope.
 * Every cache here is keyed on both — a whole library never reads back a scoped one (Decision 3 · 8).
 *
 * Preview · Publish may import this module — it runs no CSS generator.
 */
import {
  catalogLibraryFromInputs,
  codeCatalogLibraryInputs,
} from "../document/codeCatalogLibrary";
import {
  FULL_SCOPE_KEY,
  type CatalogLibraryScope,
  type LibraryValidationLists,
} from "../scope/libraryScope";
import { catalogLibraryIdentityChange } from "../document/library";
import type { CatalogLibrary } from "../document/types";
import { CatalogValidationError } from "../document/validation";
import { installedThemeSnapshot, installThemeMaps } from "../runtime/themeMaps";
import {
  activeLibraryScopeKey,
  designSystemKey,
  setActiveDesignSystem,
} from "./active";
import { markDesignSystemPrepared } from "./registry";
import { candidateSnapshot } from "./candidateTokens";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem } from "./types";

/** The set each library was read from — a library made elsewhere (a fixture) is the default set's. */
const builtFrom = new WeakMap<CatalogLibrary, ActiveDesignSystem>();
/** The scope each scoped library was read for — a library without one is the whole library. */
const scopedFor = new WeakMap<CatalogLibrary, CatalogLibraryScope>();

/** The scope `library` was made for; `undefined` = the whole library. */
export function libraryScope(
  library: CatalogLibrary,
): CatalogLibraryScope | undefined {
  return scopedFor.get(library);
}

/** `<set key>|<scope key>` — what a prepared library is kept under. */
function libraryKey(
  set: ActiveDesignSystem,
  scope: CatalogLibraryScope | undefined,
): string {
  return `${designSystemKey(set)}|${scope?.key ?? FULL_SCOPE_KEY}`;
}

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

/**
 * The library prepared for `set` in `scope` (none = the whole library), or `undefined` (a switch
 * to it is refused until it is).
 */
export function preparedDesignSystemLibrary(
  set: ActiveDesignSystem,
  scope?: CatalogLibraryScope,
): CatalogLibrary | undefined {
  const entry = prepared.get(libraryKey(set, scope));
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
  // (a library read sees the whole table of `set` — the scope it is cut to is the reader's)
  const previousScope = activeLibraryScopeKey();
  const previousSet = setActiveDesignSystem(set);
  try {
    installThemeMaps(
      set === SPECTRUM2_DESIGN_SYSTEM ? null : candidateSnapshot(set.tokens),
    );
    return read();
  } finally {
    setActiveDesignSystem(previousSet, previousScope);
    installThemeMaps(previousSnapshot);
  }
}

/** The default set's whole lists (its tokens · the binding ids · the execution vocabulary). */
let defaultLists: LibraryValidationLists | undefined;
/** Every other set's whole token list, in its full-install order (`<id>@<revision>`). */
const wholeTokens = new Map<
  string,
  { set: ActiveDesignSystem; tokens: LibraryValidationLists["tokens"] }
>();

/**
 * ADR-353 Phase 3 — the default set's whole lists as the build made them. A Publish document that
 * installs only its scope has no whole table to read them from; given before the first scoped
 * library, they are what `designSystemValidationLists()` returns for the default set.
 */
export function provideDefaultValidationLists(
  lists: LibraryValidationLists,
): void {
  defaultLists ??= lists;
}

/**
 * ADR-353 Decision 4 · 7 — what a scoped library of `set` is validated against: `set`'s whole
 * token list as its full install makes it (its order and content — never the default set's ids
 * with `set`'s values), with the default set's binding ids and execution vocabulary (the same for
 * every set). Read once per set from the whole generation.
 */
export function designSystemValidationLists(
  set: ActiveDesignSystem = SPECTRUM2_DESIGN_SYSTEM,
): LibraryValidationLists {
  const whole = (of: ActiveDesignSystem) =>
    withDesignSystemValues(of, () => codeCatalogLibraryInputs("light"));
  if (!defaultLists) {
    const inputs = whole(SPECTRUM2_DESIGN_SYSTEM);
    defaultLists = {
      tokens: [...inputs.tokens.values()],
      bindingIds: inputs.bindingIds,
      ...inputs.execution,
    };
  }
  if (set === SPECTRUM2_DESIGN_SYSTEM) return defaultLists;
  const key = designSystemKey(set);
  let entry = wholeTokens.get(key);
  if (entry?.set !== set) {
    entry = { set, tokens: [...whole(set).tokens.values()] };
    wholeTokens.set(key, entry);
  }
  return { ...defaultLists, tokens: entry.tokens };
}

/**
 * Build `set`'s code library (light — the library's theme-agnostic values). With `scope` the
 * library holds that scope's definitions · templates and the whole validation lists.
 */
export async function buildDesignSystemLibrary(
  set: ActiveDesignSystem,
  scope?: CatalogLibraryScope,
): Promise<CatalogLibrary> {
  const lists = scope ? designSystemValidationLists(set) : undefined;
  const inputs = withDesignSystemValues(set, () =>
    codeCatalogLibraryInputs(
      "light",
      scope && lists ? { scope, lists } : undefined,
    ),
  );
  const library = await catalogLibraryFromInputs(inputs);
  builtFrom.set(library, set);
  if (scope) scopedFor.set(library, scope);
  return library;
}

/**
 * Prepare `set`'s library once per `<id>@<revision>` and scope (the same promise to every caller;
 * no set = the default set — the library a session opens projects with; no scope = the whole
 * library). The Builder prepares another set only after its generator-side checks pass (2b's
 * contract).
 */
export function prepareDesignSystemLibrary(
  set: ActiveDesignSystem = SPECTRUM2_DESIGN_SYSTEM,
  scope?: CatalogLibraryScope,
): Promise<CatalogLibrary> {
  const ready = preparedDesignSystemLibrary(set, scope);
  if (ready) return Promise.resolve(ready);
  const key = libraryKey(set, scope);
  const running = pending.get(key);
  if (running) return running;
  const build = buildDesignSystemLibrary(set, scope).then(
    async (library) => {
      // (A set changes values, not identity — a library that names other definitions · templates
      //  · bindings is refused here, before any switch reads it.)
      if (set !== SPECTRUM2_DESIGN_SYSTEM) {
        // (the default library of the same scope — the two hold the same definitions)
        const changed = catalogLibraryIdentityChange(
          await prepareDesignSystemLibrary(undefined, scope),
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
