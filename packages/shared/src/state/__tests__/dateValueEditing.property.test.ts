/**
 * 고친 버그를 속성으로 — 날짜 편집은 ISO 원본을 보존한다.
 *
 * - d87e99c9b: 선택기용 투영 (분 단위 `slice` · host `Date` 변환) 을 그대로 저장해
 *   `10:30:15.500Z` 를 편집하면 초 · 소수초 · 시간대가 사라졌다.
 *   → (1) 손대지 않은 왕복은 원문 그대로다. (2) 분만 바꾼 편집은 원문의 날짜 · 시 · 초 · 소수초 자리수 ·
 *     offset · IANA 시간대를 지킨다.
 *
 * 한 입력씩의 정답표는 `dateValueEditing.test.ts`.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  dateValueFromNativeInput,
  nativeDateInputOf,
} from "../dateValueEditing";

const pad = (n: number, w = 2) => String(n).padStart(w, "0");

const date = fc
  .tuple(
    fc.integer({ min: 1900, max: 2100 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
  )
  .map(([y, m, d]) => `${y}-${pad(m)}-${pad(d)}`);

/** `hh:mm`, `hh:mm:ss`, `hh:mm:ss.f…` (1 ~ 9 digits). */
const time = fc
  .record({
    h: fc.integer({ min: 0, max: 23 }),
    mi: fc.integer({ min: 0, max: 59 }),
    s: fc.option(fc.integer({ min: 0, max: 59 }), { nil: undefined }),
    f: fc.option(fc.stringMatching(/^\d{1,9}$/), { nil: undefined }),
  })
  .map(({ h, mi, s, f }) => ({
    text: `${pad(h)}:${pad(mi)}${s === undefined ? "" : `:${pad(s)}${f === undefined ? "" : `.${f}`}`}`,
    minute: mi,
  }));

/** Fixed offsets only — an IANA zone's offset is derived (a valid one for the wall time). */
const offset = fc.oneof(
  fc.constant(""),
  fc.constant("Z"),
  fc
    .tuple(
      fc.constantFrom("+", "-"),
      fc.integer({ min: 0, max: 14 }),
      fc.constantFrom(0, 30, 45),
    )
    .map(([sign, h, m]) => `${sign}${pad(h)}:${pad(m)}`),
);
const zone = fc.constantFrom("", "[UTC]", "[Asia/Seoul]", "[Asia/Kolkata]");

const value = fc.oneof(
  date,
  time.map((t) => t.text),
  fc
    .tuple(date, time, offset, zone)
    // An IANA zone takes the zone's own offset or none (a mismatched one is no valid value).
    .map(([d, t, o, z]) => `${d}T${t.text}${z === "" ? o : ""}${z}`),
);

describe("lossless date editing — properties of a fixed bug (d87e99c9b)", () => {
  it("an untouched round trip keeps the stored text", () => {
    fc.assert(
      fc.property(value, (stored) => {
        expect(
          dateValueFromNativeInput(stored, nativeDateInputOf(stored).value),
        ).toBe(stored);
      }),
      { numRuns: 1000 },
    );
  });

  it("changing the minute keeps the date, hour, seconds, fraction digits, offset and zone", () => {
    fc.assert(
      fc.property(
        date,
        time,
        offset,
        fc.integer({ min: 0, max: 59 }),
        (d, t, o, minute) => {
          const stored = `${d}T${t.text}${o}`;
          const native = nativeDateInputOf(stored);
          // (Beyond milliseconds the field is exact text — not a picker.)
          if (native.type !== "datetime-local") return;
          // The picker shows the stored wall clock; the browser hands back `…THH:MM[:SS[.fff]]`.
          const edited = native.value.replace(
            /T(\d{2}):\d{2}/,
            (_, h: string) => `T${h}:${pad(minute)}`,
          );
          const result = dateValueFromNativeInput(stored, edited);
          const expected = stored.replace(
            /T(\d{2}):\d{2}/,
            (_, h: string) => `T${h}:${pad(minute)}`,
          );
          expect(result).toBe(expected);
        },
      ),
      { numRuns: 1000 },
    );
  });
});
