import { describe, expect, it } from "vitest";
import { catalogTimelineDateText } from "../timelineDate";

/**
 * ADR-335 Phase 1 — a Timeline date Text's words in the site's language (the completeness table's
 * 「날짜는 ISO 글자 그대로」). A day · a wall clock read as written in any time zone (the run under
 * `TZ=America/Los_Angeles` and `TZ=Asia/Seoul` gives the same words); an offset is an instant.
 */
describe("ADR-335 — catalogTimelineDateText", () => {
  it("a day, a day and time — as written, by language", () => {
    expect(catalogTimelineDateText("2026-11-24", "en-US")).toBe(
      "November 24, 2026",
    );
    expect(catalogTimelineDateText("2026-11-24", "ko-KR")).toBe(
      "2026년 11월 24일",
    );
    expect(catalogTimelineDateText("2026-01-01", "en-US")).toBe(
      "January 1, 2026",
    );
    expect(catalogTimelineDateText("2026-11-21T09:30", "en-US")).toBe(
      "November 21, 2026 at 9:30 AM",
    );
    expect(catalogTimelineDateText("2026-11-21T23:30:15", "ko-KR")).toBe(
      "2026년 11월 21일 오후 11:30",
    );
  });
  it("an offset is an instant (a valid date either way); a non-date stays as written", () => {
    expect(catalogTimelineDateText("2026-11-21T09:30Z", "en-US")).toMatch(
      /^November 2[01], 2026 at /,
    );
    expect(catalogTimelineDateText("2026-11-24 soon", "en-US")).toBe(
      "2026-11-24 soon",
    );
    expect(catalogTimelineDateText("2026-13-45", "en-US")).toBe("2026-13-45");
  });
});
