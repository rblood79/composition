/**
 * ADR-338 Decision 3 — which run-time reader compares what a Table's cell shows.
 *
 * A Table's column menu (its filter · its candidate values) and its search read the cell the
 * viewer sees. Through a reference that cell is the row's own flat value when it has one of that
 * name (`team.name` an API sent), else the target row's — an authored view and a filter bar keep
 * reading the target row (ADR-284). The same path, two readings: told apart by where the condition
 * came from — its run-time id — never by the path, and nothing is stored.
 */
/** A Column's condition in a Table's filter tree: `table-filter:<Column key>`. */
export const VIEW_COLUMN_CONDITION_PREFIX = "table-filter:";
/** A Table's search in its view (`VIEW_SEARCH_CONDITION` · `CATALOG_SCOPE_SEARCH_ID`). */
export const VIEW_SEARCH_CONDITION_ID = "table-search";
/** A Column's candidate-values view (its conditions' group id). */
export const VIEW_COLUMN_FACET_ID = "table-facet-cells";

export const viewReadsShownCell = (id: string): boolean =>
  id.startsWith(VIEW_COLUMN_CONDITION_PREFIX) ||
  id === VIEW_SEARCH_CONDITION_ID ||
  id === VIEW_COLUMN_FACET_ID;
