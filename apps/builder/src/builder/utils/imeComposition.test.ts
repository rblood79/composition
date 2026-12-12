import { describe, expect, it } from "vitest";
import { isImeComposing } from "./imeComposition";

describe("isImeComposing", () => {
  it("native isComposing", () => {
    expect(isImeComposing({ isComposing: true })).toBe(true);
  });
  it("React synthetic event — nativeEvent.isComposing", () => {
    expect(isImeComposing({ nativeEvent: { isComposing: true } })).toBe(true);
  });
  it("Safari — compositionend 뒤 keydown 은 keyCode 229", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 229 })).toBe(true);
  });
  it("일반 Enter 는 조합 아님", () => {
    expect(isImeComposing({ isComposing: false, keyCode: 13 })).toBe(false);
    expect(isImeComposing({})).toBe(false);
  });
});
