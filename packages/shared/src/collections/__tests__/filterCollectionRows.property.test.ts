/**
 * 고친 버그를 속성으로 — 목록의 글자 검색 (ListBox · GridList · TagGroup 공용).
 *
 * - c826549b4: 세 목록이 각자 `value && String(value)…` 로 걸러 값이 `0` · `false` 인 칸은 그 글자로
 *   검색해도 행이 나오지 않았다. → 어떤 행이든 검색 칸 값의 글자 (대소문자 · 앞뒤 공백 무관) 로
 *   검색하면 그 행이 결과에 있고, 결과는 원래 행의 순서를 지킨 부분 목록이다.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { filterCollectionRows } from "../filterCollectionRows";
import type { CollectionProjectionRow } from "../resolveCollectionItems";

const FIELDS = ["label", "name", "title"] as const;
type Item = Partial<Record<(typeof FIELDS)[number], unknown>>;

const cell = fc.oneof(
  fc.constantFrom(0, false, true, 1, -3, "", null, undefined),
  fc.integer({ min: -50, max: 50 }),
  fc.string({ maxLength: 6 }),
);
const item: fc.Arbitrary<Item> = fc.record(
  { label: cell, name: cell, title: cell },
  { requiredKeys: [] },
);

const rowOf = (value: Item, i: number): CollectionProjectionRow => ({
  kind: "item",
  description: null,
  icon: null,
  avatar: null,
  isDisabled: false,
  item: value,
  itemKey: `row-${i}`,
  label: `Row ${i}`,
  rowIndex: i,
  value: null,
});

describe("filterCollectionRows — c826549b4", () => {
  it("searching a row's field text finds that row, in order", () => {
    fc.assert(
      fc.property(
        fc.array(item, { minLength: 1, maxLength: 8 }),
        fc.nat(),
        fc.constantFrom(...FIELDS),
        fc.constantFrom("", " ", "  "),
        fc.boolean(),
        (items, pick, field, pad, upper) => {
          const rows = items.map(rowOf);
          const target = pick % rows.length;
          const value = items[target][field];
          fc.pre(value != null && String(value).trim() !== "");
          const text = String(value).trim();
          const search = pad + (upper ? text.toUpperCase() : text) + pad;
          const found = filterCollectionRows<Item>(
            rows,
            undefined,
            search,
            FIELDS,
          );
          expect(found).toContain(rows[target]);
          const indexes = found.map((row) => rows.indexOf(row));
          expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
        },
      ),
      { numRuns: 500 },
    );
  });
});
