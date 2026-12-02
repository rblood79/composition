/**
 * 고친 버그를 속성으로 — schedule span (ADR-323).
 *
 * - 6879f5a8f: 종일 일정의 끝 < 시작을 날로 넓힌 뒤에 비교해 같은 날의 거꾸로 된 일정을 하루짜리로
 *   받았다 → 끝 순간이 시작 순간보다 앞이면 언제나 `reversed`, 받은 기간은 끝 ≥ 시작.
 * - 6879f5a8f: `keepZeroLength` (Gantt 마일스톤) 인데 끝 없는 날짜 값이 하루가 됐다
 *   → `keepZeroLength` 이고 끝이 없는 종일 값은 길이 0.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { readScheduleSpan } from "../scheduleSpan";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const ZONES = [
  "UTC",
  "Asia/Seoul",
  "America/New_York",
  "America/Havana",
  "Europe/London",
  "Australia/Lord_Howe",
  "Pacific/Chatham",
] as const;
const base = Date.UTC(2026, 0, 1);

const instant = fc.integer({ min: 0, max: 365 * DAY }).map((d) => base + d);
const zone = fc.constantFrom(...ZONES);

describe("readScheduleSpan — properties of fixed bugs", () => {
  it("an end moment before the start moment is always refused; an accepted span never runs backwards (6879f5a8f)", () => {
    fc.assert(
      fc.property(
        instant,
        // Mostly near the start — the same day, where widening to days hid the order.
        fc.oneof(
          { arbitrary: fc.integer({ min: -DAY, max: DAY }), weight: 3 },
          fc.integer({ min: -30 * DAY, max: 30 * DAY }),
        ),
        fc.boolean(),
        fc.boolean(),
        zone,
        fc.integer({ min: 0, max: 600 }),
        (start, delta, allDay, keepZeroLength, timeZone, minutes) => {
          const end = start + delta;
          const result = readScheduleSpan(
            { start, end, allDay },
            { timeZone, defaultDurationMinutes: minutes, keepZeroLength },
          );
          if (end < start) {
            expect(result).toEqual({ ok: false, reason: "reversed" });
          } else {
            expect(result.ok).toBe(true);
            if (!result.ok) return;
            expect(result.span.end).toBeGreaterThanOrEqual(result.span.start);
            expect(result.span.wallEnd).toBeGreaterThanOrEqual(
              result.span.wallStart,
            );
          }
        },
      ),
      { numRuns: 500 },
    );
  });

  it("with keepZeroLength, an all-day value without an end has no length (6879f5a8f)", () => {
    fc.assert(
      fc.property(
        instant,
        fc.boolean(),
        zone,
        fc.constantFrom(undefined, null, ""),
        (start, asDateText, timeZone, end) => {
          const value = asDateText
            ? new Date(start).toISOString().slice(0, 10)
            : start;
          const result = readScheduleSpan(
            { start: value, end, allDay: true },
            { timeZone, defaultDurationMinutes: 30, keepZeroLength: true },
          );
          expect(result.ok).toBe(true);
          if (!result.ok) return;
          expect(result.span.wallEnd).toBe(result.span.wallStart);
          expect(result.span.end).toBe(result.span.start);
        },
      ),
      { numRuns: 200 },
    );
  });
});
