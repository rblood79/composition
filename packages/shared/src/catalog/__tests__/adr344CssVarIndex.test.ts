import { describe, expect, it, vi } from "vitest";
import { createThemeDefinition } from "../../theme/themesCollection";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../runtime/resolveThemeSnapshot";

describe("ADR-344 CSS 변수 조립 비용", () => {
  it("변수를 덮어쓸 때 이미 조립한 변수 전체를 반복 순회하지 않는다", () => {
    const nativeFindIndex = Array.prototype.findIndex;
    let comparisons = 0;
    const spy = vi
      .spyOn(Array.prototype, "findIndex")
      .mockImplementation(function (
        this: unknown[],
        predicate: (value: unknown, index: number, array: unknown[]) => unknown,
        thisArg?: unknown,
      ) {
        return nativeFindIndex.call(this, (value, index, array) => {
          if (
            value !== null &&
            typeof value === "object" &&
            "name" in value &&
            typeof value.name === "string" &&
            value.name.startsWith("--") &&
            "isDark" in value
          )
            comparisons++;
          return predicate.call(thisArg, value, index, array);
        });
      });
    let snapshot: ReturnType<typeof resolveThemeSnapshot>;
    try {
      snapshot = resolveThemeSnapshot(createThemeDefinition("index", "Index"), {
        baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
      });
    } finally {
      spy.mockRestore();
    }
    expect(snapshot.cssVars.length).toBeGreaterThan(300);
    expect(comparisons).toBeLessThanOrEqual(snapshot.cssVars.length * 2);
    expect(
      new Set(snapshot.cssVars.map((v) => `${v.isDark}:${v.name}`)).size,
    ).toBe(snapshot.cssVars.length);
  });
});
