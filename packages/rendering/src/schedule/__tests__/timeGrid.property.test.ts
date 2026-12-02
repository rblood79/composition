/**
 * 고친 버그를 속성으로 — 주 · 일 시간 격자의 DOM 순서 (ADR-323).
 *
 * - 6879f5a8f: DOM 순서가 보정된 top (보이는 시간에 맞춰 올린 자리) 을 따라 Tab 순서가 시간과 달랐다.
 * - 4953997fb: 가을 전환 날 (벽시계 한 시간이 두 번) 에 순서를 벽시계로 정해, 나중 순간이 앞에 왔다.
 *   → 하루의 조각은 전날에서 넘어온 것이 먼저, 그다음 실제 시작 순간 순서다.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { layoutScheduleTimeGrid } from "../timeGrid";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const day = Date.UTC(2026, 10, 1);
/** One zone's wall clock: from 01:00 + 1h (moments) the wall runs an hour behind — 01:00 ~ 02:00 twice. */
const fallBack = day + 2 * HOUR;
const wallOf = (instant: number) => instant - (instant >= fallBack ? HOUR : 0);

const event = (key: string) =>
  fc
    .record({
      // Moments from the evening before to the end of the day — some carried over midnight.
      start: fc.oneof(fc.integer({ min: -3 * HOUR, max: DAY - HOUR }), {
        arbitrary: fc.integer({ min: 0, max: 4 * HOUR }),
        weight: 3,
      }),
      length: fc.integer({ min: 0, max: 5 * HOUR }),
    })
    .map(({ start, length }) => {
      const startInstant = day + start;
      const endInstant = startInstant + length;
      return {
        key,
        start: wallOf(startInstant),
        end: Math.max(wallOf(endInstant), wallOf(startInstant)),
        startInstant,
        endInstant,
      };
    });

const events = fc
  .integer({ min: 1, max: 8 })
  .chain((n) =>
    fc.tuple(...Array.from({ length: n }, (_, i) => event(`e${i}`))),
  );

describe("time grid — DOM order is time order (6879f5a8f · 4953997fb)", () => {
  it("carried pieces first, then by the start moment, whatever the shown hours", () => {
    fc.assert(
      fc.property(
        events,
        fc.integer({ min: 0, max: 6 }),
        fc.integer({ min: 12, max: 24 }),
        (list, startHour, endHour) => {
          const { items } = layoutScheduleTimeGrid(list, {
            days: [day],
            dayStartMinutes: startHour * 60,
            dayEndMinutes: endHour * 60,
          });
          const byKey = new Map(list.map((e) => [e.key, e]));
          const rank = (key: string) => {
            const e = byKey.get(key)!;
            const carried = e.start < day;
            return [carried ? 0 : 1, carried ? 0 : e.startInstant] as const;
          };
          for (let i = 1; i < items.length; i += 1) {
            const [ca, ta] = rank(items[i - 1]!.key);
            const [cb, tb] = rank(items[i]!.key);
            expect(ca <= cb, JSON.stringify(items)).toBe(true);
            if (ca === cb) expect(ta).toBeLessThanOrEqual(tb);
          }
        },
      ),
      { numRuns: 500 },
    );
  });
});
