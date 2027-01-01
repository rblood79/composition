/**
 * ADR-353 Decision 1 · 8 (가) — the order a project file is opened in, and what happens when the
 * scoped attempt fails before the first screen: file → scope → library → declared origins →
 * validation, and on a failure the scope's results are dropped and the whole library is made, by its
 * own key, to validate the same file again from the start. A file the whole library refuses is
 * refused with the whole library's reason — the scope never changes what is accepted.
 *
 * The steps are given by the caller (the Publish app · a test): this module holds only the order
 * and the fallback, so every load takes the same path.
 */
import type { CatalogLibrary } from "../document/types";
import type { CatalogLibraryScope } from "./libraryScope";

/** The step a scoped attempt failed at. */
export type ScopedLoadStage =
  /** Computing the file's scope (the dependency table · the file's references). */
  | "scope"
  /** Installing the scope's bundles and making its library. */
  | "library"
  /** The origins the scope's code declared are not all in the library. */
  | "declared-origins"
  /** The file's validation against the scoped library. */
  | "validation";

export interface ScopedLoadRecovery {
  readonly stage: ScopedLoadStage;
  readonly scope: string | undefined;
  readonly cause: unknown;
}

export interface ScopedLoadSteps<Raw, Loaded> {
  /**
   * The scope `raw` needs; `undefined` = the whole library (no scoped attempt is made). A promise
   * where the scope is read from what the build shipped (the table · the definition data — Phase 3).
   */
  scopeOf(
    raw: Raw,
  ): CatalogLibraryScope | undefined | Promise<CatalogLibraryScope | undefined>;
  /** The library of `scope` (`undefined` = the whole library), its bundles installed. */
  prepare(scope: CatalogLibraryScope | undefined): Promise<CatalogLibrary>;
  /** Throws when `library` lacks an origin the scope's code declared. */
  checkDeclaredOrigins?(
    library: CatalogLibrary,
    scope: CatalogLibraryScope,
  ): void;
  /** Validate `raw` with `library` (throws with the reason it is refused). */
  validate(raw: Raw, library: CatalogLibrary): Loaded | Promise<Loaded>;
  /**
   * Whether a failed scoped attempt falls back to the whole library. Off (verification · a test of
   * the failure itself): the failure is thrown as it is.
   */
  recover: boolean;
  /** Told once per fallback — the stage, the scope and the cause (the console in the app). */
  report?(recovery: ScopedLoadRecovery): void;
  /** `true` once this load was superseded — the fallback is not started for a load nobody waits on. */
  stale?(): boolean;
}

export interface ScopedLoadResult<Loaded> {
  readonly loaded: Loaded;
  readonly library: CatalogLibrary;
  /** The fallback that ran (the load was made with the whole library), or `undefined`. */
  readonly recovered?: ScopedLoadRecovery;
}

/** Thrown where a superseded load stops instead of starting the whole-library fallback. */
export class ScopedLoadSupersededError extends Error {
  constructor() {
    super("SCOPED_LOAD_SUPERSEDED");
    this.name = "ScopedLoadSupersededError";
  }
}

export async function loadWithScope<Raw, Loaded>(
  raw: Raw,
  steps: ScopedLoadSteps<Raw, Loaded>,
): Promise<ScopedLoadResult<Loaded>> {
  const whole = async (recovered?: ScopedLoadRecovery) => {
    const library = await steps.prepare(undefined);
    return { loaded: await steps.validate(raw, library), library, recovered };
  };
  // (가): nothing of the scoped attempt is kept — the whole library is prepared under its own key
  //   and the file is validated again from the start. A file the whole library refuses is refused
  //   there, with that reason.
  const fallBack = (
    stage: ScopedLoadStage,
    scope: CatalogLibraryScope | undefined,
    cause: unknown,
  ) => {
    if (!steps.recover) throw cause;
    if (steps.stale?.()) throw new ScopedLoadSupersededError();
    const recovery: ScopedLoadRecovery = { stage, scope: scope?.key, cause };
    steps.report?.(recovery);
    return whole(recovery);
  };
  let scope: CatalogLibraryScope | undefined;
  try {
    scope = await steps.scopeOf(raw);
  } catch (cause) {
    return fallBack("scope", undefined, cause);
  }
  // (the whole library: its failure is the file's — there is nothing wider to try)
  if (!scope) return whole();
  let stage: ScopedLoadStage = "library";
  try {
    const library = await steps.prepare(scope);
    stage = "declared-origins";
    steps.checkDeclaredOrigins?.(library, scope);
    stage = "validation";
    return { loaded: await steps.validate(raw, library), library };
  } catch (cause) {
    return fallBack(stage, scope, cause);
  }
}
