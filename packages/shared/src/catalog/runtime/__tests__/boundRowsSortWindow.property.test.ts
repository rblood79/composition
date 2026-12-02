/**
 * 고친 버그를 속성으로 — 연결된 Table 의 정렬은 전체 행 기준이다 (ADR-310).
 *
 * - 23b1c802b: 「더 보기」 · 「페이지」 방식 Table 의 머리글 정렬이 보이던 행만 정렬했다 (250 행
 *   내림차순에서 100 번째 행이 맨 위). → 어떤 창 · 쪽 `[start, limit)` 의 행도 전체 행을 정렬한
 *   목록의 같은 자리다. 같은 값은 원래 순서를 지킨다 (안정 정렬).
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { catalogBoundRows } from "../dataBinding";
import { catalogTableStateRowSlices } from "../tableRowSlices";

const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-score", key: "score", type: "number" },
  { id: "f-name", key: "name", type: "string" },
];
const COLUMNS = [{ key: "score" }, { key: "name" }];
const BINDING = { collectionId: "data:collection:items", fieldMap: {} };

const read = (
  rows: readonly object[],
  sort: { column: string; direction: "ascending" | "descending" },
  limit: number,
  start: number,
) =>
  (
    catalogBoundRows(
      BINDING as never,
      [
        {
          id: "items",
          name: "Items",
          schema: SCHEMA,
          mockData: rows,
          useMockData: true,
        } as never,
      ],
      "items",
      limit,
      start,
      catalogTableStateRowSlices({ sort: [sort] }, COLUMNS),
    ) as unknown as readonly { key: string }[]
  ).map((row) => row.key);

const rows = fc
  .array(
    fc.record({
      // Few distinct values — ties, where stability shows.
      score: fc.integer({ min: 0, max: 6 }),
      name: fc.constantFrom("a", "b", "c", "가", "나"),
    }),
    { minLength: 1, maxLength: 60 },
  )
  .map((list) => list.map((row, i) => ({ id: `r${i}`, ...row })));

describe("bound Table rows — sorted before the window (23b1c802b)", () => {
  it("any window [start, limit) is that slice of the whole sorted list", () => {
    fc.assert(
      fc.property(
        rows,
        fc.constantFrom("score", "name"),
        fc.constantFrom("ascending" as const, "descending" as const),
        fc.nat(),
        fc.nat(),
        (list, column, direction, a, b) => {
          const sort = { column, direction };
          const whole = read(list, sort, list.length, 0);
          expect(whole).toHaveLength(list.length);
          const start = a % list.length;
          const limit = start + 1 + (b % (list.length - start));
          expect(read(list, sort, limit, start)).toEqual(
            whole.slice(start, limit),
          );
        },
      ),
      { numRuns: 300 },
    );
  });

  it("the whole sorted list is in order and stable for the numbers", () => {
    fc.assert(
      fc.property(
        rows,
        fc.constantFrom("ascending" as const, "descending" as const),
        (list, direction) => {
          const order = read(
            list,
            { column: "score", direction },
            list.length,
            0,
          );
          const byId = new Map(list.map((row) => [row.id, row]));
          const sign = direction === "ascending" ? 1 : -1;
          for (let i = 1; i < order.length; i += 1) {
            const prev = byId.get(order[i - 1]!)!;
            const next = byId.get(order[i]!)!;
            const cmp = sign * (next.score - prev.score);
            expect(cmp).toBeGreaterThanOrEqual(0);
            if (cmp === 0)
              expect(Number(next.id.slice(1))).toBeGreaterThan(
                Number(prev.id.slice(1)),
              );
          }
        },
      ),
      { numRuns: 300 },
    );
  });
});
