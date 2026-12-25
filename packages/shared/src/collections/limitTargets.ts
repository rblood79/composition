/**
 * What a limit cell read through a reference can be instead of a value — symbols, compared by
 * identity, apart from `limitLevel.ts` (ADR-353 Phase 4: the first load holds them, the functions
 * arrive with the data unit).
 */
/** A limit cell the caller could not read because the row it is read from is not there. */
export const LIMIT_TARGET_GONE: unique symbol = Symbol("limit-target-gone");

/**
 * ADR-343 Decision 8 — a limit cell read through a reference whose target has not come yet (loading):
 * not an absent step. A grade that needs it waits (empty) — it is never read as 「normal」.
 */
export const LIMIT_TARGET_PENDING: unique symbol = Symbol(
  "limit-target-pending",
);

/**
 * ADR-347 Decision 2 — a limit cell read through a reference whose value more than one target row
 * holds: no row is the limit's (not the first of them). The grade is 「unknown」, as a gone row's.
 */
export const LIMIT_TARGET_AMBIGUOUS: unique symbol = Symbol(
  "limit-target-ambiguous",
);
