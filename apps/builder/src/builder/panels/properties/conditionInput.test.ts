import { describe, expect, it } from "vitest";
import { valueFromText, valueText } from "./conditionInput";

describe("필터와 유효성 검사 조건 입력", () => {
  it("빈 값과 잘못된 숫자를 임의로 0으로 바꾸지 않는다", () => {
    expect(valueFromText("", "number", "equals")).toBe("");
    expect(valueFromText("Infinity", "number", "equals")).toBe("Infinity");
    expect(valueFromText(" 12 ", "number", "equals")).toBe(12);
    expect(valueFromText("false", "boolean", "equals")).toBe(false);
    expect(valueText(undefined)).toBe("");
  });

  it("숫자 목록 전체가 유효할 때만 변환한다", () => {
    expect(valueFromText("1, , 2", "number", "between")).toEqual([1, 2]);
    expect(valueFromText("1, x", "number", "oneOf")).toEqual(["1", "x"]);
    expect(valueText([1, 2])).toBe("1, 2");
  });
});
