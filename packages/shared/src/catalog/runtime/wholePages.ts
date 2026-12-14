/**
 * Every page of one query, published at once (ADR-323 — a schedule's period; ADR-327 Decision 9 — a
 * Chart's view): the pages are read in turn up to `cap` rows. Past the cap, a page that did not go
 * on (the same cursor · no row) or fewer rows than the answer's total throw — the caller shows the
 * query's readers nothing rather than part of it.
 */
export type CatalogQueryPage = {
  items: unknown;
  cursor?: string;
  total?: number;
};

/** The query is past the cap (the other errors: a page that did not go on · fewer rows than the total). */
export class CatalogPagesOverCapError extends Error {}
/** The answer ended with fewer rows than its own total said (no next page named). */
export class CatalogPagesIncompleteError extends Error {}

export async function catalogCompletePages(
  first: CatalogQueryPage,
  cap: number,
  load: (cursor: string) => Promise<CatalogQueryPage>,
  {
    inferredNextPage = false,
    what = "조회",
  }: { inferredNextPage?: boolean; what?: string } = {},
): Promise<CatalogQueryPage> {
  const cursors = new Set<string>();
  const rows: unknown[] = [];
  let page = first;
  let total = first.total;
  for (;;) {
    const items = Array.isArray(page.items)
      ? page.items
      : page.items == null
        ? []
        : [page.items];
    const count = rows.length + items.length;
    total = page.total ?? total;
    // (ADR-327 수리 검증 2 — a page that names a cursor already asked for is the server going round:
    //  its rows may be a page already here, so the total reached by them proves nothing.)
    if (page.cursor !== undefined && cursors.has(page.cursor))
      throw new Error(`${what}의 다음 쪽이 진행되지 않습니다.`);
    // (ADR-327 수리 검증 M1 — the total is here: a numbered page format still names a next page
    //  after a full last one. Exactly the cap is within it.)
    if (total !== undefined && count >= total && count <= cap) {
      rows.push(...items);
      return { items: rows, total };
    }
    if (
      count > cap ||
      (total ?? 0) > cap ||
      (count === cap && page.cursor !== undefined && !inferredNextPage)
    )
      throw new CatalogPagesOverCapError(`${what}가 ${cap}행을 초과했습니다.`);
    rows.push(...items);
    if (page.cursor === undefined) {
      if (total !== undefined && rows.length < total)
        throw new CatalogPagesIncompleteError(
          `${what}가 모든 행을 반환하지 않았습니다.`,
        );
      return { items: rows, total };
    }
    if (!items.length && cursors.size > 0)
      throw new Error(`${what}의 다음 쪽이 진행되지 않습니다.`);
    cursors.add(page.cursor);
    page = await load(page.cursor);
  }
}
