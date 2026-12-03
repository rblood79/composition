/**
 * 고친 버그를 속성으로 — date axis (ADR-323).
 *
 * 각 속성은 한 번 고친 결함이 어긴 일반 규칙이다. 고친 커밋의 한 입력 (정답표) 은
 * `dateAxis.test.ts` 에 있고, 여기는 그 규칙을 임의 입력으로 확인한다.
 *
 * - 4953997fb: 요약 막대의 끝 당기기를 자식 순회 안에서 해 자식 순서에 따라 폭이 바뀌었다
 *   → 요약 막대는 자식 순서와 무관하다.
 * - 4953997fb: 자정이 두 번 오는 날 창 시작의 실제 길이 작업을 `x2 <= 0` 으로 버렸다
 *   → 창 안에서 시작하는 실제 길이 작업은 늘 막대를 갖는다.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { createDateAxis, layoutDateAxisRows } from "../dateAxis";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const axisStart = Date.UTC(2026, 10, 1);
const axis = createDateAxis({
  start: axisStart,
  end: axisStart + 3 * DAY,
  scale: "day",
  unitWidth: 1440,
});

/**
 * One zone's wall clock with a fall-back transition a day and five hours in: from then on the wall
 * runs an hour behind, so a later moment can show an earlier wall time. A moment has one wall time.
 */
const fallBack = axisStart + DAY + 5 * HOUR;
const wallOf = (instant: number) => instant - (instant >= fallBack ? HOUR : 0);

const child = (key: string) =>
  fc
    .record({
      startAt: fc.oneof(
        fc.integer({ min: 0, max: 2 * DAY }),
        // The repeated hour, where the order of walls and moments disagree.
        {
          arbitrary: fc.integer({ min: DAY + 4 * HOUR, max: DAY + 6 * HOUR }),
          weight: 3,
        },
      ),
      length: fc.oneof(
        fc.integer({ min: 0, max: HOUR / 2 }),
        fc.integer({ min: 0, max: 6 * HOUR }),
      ),
    })
    .map(({ startAt, length }) => {
      const startInstant = axisStart + startAt;
      const endInstant = startInstant + length;
      return {
        key,
        parentKey: "P",
        startInstant,
        endInstant,
        start: wallOf(startInstant),
        end: wallOf(endInstant),
      };
    });

const children = fc
  .integer({ min: 2, max: 6 })
  .chain((n) =>
    fc.tuple(...Array.from({ length: n }, (_, i) => child(`c${i}`))),
  );

describe("dateAxis — properties of fixed bugs", () => {
  it("a summary bar does not depend on its children's order (4953997fb)", () => {
    fc.assert(
      fc.property(
        children.chain((list) =>
          fc.tuple(
            fc.constant(list),
            fc.shuffledSubarray(list, {
              minLength: list.length,
              maxLength: list.length,
            }),
          ),
        ),
        ([list, shuffled]) => {
          const summary = (rows: readonly object[]) =>
            layoutDateAxisRows(axis, [{ key: "P" }, ...(rows as never[])], {
              rowHeight: 20,
            }).bars[0];
          expect(summary(shuffled)).toEqual(summary(list));
        },
      ),
      { numRuns: 1000 },
    );
  });

  it("a task with real length that starts inside the window always has a bar (4953997fb)", () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 3 * DAY - 1 })),
        fc.integer({ min: 1, max: 6 * HOUR }),
        // The end's wall can be up to an hour behind (a repeated wall hour), even before the start's.
        fc.integer({ min: -HOUR, max: 6 * HOUR }),
        (startOffset, realLength, wallLength) => {
          const start = axisStart + startOffset;
          const { bars } = layoutDateAxisRows(
            axis,
            [
              {
                key: "t",
                start,
                end: start + wallLength,
                startInstant: start + HOUR,
                endInstant: start + HOUR + realLength,
              },
            ],
            { rowHeight: 20 },
          );
          expect(bars[0]).not.toBeNull();
          expect(bars[0]!.width).toBeGreaterThanOrEqual(0);
        },
      ),
      { numRuns: 300 },
    );
  });
});
