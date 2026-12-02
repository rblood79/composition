/**
 * ADR-291 사용자 결정 3 (2026-10-29) — the most rows the session loads to run a view locally (a
 * computed field in the view · a grouping a `suffix` format cannot carry); past it the view is
 * refused (no rows, a notice) — never a quiet partial result. Its own module: the Builder's panels
 * read the number without the serializer (`serialize.ts` re-exports it).
 */
export const VIEW_LOCAL_LOAD_CAP = 10_000;
