/**
 * ADR-345 — the default design system set's id (`spectrum2`). Its own module so the document's
 * validation reads it without the set's rule table: a theme never writes it (absent = the default).
 */
export const DEFAULT_DESIGN_SYSTEM_ID = "spectrum2";

/** The built-in shadcn/ui set's id (`shadcn/index.ts`). */
export const SHADCN_DESIGN_SYSTEM_ID = "shadcn";

/** The built-in formula set's id (`formula/index.ts` — its display name is "X"). */
export const FORMULA_DESIGN_SYSTEM_ID = "formula";

/** ADR-345 Phase 4 — the shape of a set id (a stored set's `definition.id`). */
export const DESIGN_SYSTEM_ID_PATTERN = /^[a-z][a-z0-9-]{0,63}$/;

/**
 * ADR-345 Phase 4 — the ids a project-stored set may not take: the default set and the built-in sets
 * (the registry is keyed by id, so a stored `shadcn` would replace the built-in one). A built-in set
 * added to the Builder's list (`catalogRuntime/designSystem.ts` `BUILT_IN_DESIGN_SYSTEMS`) goes here
 * too — a test holds the two lists equal.
 */
export const RESERVED_DESIGN_SYSTEM_IDS: ReadonlySet<string> = new Set([
  DEFAULT_DESIGN_SYSTEM_ID,
  SHADCN_DESIGN_SYSTEM_ID,
  FORMULA_DESIGN_SYSTEM_ID,
]);
