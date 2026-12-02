/**
 * 고친 버그를 속성으로 — SkeletonCollection 반복 수 (ADR-314).
 *
 * - e970500f1: 템플릿 높이 + 행 간격 = 0 이면 높이를 정한 CardView 의 grid 행 추가가 끝나지 않아
 *   Preview · Publish 탭이 멈췄고, waterfall 은 안전 상한 10,000 개를 그렸다.
 *   → 반복 수는 언제나 끝나고, 채울 높이를 한 줄의 높이로 나눈 만큼 (+ 지금 줄) 을 넘지 않는다.
 *     한 줄이 높이를 더하지 않으면 지금 줄 (grid) · 열마다 하나 (waterfall) 에서 멈춘다.
 *
 * 원본 결함은 무한 루프라 원복하면 이 테스트는 끝나지 않는다 (RED = 시간 초과).
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  catalogGridSkeletonCount,
  catalogWaterfallSkeletonCount,
} from "../skeletonRepeat";

const size = fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 400 }));
const viewport = fc.option(fc.integer({ min: 0, max: 4000 }), {
  nil: undefined,
});

describe("skeleton repeat counts — properties of fixed bugs (e970500f1)", () => {
  it("grid: the count is bounded by the current row plus the rows that fit the viewport", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }),
        fc.integer({ min: 0, max: 40 }),
        size,
        size,
        viewport,
        (columns, existing, itemHeight, gap, viewportHeight) => {
          const count = catalogGridSkeletonCount({
            columns,
            existing,
            itemHeight,
            gap,
            viewportHeight,
          });
          const step = itemHeight + gap;
          const rows = Math.ceil((existing + 1) / columns);
          const fill =
            viewportHeight === undefined
              ? 1
              : step > 0
                ? Math.ceil(viewportHeight / step)
                : 0;
          expect(count).toBeGreaterThanOrEqual(1);
          expect(count).toBeLessThanOrEqual(columns * (rows + fill));
          // At least the skeleton's own row to its end.
          expect(count).toBeGreaterThanOrEqual(columns * rows - existing);
        },
      ),
      { numRuns: 500 },
    );
  });

  it("waterfall: one item in every column at least, and no more than the viewport takes", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 2000 }), {
          minLength: 1,
          maxLength: 6,
        }),
        size,
        size,
        viewport,
        (columnHeights, itemHeight, gap, viewportHeight) => {
          const count = catalogWaterfallSkeletonCount({
            columnHeights,
            itemHeight,
            gap,
            viewportHeight,
          });
          const step = itemHeight + gap;
          const columns = columnHeights.length;
          expect(count).toBeGreaterThanOrEqual(columns);
          const top = Math.max(viewportHeight ?? 0, ...columnHeights);
          const reach =
            step > 0 ? Math.ceil((top - Math.min(...columnHeights)) / step) : 0;
          expect(count).toBeLessThanOrEqual(columns * (reach + 2));
        },
      ),
      { numRuns: 500 },
    );
  });
});
