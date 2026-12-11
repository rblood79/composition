import { describe, expect, it } from "vitest";
import { propertyUnitSteps, scrubWithPresetSnap } from "./propertyUnitSteps";

const PRESETS = [
  { id: "reset", label: "Reset", value: "" },
  { id: "s", label: "S", value: "8px" },
  { id: "l", label: "L", value: "16px" },
];

describe("수 프리셋의 스냅 드래그 (Chart 간격 · 모서리)", () => {
  it("단계 이동 (토큰) 에는 들지 않고, 스냅에서만 단계가 된다", () => {
    expect(propertyUnitSteps(PRESETS)).toEqual([]);
    expect(propertyUnitSteps(PRESETS, true).map((s) => s.px)).toEqual([
      0, 8, 16,
    ]);
  });

  it("프리셋에 닿으면 그 값에 한 칸 더 머문다", () => {
    const steps = propertyUnitSteps(PRESETS, true);
    const at = (travel: number) =>
      scrubWithPresetSnap(steps, 5, "5px", travel, 0, 40);
    expect(at(9)).toBe("8px");
    expect(at(12)).toBe("8px");
    expect(at(15)).toBe("9px");
  });
});
