/**
 * The query of a binding without a view — one object, compared by identity, apart from `viewQuery.ts`
 * (ADR-353 Phase 4: the first load holds it, the functions arrive with the data unit).
 */
import type { CatalogRowQuery } from "./viewQuery";

/** The query of a binding without a view (a Table's state — a sort · a search — gives it one). */
export const CATALOG_NO_VIEW_QUERY: CatalogRowQuery = Object.freeze({
  queries: [],
  values: {},
  names: [],
});
