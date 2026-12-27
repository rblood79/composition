import { describe, expect, it } from "vitest";
import { stepScale } from "../steps";

const text = String;

describe("색 단계", () => {
  it("분위로 나눈다 — 1~8 을 넷으로 (1·2 / 3·4 / 5·6 / 7·8)", () => {
    const scale = stepScale({}, [8, 7, 6, 5, 4, 3, 2, 1], true);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(scale.stepOf)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3,
    ]);
    expect(
      scale.legend(text).map((item) => [item.label, item.fillPaint]),
    ).toEqual([
      ["1–2", "step-1"],
      ["3–4", "step-2"],
      ["5–6", "step-3"],
      ["7+", "step-4"],
    ]);
  });

  it("작성한 경계 — 경계값은 위 단계, 순서가 섞여도 같다", () => {
    const scale = stepScale({ colorEdges: ["40", 15] }, [3, 15, 39, 40, 90]);
    expect([3, 15, 39, 40, 90].map(scale.stepOf)).toEqual([0, 1, 1, 2, 2]);
    expect(scale.legend(text).map((item) => item.label)).toEqual([
      "3–15",
      "15–40",
      "40+",
    ]);
  });

  it("모두 같은 값 · 값 없음은 단계 하나", () => {
    expect(stepScale({}, [5, 5, 5], true).legend(text)).toMatchObject([
      { label: "5", fillPaint: "step-4" },
    ]);
    expect(stepScale({}, []).edges).toEqual([]);
  });
});
