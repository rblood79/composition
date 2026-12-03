import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  viewCompare,
  viewEqualityKeys,
  type ViewCompareOptions,
} from "../comparison";

/**
 * Property (00b90f6cc review M4): a `date` field's time-only value (`10:30` · `10:30:15.5` · a RAC
 * `Time`-like object) compares by its time, whatever shape each side has. Before the fix a time
 * had no day, so filtering by the same value dropped the row.
 */
const DATE: ViewCompareOptions = { kind: "date" };

interface Clock {
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
}
const clock = fc.record({
  hour: fc.integer({ min: 0, max: 23 }),
  minute: fc.integer({ min: 0, max: 59 }),
  second: fc.oneof(fc.constant(0), fc.integer({ min: 0, max: 59 })),
  millisecond: fc.oneof(
    fc.constant(0),
    fc.constantFrom(100, 500, 120),
    fc.integer({ min: 0, max: 999 }),
  ),
});
const at = (t: Clock) =>
  ((t.hour * 60 + t.minute) * 60 + t.second) * 1000 + t.millisecond;
const pad = (n: number, size = 2) => String(n).padStart(size, "0");

/** Every shape a cell or a value can hold the same time in. */
function shapes(t: Clock): unknown[] {
  const hm = `${pad(t.hour)}:${pad(t.minute)}`;
  const hms = `${hm}:${pad(t.second)}`;
  const fraction = pad(t.millisecond, 3);
  const out: unknown[] = [
    `${hms}.${fraction}`,
    ` ${hms}.${fraction} `,
    {
      hour: t.hour,
      minute: t.minute,
      second: t.second,
      millisecond: t.millisecond,
    },
  ];
  // (Trailing zeros of the fraction can go: `.5` is 500 ms.)
  out.push(`${hms}.${fraction.replace(/0+$/, "") || "0"}`);
  if (t.millisecond === 0) {
    out.push(hms);
    out.push({ hour: t.hour, minute: t.minute, second: t.second });
  }
  if (t.millisecond === 0 && t.second === 0) {
    out.push(hm);
    out.push({ hour: t.hour, minute: t.minute });
  }
  return out;
}
const shaped = clock.chain((t) =>
  fc.constantFrom(...shapes(t)).map((value) => ({ t, value })),
);

describe("date field — time-only values compare by time (property)", () => {
  it("equals · before · after follow the time, across shapes", () => {
    fc.assert(
      fc.property(shaped, shaped, (cell, value) => {
        const d = at(cell.t) - at(value.t);
        expect(viewCompare("equals", cell.value, value.value, DATE)).toBe(
          d === 0,
        );
        expect(viewCompare("notEquals", cell.value, value.value, DATE)).toBe(
          d !== 0,
        );
        expect(viewCompare("before", cell.value, value.value, DATE)).toBe(
          d < 0,
        );
        expect(viewCompare("after", cell.value, value.value, DATE)).toBe(d > 0);
        expect(viewCompare("lte", cell.value, value.value, DATE)).toBe(d <= 0);
        expect(viewCompare("gte", cell.value, value.value, DATE)).toBe(d >= 0);
      }),
    );
  });

  it("a time equals itself in every other shape, and one candidate key covers them", () => {
    fc.assert(
      fc.property(clock, (t) => {
        const all = shapes(t);
        for (const a of all)
          for (const b of all)
            expect(viewCompare("equals", a, b, DATE)).toBe(true);
        expect(new Set(viewEqualityKeys(all, DATE)).size).toBe(1);
      }),
    );
  });

  it("candidate keys agree with equals", () => {
    fc.assert(
      fc.property(shaped, shaped, (a, b) => {
        const [ka, kb] = viewEqualityKeys([a.value, b.value], DATE);
        expect(ka === kb).toBe(viewCompare("equals", a.value, b.value, DATE));
      }),
    );
  });

  it("a time never equals a day", () => {
    fc.assert(
      fc.property(
        shaped,
        fc.constantFrom("2026-10-29", "2026-10-29T10:30:00", {
          year: 2026,
          month: 10,
          day: 29,
        }),
        (time, day) => {
          expect(viewCompare("equals", time.value, day, DATE)).toBe(false);
          expect(viewCompare("before", time.value, day, DATE)).toBe(false);
          expect(viewCompare("after", time.value, day, DATE)).toBe(false);
        },
      ),
    );
  });
});
